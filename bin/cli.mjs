#!/usr/bin/env node
// url-to-design-md: the look of a public web page, or of your own HTML or CSS file, as DESIGN.md, SKILL.md, theme.css,
// tokens.json and starter components. No dependencies (Node 20+). The reading happens on kitfold.dev/api/extract, so the
// address or the file you name is sent there. Maintained by Kitfold (https://kitfold.dev/extract). MIT License.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const API = process.env.KITFOLD_EXTRACT_API || 'https://kitfold.dev/api/extract';
const RUN = 'npx url-to-design-md';
const FORMATS = ['css', 'tailwind', 'shadcn'];
const MAX_FILE = 600_000;
const HELP = `url-to-design-md: colors, fonts, sizes, corners and spacing of a web page as files for a coding agent

Usage:
  ${RUN} https://example.com --brand "Acme" --out ./design
  ${RUN} --file ./site.css --brand "Acme"

Options:
  --brand <name>     Your brand name, used in the files
  --accent <#hex>    Your own accent color, for example "#2563eb"
  --format <fmt>     theme.css as css, tailwind or shadcn (default: tailwind)
  --out <dir>        Output folder (default: ./design-tokens)
  --file <path>      Read a local .html or .css file instead of an address
  --force            Replace files in the output folder that this tool did not write
  -h, --help         Show this text
  -v, --version      Show the version

The address, or the content of the file, is sent to kitfold.dev and read there. Nothing of it is stored.
Pages that need a sign-in or are drawn by scripts: https://kitfold.dev/extract has a snapshot for your own browser.`;

class Stop extends Error {}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function options(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv, allowPositionals: true,
      options: {
        brand: { type: 'string' }, accent: { type: 'string' }, format: { type: 'string', default: 'tailwind' }, out: { type: 'string', default: './design-tokens' },
        file: { type: 'string' }, force: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (e) {
    throw new Stop(`${e.message.split('. ')[0]}. Run with --help to see the options.`);
  }
  const { values, positionals } = parsed;
  if (values.help || values.version || !argv.length) return values;
  values.format = values.format.toLowerCase();
  if (!FORMATS.includes(values.format)) throw new Stop(`Unknown format "${values.format}". Use css, tailwind or shadcn.`);
  if (values.accent !== undefined) {
    const hex = values.accent.trim().replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3').replace(/^#?([0-9a-f]{6})$/i, '#$1');
    if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Stop(`"${values.accent}" is not a color like #2563eb. Put it in quotes: a shell can read # as a comment.`);
    values.accent = hex;
  }
  if (values.file !== undefined && positionals.length) throw new Stop('Give either an address or --file, not both.');
  if (positionals.length > 1) throw new Stop(`One address at a time. Got: ${positionals.join(', ')}`);
  if (values.file === undefined && !positionals.length) throw new Stop('Which page? Give its address, or a local file with --file. Run with --help for examples.');
  return { ...values, url: positionals[0] };
}

function request({ url, file, brand = 'Your Brand', accent }) {
  const common = { brand, ...(accent ? { accent } : {}) };
  if (file === undefined) return { mode: 'url', url, ...common };
  let raw;
  if (!file) throw new Stop('Which file? Give its path after --file.');
  try { raw = readFileSync(file, 'utf8'); } catch { throw new Stop(`Cannot read ${file}.`); }
  if (raw.length > MAX_FILE) throw new Stop(`${file} is larger than ${MAX_FILE / 1000} KB. Use a smaller file, or only the main stylesheet.`);
  return { mode: 'source', ...common, [/\.css$/i.test(file) ? 'css' : 'html']: raw, sourceHost: path.basename(file) };
}

/** One more try when the connection breaks. An answer of the server is final. */
async function read(payload) {
  for (let turn = 1; ; turn++) {
    let res, text;
    try {
      res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://kitfold.dev' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(45_000) });
      text = await res.text();
    } catch {
      if (turn < 3) { await wait(turn * 700); continue; }
      throw new Stop('No connection to kitfold.dev. Check your network and try again.');
    }
    let data;
    try { data = JSON.parse(text); } catch { throw new Stop(`kitfold.dev answered with an error (HTTP ${res.status}). Try again in a minute.`); }
    if (res.ok) return data;
    const minutes = Math.ceil(Number(res.headers.get('retry-after') || 0) / 60);
    const more = res.status === 429 && minutes ? ` Try again in ${minutes} min.` : /snapshot/i.test(data.error ?? '') ? ' How: https://kitfold.dev/extract' : '';
    throw new Stop(`${data.error || `HTTP ${res.status}`}${more}`);
  }
}

/** The variables that shadcn/ui components read, from the colors and the first corner radius. */
function shadcnCss({ tokens, sourceHost }) {
  const { colors: c, layout, notFound = [], mode } = tokens;
  const values = {
    background: c.bg, foreground: c.ink, card: c.surface, 'card-foreground': c.ink, popover: c.surface, 'popover-foreground': c.ink,
    primary: c.accent, 'primary-foreground': c.onAccent, secondary: c.surface, 'secondary-foreground': c.ink,
    muted: c.surface, 'muted-foreground': c.muted, accent: c.accent, 'accent-foreground': c.onAccent,
    border: c.border, input: c.border, ring: c.accent, radius: layout?.radii?.[0] ?? '0px',
  };
  const gaps = notFound.length ? `\n   Not found on the page, so these hold starting values: ${notFound.join(', ')}.` : '';
  return `/* shadcn/ui variables, read from ${sourceHost} with kitfold.dev/extract.${gaps} */\n${mode === 'dark' ? '.dark, :root' : ':root'} {\n`
    + Object.entries(values).map(([name, value]) => `  --${name}: ${value};\n`).join('') + '}\n';
}

function files(data, format) {
  let css = data.themeCss;
  if (format === 'shadcn') css = shadcnCss(data);
  else if (format === 'tailwind' && !css.includes('@import "tailwindcss"')) css = `@import "tailwindcss";\n\n${css}`;
  return Object.entries({ 'DESIGN.md': data.designMd, 'SKILL.md': data.skillMd, 'theme.css': css, 'tokens.json': data.tokensJson, 'starter-components.tsx': data.starterComponentsTsx })
    .filter(([, text]) => typeof text === 'string');
}

/** A project can have a DESIGN.md or a theme.css of its own. The names of the files from the last run are kept in a note. */
const NOTE = '.url-to-design-md';
function save(dir, list, force) {
  const mine = existsSync(path.join(dir, NOTE)) ? readFileSync(path.join(dir, NOTE), 'utf8').split('\n') : [];
  const theirs = list.map(([name]) => name).filter((name) => existsSync(path.join(dir, name)) && !mine.includes(name));
  if (theirs.length && !force) throw new Stop(`${dir} already has ${theirs.join(', ')}. Choose another folder with --out, or replace with --force.`);
  try {
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of list) writeFileSync(path.join(dir, name), text);
    writeFileSync(path.join(dir, NOTE), `${list.map(([name]) => name).join('\n')}\n`);
  } catch (e) {
    throw new Stop(`Cannot write to ${dir}: ${{ EEXIST: 'it is a file, not a folder', ENOTDIR: 'a part of the path is a file', EACCES: 'no permission', EROFS: 'the disk is read-only', ENOSPC: 'the disk is full' }[e.code] ?? e.message}. Choose another folder with --out.`);
  }
}

