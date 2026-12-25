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

### From your coding agent (MCP, no key)

The same extractor is a tool of the Kitfold MCP server. It needs no key and no account:

```bash
claude mcp add --transport http kitfold https://mcp.kitfold.dev/mcp
```

Then ask: "Use extract_design on https://example.com and save the answer as DESIGN.md." The tool returns `DESIGN.md`, or the files you name. Setup for other clients: [kitfold.dev/docs/mcp](https://kitfold.dev/docs/mcp).

## What It Generates

| File | Purpose |
|---|---|
| `SKILL.md` | Ready-to-drop `.claude/skills/` or `.cursor/rules/` instruction file with your brand, landmarks & contrast checks |
| `DESIGN.md` | Structured design system summary (surfaces, ink hierarchy, typography, radii, shadows, clean-room structural landmarks, and explicit `notFound` list) |
| `theme.css` | `:root` CSS custom properties with derived semantic states + `[hidden]` guard + Tailwind CSS v4 `@theme` bridge |
| `tokens.json` | Machine-readable token map with derived states and computed WCAG AA/AAA contrast ratios |
| `starter-components.tsx` | Clean-room React + TypeScript + Tailwind v4 starter primitives (`Button`, `SurfaceCard`, `Navbar`) wired to extracted tokens |

## Clean-Room Guarantees

- Supports CSS variables, stylesheets, **and Tailwind utility class fallbacks** (`bg-slate-950`, `bg-[#...]`, `rounded-xl`, `max-w-6xl`).
- Copies **zero** text, headlines, logos, illustrations, or photos from the source page.
- Any value not present on the source page is explicitly listed under `notFound` rather than fabricated.
- Blocks private/local/internal IPs (strict SSRF protection).

## Companion Resources

- **Web UI (with DevTools SPA Snapshot mode for JS-rendered & localhost pages):** [kitfold.dev/extract](https://kitfold.dev/extract)
- **8 MIT Claude Code / Cursor Design Skills:** [xxrenzhe/claude-design-skills](https://github.com/xxrenzhe/claude-design-skills) (`npx skills add xxrenzhe/claude-design-skills`)
- **18 Full Multi-Page Clean-Room Kits (3 Complete Kits Free with Sign-In · Runnable HTML + React/TS/Tailwind v4 + Specs + MCP):** [kitfold.dev/templates](https://kitfold.dev/templates) ($29 once per kit, or $99 once for the full library)

## License

MIT
