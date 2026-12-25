import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../bin/cli.mjs', import.meta.url));
const COLORS = { bg: '#ffffff', surface: '#f5f5f5', ink: '#111111', muted: '#555555', accent: '#2563eb', onAccent: '#ffffff', border: '#dddddd' };
const answer = (more = {}) => ({
  sourceHost: 'example.com', designMd: '# DESIGN', skillMd: '# SKILL', themeCss: ':root{}', tokensJson: '{}', starterComponentsTsx: 'export {}',
  tokens: { mode: 'light', colors: COLORS, notFound: [], signals: {}, layout: { radii: ['8px'] } },
  matches: [{ slug: 'emerald-base', name: 'Emerald Base', pages: 25, free: true, price: '$29', score: 70 }], ...more,
});
let server, api, asked = [], reply;
before(async () => {
  server = createServer(async (q, r) => {
    let body = '';
    for await (const part of q) body += part;
    asked.push(JSON.parse(body));
    reply(r, asked.length);
  });
  await new Promise((up) => server.listen(0, '127.0.0.1', up));
  api = `http://127.0.0.1:${server.address().port}/`;
});
after(() => server.close());
const json = (status, data, headers = {}) => (r) => r.writeHead(status, { 'content-type': 'application/json', ...headers }).end(JSON.stringify(data));
beforeEach(() => { asked = []; reply = json(200, answer()); });
const dir = () => mkdtempSync(path.join(tmpdir(), 'design-'));
const cli = (args, cwd = dir()) => new Promise((done) => execFile(process.execPath, [CLI, ...args], { cwd, env: { ...process.env, KITFOLD_EXTRACT_API: api } },
  (e, out, err) => done({ code: e?.code ?? 0, out, err, cwd })));

test('the address is found wherever it stands, and a brand or a folder with a dot is not an address', async () => {
  for (const args of [['example.com', '--brand', 'Fernhill.io', '--out', './a'], ['--brand', 'Fernhill.io', '--out', './a', 'example.com'], ['--out=./a', '--brand=Fernhill.io', 'example.com']]) {
    asked = [];
    const r = await cli(args);
    assert.equal(r.code, 0, r.err);
    assert.deepEqual(asked, [{ mode: 'url', url: 'example.com', brand: 'Fernhill.io' }]);
    assert.deepEqual(['DESIGN.md', 'SKILL.md', 'theme.css', 'tokens.json', 'starter-components.tsx'].filter((f) => !existsSync(path.join(r.cwd, 'a', f))), []);
  }
});

test('a wrong option stops with a reason, and nothing is sent', async () => {
  for (const [args, why] of [[['example.com', '--formt', 'css'], /--formt/], [['example.com', '--brand'], /--brand/], [['example.com', '--format', 'foo'], /Unknown format "foo"/], [['example.com', '--accent', 'blue'], /not a color/],
    [['a.com', 'b.com'], /One address/], [['a.com', '--file', 'x.css'], /not both/], [['--brand', 'Acme'], /Which page/], [['--file', 'nope.css'], /Cannot read nope\.css/]]) {
    const r = await cli(args);
    assert.equal(r.code, 1, args.join(' '));
    assert.match(r.err, why);
    assert.doesNotMatch(r.err, /\n\s+at /, 'no stack trace');
  }
  assert.equal(asked.length, 0);
});

test('a color without # or with three digits, and a format in capitals, are understood; an output that cannot be written is explained', async () => {
  for (const [given, sent] of [['2563eb', '#2563eb'], ['#abc', '#aabbcc']]) { asked = []; await cli(['example.com', '--accent', given, '--format', 'CSS']); assert.equal(asked[0].accent, sent); }
  const cwd = dir();
  writeFileSync(path.join(cwd, 'taken'), 'x');
  for (const out of ['taken', 'taken/inside']) {
    const r = await cli(['example.com', '--out', out], cwd);
    assert.equal(r.code, 1);
    assert.match(r.err, /Cannot write to taken.*Choose another folder/);
    assert.doesNotMatch(r.err, /\n\s+at /);
  }
});

