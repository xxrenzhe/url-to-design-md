# url-to-design-md

Reads the colors, fonts, text sizes, corners and spacing of a public web page, or of your own HTML or CSS file, and writes them as files for a coding agent: `DESIGN.md`, `SKILL.md`, `theme.css`, `tokens.json` and three starter components.

```bash
npx github:xxrenzhe/url-to-design-md https://example.com --brand "Northwind" --out ./design
```

Put your page in place of `https://example.com`. Then tell your agent, for example in `CLAUDE.md`:

> Before you change a page, read DESIGN.md. Use the variables in theme.css. Do not add a color, size or radius that is not in it.

No dependencies, Node 20 or newer. Made by [Kitfold](https://kitfold.dev), which sells website templates. This tool is free, needs no account, and is MIT-licensed.

## Where the reading happens

The page is read by [kitfold.dev/extract](https://kitfold.dev/extract), not on your computer. The tool sends the address there, or **the content of the file** you name with `--file`. Do not use `--file` for code that must stay on your machine.

## Options

| Option | What it does |
|---|---|
| `--brand <name>` | Your brand name, used in the files |
| `--accent <#hex>` | Your own accent color, in quotes: `"#2563eb"` |
| `--format <fmt>` | `theme.css` for `tailwind` (v4, default), plain `css`, or `shadcn` variables |
| `--out <dir>` | Output folder, `./design-tokens` if you name none |
| `--file <path>` | Read a local `.html` or `.css` file, up to 600 KB |
| `--force` | Replace files in the output folder that this tool did not write |

## Files

| File | What is in it |
|---|---|
| `DESIGN.md` | The values and the same design in words, in the open DESIGN.md format |
| `SKILL.md` | Instructions for `.claude/skills/` or `.cursor/rules/` |
| `theme.css` | CSS variables, for the format you chose |
| `tokens.json` | The values for programs, with contrast ratios |
| `starter-components.tsx` | A button, a card and a navigation bar in React and Tailwind v4 |

## How exact is it?

Values that are not on the page are listed as "not found", and the files hold starting values for them. Found values can still be wrong. On 68 public home pages, compared with a browser on 24 December 2026, the body text size was right on 66, the page background on 63 and the accent color on 41. All numbers and what to check by hand: [DESIGN.md from a URL](https://kitfold.dev/blog/url-to-design-md).

No text, logo or picture of the page is copied. Check the license of each font, and change enough that nobody mistakes your site for theirs.

Some websites refuse automatic readers, need a sign-in or are drawn by scripts. For those, [kitfold.dev/extract](https://kitfold.dev/extract) has a snapshot that you take in your own browser. Websites of banks, payment services, governments and often imitated brands are refused on purpose.

## From your coding agent (MCP, no key)

```bash
claude mcp add --transport http kitfold https://mcp.kitfold.dev/mcp
```

Then ask: "Use extract_design on https://example.com and save the answer as DESIGN.md." Setup for other clients: [kitfold.dev/docs/mcp](https://kitfold.dev/docs/mcp).

## Related

- [claude-design-skills](https://github.com/xxrenzhe/claude-design-skills): free design skills for Claude Code and Cursor
- [Kitfold templates](https://kitfold.dev/templates): complete websites for coding agents, some free with an account

## Development

```bash
npm test
```

MIT License
