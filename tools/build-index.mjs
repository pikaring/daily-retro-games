// docs/<日付>-<名前>/game.json を集めて、docs/index.html と README.md の一覧を作り直す。
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const games = readdirSync(new URL('docs/', root)).filter(d => /^\d{4}-\d\d-\d\d-/.test(d) && existsSync(new URL(`docs/${d}/game.json`, root)))
  .sort().reverse().map(dir => ({ dir, date: dir.slice(0, 10), ...JSON.parse(read(`docs/${dir}/game.json`)) }));
const cards = games.map(g => `<li><a href="${g.dir}/"><img src="${g.dir}/screenshot.gif" alt="" width="360" height="480" loading="lazy"><h2>${esc(g.title)}</h2></a><p>${esc(g.summary)}</p><p class="d">${g.date}　お題：${g.tags.map(esc).join('、')}</p></li>`).join('\n');
writeFileSync(new URL('docs/index.html', root), `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>日刊レトロゲーム</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DotGothic16&display=swap">
<style>
*{box-sizing:border-box;min-width:0}
body{margin:0;background:#e9b65c;color:#2b2333;font:16px/1.6 DotGothic16,"MS Gothic","Osaka-Mono",monospace}
main{max-width:1160px;margin:auto;padding:28px 16px 48px}
h1{font-weight:400;font-size:40px;line-height:1.1;margin:0 0 20px}
ul{list-style:none;margin:0;padding:0;display:grid;gap:28px 20px;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))}
img{width:100%;height:auto;display:block;border:4px solid #2b2333;image-rendering:pixelated}
h2{font-weight:400;font-size:24px;margin:8px 0 2px}p{margin:0}.d{font-size:14px;margin-top:4px}
a{color:inherit}a:focus-visible{outline:3px solid #177e76;outline-offset:3px}
</style>
</head>
<body><main>
<h1>日刊レトロゲーム</h1>
<ul>
${cards}
</ul>
</main></body>
</html>
`);
const md = games.map(g => `| ${g.date} | [${g.title}](docs/${g.dir}/) | ${g.tags.join('、')} | ${g.summary} |`).join('\n');
const readme = read('README.md');
writeFileSync(new URL('README.md', root), readme.replace(/(<!-- games -->\n)[\s\S]*(\n<!-- \/games -->)/, (_, a, b) => `${a}| 日付 | ゲーム | お題 | 内容 |\n| --- | --- | --- | --- |\n${md}${b}`));
console.log(`${games.length}本`);
