// 端到端测试：先跑 node scripts/build-pages.cjs，再在本目录起 python3 -m http.server 4173，最后跑 node scripts/test-flow.mjs。
// 同时测：网站版（index.html）和单文件版（dist/AI战力测试.html，用 file:// 直接打开）。
// 用 Chrome 调试协议真点一遍：开始 → 答 24 题 → 结果 → 图鉴 → 返回 → 再测一次 → 中途刷新续答
import { spawn } from 'node:child_process';
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9333;
const proc = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, '--user-data-dir=' + (process.env.TMPDIR || '/tmp') + '/aiti-flow-profile', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = {}; const errors = [];
async function connect() {
  for (let k = 0; k < 40; k++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = l.find(x => x.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(250); }
  throw new Error('chrome 没起来');
}
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;
ws = new WebSocket(await connect());
await new Promise(r => ws.onopen = r);
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d.result); delete pend[d.id]; }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text); };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
const singleUrl = new URL('../dist/AI战力测试.html', import.meta.url).href;
const bases = [['网站版', 'http://127.0.0.1:4173/index.html'], ['单文件版', singleUrl]];
for (const [bname, base] of bases) for (const page of ['aiti', 'xiuxian']) {
  console.log(`== ${bname} · ${page}`);
  await send('Page.navigate', { url: base }); await sleep(800);
  await ev(`localStorage.clear()`);
  await send('Page.navigate', { url: base + '#' }); await sleep(800);
  ok(await ev(`document.querySelector('#hub').classList.contains('on')`), '打开是入口页');
  await ev(`document.querySelector('a.hub-card[href="#q=${page}"]').click()`); await sleep(500);
  ok(await ev(`document.querySelector('#start').classList.contains('on') && document.body.className === 'theme-' + (${JSON.stringify(page)} === 'aiti' ? 'esports' : 'ink')`), '点卡片进入该测试首页，主题对');
  await ev(`document.querySelector('#btn-start').click()`); await sleep(300);
  ok(await ev(`document.querySelector('#quiz').classList.contains('on')`), '点开始进入答题');
  // 答 10 题后刷新，看能否续答
  for (let k = 0; k < 10; k++) { await ev(`document.querySelectorAll('#q-options .opt')[${k % 4}].click()`); await sleep(300); }
  ok((await ev(`document.querySelector('#q-count').textContent`)) === '11 / 24', '答了 10 题停在第 11 题');
  await ev(`document.querySelector('#q-back').click()`); await sleep(200);
  ok((await ev(`document.querySelector('#q-count').textContent`)) === '10 / 24' && await ev(`!!document.querySelector('#q-options .opt.picked')`), '上一题能回去，且保留已选');
  await send('Page.reload'); await sleep(900);
  const resume = await ev(`(b=>!b.hidden && b.textContent)(document.querySelector('#btn-resume'))`);
  ok(resume && resume.includes('第 10 题'), '刷新后出现「继续上次」：' + resume);
  await ev(`document.querySelector('#btn-resume').click()`); await sleep(300);
  for (let k = 9; k < 24; k++) { await ev(`document.querySelectorAll('#q-options .opt')[${(k * 7) % 4}].click()`); await sleep(300); }
  ok(await ev(`document.querySelector('#loading').classList.contains('on')`), '答完进入计算中');
  await sleep(1900);
  ok(await ev(`document.querySelector('#result').classList.contains('on')`), '出结果页');
  ok(await ev(`document.querySelector('#r-card').naturalWidth === 1080`), '结果卡已画出 1080 宽');
  ok(await ev(`document.querySelector('#r-shared').hidden`), '自己测的不显示「好友的结果」');
  ok(new RegExp('#q=' + page + '&r=[0-3]{24}$').test(await ev(`location.hash`)), '地址里带上了结果码');
  console.log('  结果：' + await ev(`document.querySelector('#r-rank-name').textContent + ' / ' + document.querySelector('#r-cls-name').textContent`));
  await ev(`document.querySelector('#btn-codex2').click()`); await sleep(200);
  ok(await ev(`document.querySelectorAll('#c-classes .codex-item').length >= 14 && !!document.querySelector('.codex-item.me')`), '图鉴列出全部且标出「你在这」');
  await ev(`document.querySelector('#btn-codex-back').click()`); await sleep(200);
  ok(await ev(`document.querySelector('#result').classList.contains('on')`), '图鉴返回结果页');
  await ev(`document.querySelector('#btn-retry').click()`); await sleep(200);
  ok((await ev(`document.querySelector('#q-count').textContent`)) === '1 / 24', '再测一次从第 1 题开始');
  const w = await ev(`document.documentElement.scrollWidth <= innerWidth`);
  ok(w, '没有横向滚动');
  await ev(`document.querySelector('#q-home').click()`); await sleep(200);
  await ev(`document.querySelector('.back-home').click()`); await sleep(400);
  ok(await ev(`document.querySelector('#hub').classList.contains('on')`), '「全部测试」能回到入口页');
}
ok(errors.length === 0, '页面无报错' + (errors.length ? '：' + errors.join(' | ') : ''));
ws.close(); proc.kill();