test('a local file is sent, and the tool says so', async () => {
  const cwd = dir();
  writeFileSync(path.join(cwd, 'site.css'), 'body{color:#111}');
  const r = await cli(['--file', 'site.css'], cwd);
  assert.match(r.err, /Sending site\.css to kitfold\.dev/);
  assert.deepEqual(asked[0], { mode: 'source', brand: 'Your Brand', css: 'body{color:#111}', sourceHost: 'site.css' });
});

test('files of the project are not replaced without --force; files of the last run are', async () => {
  const cwd = dir();
  writeFileSync(path.join(cwd, 'DESIGN.md'), 'mine');
  const stop = await cli(['example.com', '--out', '.'], cwd);
  assert.equal(stop.code, 1);
  assert.match(stop.err, /already has DESIGN\.md/);
  assert.equal(readFileSync(path.join(cwd, 'DESIGN.md'), 'utf8'), 'mine');
  assert.ok(!existsSync(path.join(cwd, 'theme.css')));
  assert.equal((await cli(['example.com', '--out', '.', '--force'], cwd)).code, 0);
  assert.equal((await cli(['example.com', '--out', '.'], cwd)).code, 0);
  assert.equal(readFileSync(path.join(cwd, 'DESIGN.md'), 'utf8'), '# DESIGN');
});

test('formats', async () => {
  const css = async (format) => { const r = await cli(['example.com', '--format', format]); return readFileSync(path.join(r.cwd, 'design-tokens/theme.css'), 'utf8'); };
  assert.equal(await css('css'), ':root{}');
  assert.match(await css('tailwind'), /^@import "tailwindcss";/);
  assert.match(await css('shadcn'), /--primary: #2563eb;[\s\S]*--radius: 8px;/);
});

test('the report names what is missing and does not show a starting value as a value of the site', async () => {
  reply = json(200, answer({ otherKind: 'shop', tokens: { ...answer().tokens, notFound: ['accent'], signals: { stylesheetsUnread: 2, stylesheetsLinked: 5 } } }));
  const { out } = await cli(['example.com']);
  assert.match(out, /accent not found/);
  assert.doesNotMatch(out, /#2563eb/);
  assert.match(out, /2 of 5 style files/);
  assert.match(out, /made for another kind of site: Emerald Base, 25 pages, free with an account: https:\/\/kitfold\.dev\/templates\/emerald-base/);
});

test('no template is offered when hardly anything was read', async () => {
  reply = json(200, answer({ tokens: { ...answer().tokens, notFound: ['ink', 'surface', 'muted', 'accent', 'border', 'monoFont', 'h1Size', 'h2Size'] } }));
  assert.doesNotMatch((await cli(['example.com'])).out, /template/);
  reply = json(200, answer({ matches: [{ ...answer().matches[0], score: 30 }] }));
  assert.doesNotMatch((await cli(['example.com'])).out, /template/);
});

test('errors: a refusal is shown once, a broken connection is tried again, an error page is explained', async () => {
  reply = json(400, { error: 'This website checks that visitors are human. Take a snapshot there instead.' });
  let r = await cli(['example.com']);
  assert.match(r.err, /visitors are human.*https:\/\/kitfold\.dev\/extract/);
  assert.deepEqual([r.code, asked.length], [1, 1]);
  reply = json(429, { error: 'Too many extraction requests.' }, { 'retry-after': '120' });
  assert.match((await cli(['example.com'])).err, /Try again in 2 min/);
  reply = (res) => res.writeHead(502).end('<html>Bad gateway</html>');
  assert.match((await cli(['example.com'])).err, /HTTP 502/);
  asked = [];
  reply = (res, n) => n === 1 ? res.destroy() : json(200, answer())(res);
  r = await cli(['example.com']);
  assert.deepEqual([r.code, asked.length], [0, 2]);
});

test('the help names a command that exists, and says where the reading happens', async () => {
  for (const args of [[], ['--help'], ['-h']]) {
    const { out, code } = await cli(args);
    assert.equal(code, 0);
    assert.match(out, /npx url-to-design-md https/);
    assert.match(out, /sent to kitfold\.dev/);
  }
  assert.match((await cli(['--version'])).out, /^\d+\.\d+\.\d+\n$/);
  assert.doesNotMatch(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /offline/i);
});
