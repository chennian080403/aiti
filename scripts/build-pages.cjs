#!/usr/bin/env node
/* 从 page.html 模板生成：
   ① index.html：外链样式和脚本（放网上、开发用）
   ② dist/AI战力测试.html：样式和脚本全部内嵌的单文件版，发给别人双击就能玩
   ③ aiti.html、xiuxian.html：跳转到 index.html 对应测试（保留旧地址）
   改页面只改 page.html，再跑本脚本。 */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const NOTE = '<!-- 由 scripts/build-pages.cjs 从 page.html 生成，别手改 -->';
const tpl = read('page.html').replace(/<!-- 模板：.*?-->\n/, '').replace('<!doctype html>\n', `<!doctype html>\n${NOTE}\n`);

fs.writeFileSync(path.join(root, 'index.html'), tpl);
console.log('生成 index.html');

let single = tpl.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>\n${read(f)}\n</style>`);
single = single.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => {
  const js = read(f);
  if (/<\/script/i.test(js)) throw new Error(`${f} 里有 </script，内嵌会断`);
  return `<script>\n${js}\n</script>`;
});
if (/(href|src)="(?!#|data:|https?:)[^"]+"/.test(single)) throw new Error('单文件版还有外链本地文件');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'AI战力测试.html'), single);
console.log(`生成 dist/AI战力测试.html（${(Buffer.byteLength(single) / 1024).toFixed(0)}KB，单文件）`);

for (const id of ['aiti', 'xiuxian']) {
  fs.writeFileSync(path.join(root, id + '.html'),
    `<!doctype html>\n${NOTE}\n<meta charset="utf-8"><link rel="icon" href="data:,"><script>location.replace('index.html#q=${id}' + location.hash.replace(/^#/, '&'))</script><a href="index.html#q=${id}">进入测试</a>\n`);
  console.log(`生成 ${id}.html（跳转）`);
}
