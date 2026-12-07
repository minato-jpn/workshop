// 各勉強会ディレクトリのスライドを集めて dist/ に統合する。
// 対象は Slidev のデッキのみ: <dir>/slides.md または <dir>/slidev/slides.md (先頭に routerMode: hash が必要)。
// 旧来の静的HTMLスライド(<dir>/slides/index.html)は対象外。
// 使い方: npm run site:build  →  dist/index.html が全スライドへの入口になる。
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(out);

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const isDir = (d) => d.isDirectory() && !d.name.startsWith(".") && !["node_modules", out].includes(d.name);

const decks = [];
// 直下のディレクトリと、frontend-study-group/ の中の各回を対象にする
const dirsIn = (base) => readdirSync(base, { withFileTypes: true }).filter(isDir).map((d) => join(base, d.name));
const targets = [...dirsIn("."), ...(existsSync("frontend-study-group") ? dirsIn("frontend-study-group") : [])];
for (const dir of targets) {
  const md = ["slides.md", join("slidev", "slides.md")].map((f) => join(dir, f)).find(existsSync);
  if (md) {
    const src = readFileSync(md, "utf8");
    if (!/^routerMode:\s*hash/m.test(src)) console.warn(`warn: ${md} に routerMode: hash がありません(サブパスで動かない可能性)`);
    const title = src.match(/^title:\s*(.+)$/m)?.[1].trim() || dir;
    execFileSync("npx", ["slidev", "build", md, "--base", "./", "--out", resolve(out, dir)], { stdio: "inherit" });
    decks.push({ dir, title });
  }
}
// 各スライドに「← 一覧」リンクを差し込む(元ファイルは変更せず dist 側だけ)
const backLink = (dir) => `<a href="${"../".repeat(dir.split("/").length)}" style="position:fixed;top:8px;left:8px;z-index:99999;padding:4px 10px;border-radius:6px;background:rgba(0,0,0,.45);color:#fff;font:12px system-ui,sans-serif;text-decoration:none;opacity:.35" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=.35">← 一覧</a>`;
for (const d of decks) {
  const f = join(out, d.dir, "index.html");
  writeFileSync(f, readFileSync(f, "utf8").replace(/<\/body>/i, `${backLink(d.dir)}</body>`));
}

decks.sort((a, b) => b.dir.localeCompare(a.dir)); // 新しい順

const items = decks
  .map((d) => `<li><a href="${encodeURI(d.dir)}/"><span>${esc(d.dir)}</span>${esc(d.title)}</a></li>`)
  .join("\n");

writeFileSync(
  join(out, "index.html"),
  `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>勉強会スライド一覧</title>
<style>
body{font-family:system-ui,sans-serif;max-width:720px;margin:48px auto;padding:0 20px;color:#222}
ul{list-style:none;padding:0}li{margin:12px 0}
a{display:block;padding:16px 20px;border:1px solid #ddd;border-radius:10px;text-decoration:none;color:inherit}
a:hover{background:#f5f5f5}span{display:block;font-size:.8em;color:#888}
</style></head><body>
<h1>勉強会スライド一覧</h1>
<ul>
${items}
</ul></body></html>
`,
);

console.log(`${decks.length} decks -> ${out}/`);
decks.forEach((d) => console.log(`  ${d.dir}: ${d.title}`));