function report(data, dir, list) {
  const { colors, notFound = [], signals, mode } = data.tokens, lines = [`Read ${data.sourceHost} (${mode})`];
  const color = (key, name) => `${name} ${notFound.includes(key) ? 'not found' : colors[key]}`;
  lines.push(`  ${color('bg', 'background')}  ${color('ink', 'text')}  ${color('accent', 'accent')}`);
  lines.push(`  Written to ${path.resolve(dir)}: ${list.map(([name]) => name).join(', ')}`);
  if (notFound.length) lines.push(`  Not found on the page, so the files hold starting values: ${notFound.join(', ')}`);
  if (signals?.stylesheetsUnread) lines.push(`  ${signals.stylesheetsUnread} of ${signals.stylesheetsLinked} style files of the page did not arrive. Run it again before you build.`);
  lines.push('  Compare the accent and the heading sizes with the page before you build.');
  const kit = data.matches?.[0];
  // With only a color or two to compare, the closest one is not close.
  if (kit && kit.score >= 50 && notFound.length < 8) {
    const why = data.otherKind ? 'Closest complete template by its look, made for another kind of site' : 'Closest complete template';
    lines.push(`  ${why}: ${kit.name}, ${kit.pages} pages, ${kit.free ? 'free with an account' : `${kit.price} once`}: https://kitfold.dev/templates/${kit.slug}`);
  }
  return lines.join('\n');
}

async function run() {
  const o = options(process.argv.slice(2));
  if (o.version) return console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  if (o.help || (!o.url && o.file === undefined)) return console.log(HELP);
  const payload = request(o);
  if (o.file !== undefined) console.error(`Sending ${o.file} to kitfold.dev to be read. It is not stored.`);
  const data = await read(payload), list = files(data, o.format);
  save(o.out, list, o.force);
  console.log(report(data, o.out, list));
}

run().catch((e) => { console.error(e instanceof Stop ? e.message : e); process.exitCode = 1; });
