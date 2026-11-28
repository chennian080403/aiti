/* 页面逻辑：单页，入口 + 两套测试。地址 #q=aiti / #q=xiuxian 进对应测试，#q=..&r=<结果码> 看结果。 */
(function () {
  'use strict';
  const C = window.QuizCore;
  const QUIZZES = { aiti: window.QUIZ_AITI, xiuxian: window.QUIZ_XIUXIAN };
  const SITE = 'aiti.huazaiai.com';   // 结果卡底部显示的网址
  let quiz, KEY, seq, answers, pos = 0;        // seq：[{q, i}] 显示顺序 → 原始下标

  function use(id) {
    quiz = QUIZZES[id];
    KEY = 'aiti-progress:' + quiz.id;
    seq = C.order(quiz);
    answers = new Array(quiz.questions.length).fill(null);
    pos = 0;
    document.body.className = 'theme-' + quiz.theme;
    document.title = quiz.fullName;
  }
  const link = (id, code) => location.href.split('#')[0] + '#q=' + id + (code ? '&r=' + code : '');
  const setHash = (id, code) => history.replaceState(null, '', '#q=' + id + (code ? '&r=' + code : ''));

  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    window.scrollTo(0, 0);
  }

  // ---------- 首页 ----------
  function renderStart() {
    $('#s-title').textContent = quiz.fullName;
    $('#s-slogan').textContent = quiz.slogan;
    $('#s-intro').textContent = quiz.intro;
    const dimsBox = $('#s-dims'); dimsBox.innerHTML = '';
    quiz.dims.forEach(d => dimsBox.appendChild(el('div', 'dim-chip', `<b>${d.icon}</b><span>${esc(d.name)}</span><small>${esc(d.hint)}</small>`)));
    const saved = load();
    const resume = $('#btn-resume');
    if (saved && saved.answers.some(a => a != null) && saved.answers.some(a => a == null)) {
      resume.hidden = false;
      resume.textContent = `继续上次（第 ${saved.pos + 1} 题）`;
      resume.onclick = () => { answers = saved.answers; pos = saved.pos; renderQ(); show('quiz'); };
    } else resume.hidden = true;
    $('#btn-start').onclick = () => { answers.fill(null); pos = 0; save(); renderQ(); show('quiz'); };
    $('#btn-codex').onclick = () => { renderCodex(); show('codex'); };
    $('#s-other').href = '#q=' + quiz.other.id; $('#s-other').textContent = quiz.other.label;
  }

  function save() { try { localStorage.setItem(KEY, JSON.stringify({ answers, pos })); } catch (e) {} }
  function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.answers && v.answers.length === answers.length ? v : null; } catch (e) { return null; } }

  // ---------- 答题 ----------
  function renderQ() {
    const { q, i } = seq[pos];
    const dim = quiz.dims.find(d => d.key === q.dim);
    $('#q-progress').style.width = `${(pos / seq.length) * 100}%`;
    $('#q-count').textContent = `${pos + 1} / ${seq.length}`;
    $('#q-dim').innerHTML = `<b>${dim.icon}</b> ${esc(dim.name)}`;
    $('#q-text').textContent = q.text;
    const box = $('#q-options'); box.innerHTML = '';
    C.shuffledOptions(q).forEach((o, k) => {
      const b = el('button', 'opt' + (answers[i] === o.score ? ' picked' : ''), `<span class="key">${'ABCD'[k]}</span><span>${esc(o.text)}</span>`);
      b.onclick = () => pick(i, o.score, b);
      box.appendChild(b);
    });
    $('#q-back').disabled = pos === 0;
    const card = $('#q-card'); card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
  }

  function pick(i, score, btn) {
    answers[i] = score;
    document.querySelectorAll('#q-options .opt').forEach(b => b.classList.remove('picked'));
    btn.classList.add('picked');
    setTimeout(() => {
      if (pos < seq.length - 1) { pos++; save(); renderQ(); }
      else { save(); finish(); }
    }, 220);
  }

  function finish() {
    show('loading');
    const box = $('#l-text'); let k = 0;
    box.textContent = quiz.loading[0];
    const timer = setInterval(() => { k++; box.textContent = quiz.loading[k % quiz.loading.length]; }, 500);
    setTimeout(() => {
      clearInterval(timer);
      const code = C.encode(answers);
      try { localStorage.removeItem(KEY); localStorage.setItem('aiti-last:' + quiz.id, code); } catch (e) {}
      setHash(quiz.id, code);
      renderResult(answers, false);
    }, 1500);
  }

  // ---------- 结果 ----------
  function today() { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; }

  function renderResult(ans, shared) {
    const r = C.evaluate(quiz, ans);
    const canvas = window.ResultCard.draw(document.createElement('canvas'), quiz, r, { date: today(), url: SITE });
    const img = $('#r-card'); img.src = canvas.toDataURL('image/png');
    img.alt = `${quiz.rankLabel(r.rank, r.total)} · ${r.cls.name}`;

    $('#r-shared').hidden = !shared;
    $('#r-cls-name').textContent = `${quiz.classWord}：${r.cls.name}${r.cls.code && quiz.theme !== 'ink' ? '（' + r.cls.code + '）' : ''}`;
    $('#r-cls-match').textContent = r.cls.egg ? '隐藏款' : `匹配度 ${r.cls.match}%`;
    $('#r-cls-desc').textContent = r.cls.desc;
    $('#r-good').textContent = r.cls.good;
    $('#r-bad').textContent = r.cls.bad;

    $('#r-rank-name').textContent = `${quiz.rankWord}：${quiz.rankLabel(r.rank, r.total)}`;
    $('#r-rank-desc').textContent = r.rank.tier.desc;
    const nx = $('#r-next');
    const unit = r.rank.unit || '分';
    if (r.rank.cap) nx.innerHTML = `<b class="warn">反差提醒</b>${esc(r.rank.cap.msg)}<br><span class="dim">下一步：</span>${esc(r.rank.tier.next)}`;
    else if (r.rank.next) nx.innerHTML = `再拿 <b>${r.rank.toNext}</b> ${esc(unit)}升到下一${quiz.id === 'xiuxian' ? '阶' : '段'}。<br><span class="dim">下一步：</span>${esc(r.rank.tier.next)}`;
    else nx.innerHTML = `已到顶。${esc(r.rank.tier.next)}`;

    const dt = $('#r-dims-title');
    if (dt) dt.textContent = quiz.dims.length === 5 ? '五卡明细' : '四维';
    const dimBox = $('#r-dims'); dimBox.innerHTML = '';
    const word = { L: '低', M: '中', H: '高' };
    r.dims.forEach(d => {
      const valText = d.grade ? `${esc(d.grade.name)} · ${d.score}/${d.max}` : `${word[d.level]} · ${d.score}/${d.max}`;
      dimBox.appendChild(el('div', 'dim-row',
        `<span class="n"><b>${d.icon}</b>${esc(d.name)}</span><span class="bar"><i style="width:${Math.max(4, d.pct * 100)}%"></i></span><span class="v">${valText}</span>`));
    });

    $('#btn-save').onclick = () => {
      const a = document.createElement('a');
      a.href = img.src; a.download = `${quiz.name}-${quiz.rankLabel(r.rank, r.total)}-${r.cls.name}.png`;
      document.body.appendChild(a); a.click(); a.remove();
    };
    $('#btn-share').onclick = async () => {
      const url = link(quiz.id, C.encode(ans));
      const text = `我在${quiz.name}测出了「${quiz.rankLabel(r.rank, r.total)} · ${r.cls.name}」：${r.cls.tagline} 你也来测测：`;
      try {
        const blob = await (await fetch(img.src)).blob();
        const file = new File([blob], 'result.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, url }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text + url); toast('已复制，去粘贴给朋友吧'); }
      catch (e) { prompt('复制下面这段发给朋友：', text + url); }
    };
    $('#btn-retry').onclick = () => { setHash(quiz.id); answers.fill(null); pos = 0; save(); renderQ(); show('quiz'); };
    $('#btn-mine').onclick = () => { setHash(quiz.id); renderStart(); show('start'); };
    $('#btn-codex2').onclick = () => { renderCodex(r); show('codex'); };
    $('#r-other').href = '#q=' + quiz.other.id; $('#r-other').textContent = quiz.other.label;
    show('result');
  }

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    setTimeout(() => t.classList.remove('on'), 1800);
  }

  // ---------- 图鉴 ----------
  function renderCodex(mine) {
    const rk = $('#c-ranks'); rk.innerHTML = '';
    $('#c-rank-title').textContent = `全部${quiz.rankWord}`;
    quiz.tiers.forEach((t, k) => {
      const me = mine && mine.rank.step.tier === k;
      rk.appendChild(el('div', 'codex-item' + (me ? ' me' : ''),
        `<div class="ci-head"><b class="tier-dot" style="--c1:${t.c1 || '#1d1d1b'};--c2:${t.c2 || '#555'}"></b>${esc(t.name)}${t.title ? ' · ' + esc(t.title) : ''}${me ? '<em>你在这</em>' : ''}</div><p>${esc(t.desc)}</p>`));
    });
    (quiz.legends || []).forEach(t => rk.appendChild(el('div', 'codex-item legend', `<div class="ci-head">${esc(t.name)} · 传说境</div><p>${esc(t.desc)}</p>`)));

    const cl = $('#c-classes'); cl.innerHTML = '';
    $('#c-class-title').textContent = `全部${quiz.classWord}`;
    quiz.classes.concat(quiz.eggs.map(e => Object.assign({ hidden: true }, e))).forEach(c => {
      const me = mine && mine.cls.code === c.code;
      cl.appendChild(el('div', 'codex-item' + (me ? ' me' : '') + (c.hidden ? ' egg' : ''),
        `<div class="ci-head">${c.seal ? `<b class="seal">${esc(c.seal)}</b>` : `<code>${esc(c.code)}</code>`}${esc(c.name)}${c.hidden ? '<small>隐藏款</small>' : ''}${me ? '<em>你在这</em>' : ''}</div><p>${esc(c.tagline)}</p>`));
    });
    $('#btn-codex-back').onclick = () => show(mine ? 'result' : 'start');
  }

  // ---------- 入口 ----------
  $('#q-back').onclick = () => { if (pos > 0) { pos--; save(); renderQ(); } };
  $('#q-home').onclick = () => { renderStart(); show('start'); };

  function route() {
    const h = new URLSearchParams(location.hash.slice(1));
    const id = h.get('q');
    if (!QUIZZES[id]) { document.body.className = 'theme-esports'; document.title = 'AI 战力测试 · AITI 段位 / AI 修仙境界'; show('hub'); return; }
    use(id);
    renderStart();
    const code = h.get('r');
    const ans = code && C.decode(quiz, code);
    if (ans) {
      const last = (() => { try { return localStorage.getItem('aiti-last:' + quiz.id); } catch (e) { return null; } })();
      renderResult(ans, last !== code);
    } else show('start');
  }
  window.addEventListener('hashchange', route);
  route();
})();
