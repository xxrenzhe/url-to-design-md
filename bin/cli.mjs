#!/usr/bin/env node
// url-to-design-md: Clean-room URL/HTML/CSS -> DESIGN.md, SKILL.md, theme.css & tokens.json
// Zero dependencies (Node 20+). Extracts abstract palette, typography, radii & contrast only.
// Maintained by Kitfold (https://kitfold.dev/extract) — MIT License.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback = '') => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const help = args.includes('-h') || args.includes('--help') || args.length === 0;
if (help) {
  console.log(`url-to-design-md — Clean-room URL to DESIGN.md, SKILL.md & Tailwind v4 @theme

Usage:
  npx url-to-design-md <https://example.com> --brand "Acme" [--accent "#2563eb"] [--out ./design]
  npx url-to-design-md --file ./site.css --brand "Acme" [--out ./design]

Options:
  --brand <name>     Your brand name (replaces source brand in generated files)
  --accent <#hex>    Optional override accent color (e.g. #2563eb)
  --format <fmt>     css | tailwind | shadcn (default: tailwind)
  --out <dir>        Output directory (default: ./design-tokens)
  --file <path>      Extract from a local HTML or CSS file instead of a URL

Interactive browser version (no login, includes DevTools SPA snapshot mode):
  https://kitfold.dev/extract
`);
  process.exit(0);
}

const brand = flag('--brand', 'Your Brand');
const accent = flag('--accent', '');
const format = flag('--format', 'tailwind');
const outDir = flag('--out', './design-tokens');
const localFile = flag('--file', '');
const targetUrl = args.find((a) => !a.startsWith('-') && /^https?:\/\//i.test(a) || (!a.startsWith('-') && a.includes('.') && !localFile));

async function run() {
  let payload;
  if (localFile) {
    const raw = readFileSync(localFile, 'utf8');
    const isCss = localFile.endsWith('.css');
    payload = { mode: 'source', brand, ...(accent ? { accent } : {}), ...(isCss ? { css: raw } : { html: raw }), sourceHost: path.basename(localFile) };
  } else if (targetUrl) {
    payload = { mode: 'url', url: targetUrl, brand, ...(accent ? { accent } : {}) };
  } else {
    console.error('Provide a public URL or --file <path>. Run with --help for usage.');
    process.exit(1);
  }

  const res = await fetch('https://kitfold.dev/api/extract', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'origin': 'https://kitfold.dev' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('Extraction failed:', data.error || res.statusText);
    process.exit(1);
  }

  let themeCss = data.themeCss;
  if (format === 'tailwind' && data.tokens?.colors) {
    const c = data.tokens.colors;
    const t = data.tokens.typography || {};
    themeCss = `@import "tailwindcss";\n\n@theme {\n  --color-bg: ${c.bg};\n  --color-surface: ${c.surface};\n  --color-ink: ${c.ink};\n  --color-muted: ${c.muted};\n  --color-accent: ${c.accent};\n  --color-on-accent: ${c.onAccent};\n  --color-border: ${c.border};\n  --font-display: ${t.display || 'system-ui, sans-serif'};\n  --font-sans: ${t.body || 'system-ui, sans-serif'};\n  --font-mono: ${t.mono || 'ui-monospace, monospace'};\n}\n`;
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, 'SKILL.md'), data.skillMd);
  writeFileSync(path.join(outDir, 'DESIGN.md'), data.designMd);
  writeFileSync(path.join(outDir, 'theme.css'), themeCss);
  writeFileSync(path.join(outDir, 'tokens.json'), data.tokensJson);

  console.log(`Extracted clean-room tokens from ${data.sourceHost} (${data.tokens.mode} mode)`);
  console.log(`  bg: ${data.tokens.colors.bg}  surface: ${data.tokens.colors.surface}  accent: ${data.tokens.colors.accent}`);
  console.log(`  Written to ${path.resolve(outDir)}/: SKILL.md, DESIGN.md, theme.css, tokens.json`);
  if (data.tokens.notFound?.length) {
    console.log(`  Not found on source page (neutral defaults used): ${data.tokens.notFound.join(', ')}`);
  }
}

run().catch((err) => { console.error(err.message); process.exit(1); });
