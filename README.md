# url-to-design-md

Zero-dependency CLI that reads the abstract design tokens of any public website (or local HTML/CSS) and outputs clean-room **`DESIGN.md`**, **`SKILL.md`**, **`theme.css`** (Tailwind v4 `@theme` or CSS Variables), and **`tokens.json`** for **Claude Code**, **Cursor**, and **Codex**.

> **Disclosure:** Maintained by [Kitfold](https://kitfold.dev). MIT-licensed CLI backed by the free zero-login extractor at [kitfold.dev/extract](https://kitfold.dev/extract).

## Quick Start

```bash
git clone https://github.com/xxrenzhe/url-to-design-md.git
node url-to-design-md/bin/cli.mjs https://demo-ribbon-press.kitfold.dev --brand "Northwind" --accent "#2563eb"
```

Or run directly from GitHub via `npx`:
```bash
npx github:xxrenzhe/url-to-design-md https://demo-ribbon-press.kitfold.dev --brand "Northwind" --format tailwind --out ./design
```

### Local CSS / HTML file (offline input)
```bash
npx github:xxrenzhe/url-to-design-md --file ./src/styles.css --brand "Northwind" --out ./design
```

## What It Generates

| File | Purpose |
|---|---|
| `SKILL.md` | Ready-to-drop `.claude/skills/` or `.cursor/rules/` instruction file with your brand & contrast checks |
| `DESIGN.md` | Structured design system summary (surfaces, ink hierarchy, typography, radii, shadows, and explicit `notFound` list) |
| `theme.css` | Tailwind v4 `@theme` block or `:root` CSS custom properties |
| `tokens.json` | Machine-readable token map with computed WCAG AA/AAA contrast ratios |

## Clean-Room Guarantees

- Copies **zero** text, headlines, logos, illustrations, or photos from the source page.
- Any value not present on the source page is explicitly listed under `notFound` rather than fabricated.
- Blocks private/local/internal IPs (strict SSRF protection).

## Companion Resources

- **Web UI (with DevTools SPA Snapshot mode for JS-rendered & localhost pages):** [kitfold.dev/extract](https://kitfold.dev/extract)
- **6 MIT Claude Code / Cursor Design Skills:** [xxrenzhe/claude-design-skills](https://github.com/xxrenzhe/claude-design-skills) (`npx skills add xxrenzhe/claude-design-skills`)
- **20 Full Multi-Page Clean-Room Kits (Runnable Code + Specs + MCP):** [kitfold.dev/templates](https://kitfold.dev/templates) ($29 once per kit, or $99 once for the full library)

## License

MIT
