/* 计分内核：两套测试共用。纯函数，不碰页面，浏览器和 Node 都能跑。 */
(function (root) {
  'use strict';

  function dimMax(quiz, key) {
    return quiz.questions.filter(q => q.dim === key).length * 3;
  }

  function totalMax(quiz) {
    return quiz.questions.length * 3;
  }

  // answers：与 quiz.questions 同序的数组，每项 0~3
  function scoresOf(quiz, answers) {
    const s = {};
    quiz.dims.forEach(d => { s[d.key] = 0; });
    quiz.questions.forEach((q, i) => { s[q.dim] += answers[i] || 0; });
    return s;
  }

  function levelOf(quiz, v) {
    const [m, h] = quiz.levelCuts;
    return v >= h ? 'H' : v >= m ? 'M' : 'L';
  }

  // 段位/境界：先按总分落位，再过「关卡」——某一维不达标就卡在上一档顶上
  function rankOf(quiz, s, total) {
    const steps = quiz.steps;
    let i = steps.length - 1;
    while (i > 0 && total < steps[i].min) i--;
    let cap = null;
    for (const g of quiz.gates) {
      const ok = Object.entries(g.need).every(([k, m]) => s[k] >= m);
      if (steps[i].tier >= g.tier && !ok) {
        while (i > 0 && steps[i].tier >= g.tier) i--;
        cap = g;
        break;
      }
    }
    const next = steps[i + 1] || null;
    return { index: i, step: steps[i], tier: quiz.tiers[steps[i].tier], cap, next, toNext: next && !cap ? next.min - total : 0 };
  }

  // 人设/流派：彩蛋优先；否则按四维和各人设中心点的曼哈顿距离取最近的
  function classOf(quiz, s, total, answers) {
    for (const e of quiz.eggs || []) {
      if (e.test(s, total, answers, quiz)) return Object.assign({ egg: true, match: 100 }, e);
    }
    const c = { L: quiz.centers[0], M: quiz.centers[1], H: quiz.centers[2] };
    // 距离一样时，看「形状」：这个人哪一维最突出，就往那一维高的人设上靠
    const vals = quiz.dims.map(dm => s[dm.key]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    let best = null, bd = Infinity, bshape = -Infinity;
    for (const cls of quiz.classes) {
      let d = 0, shape = 0;
      const pv = cls.pattern.map(p => c[p]);
      const pm = pv.reduce((a, b) => a + b, 0) / pv.length;
      quiz.dims.forEach((dm, k) => {
        d += Math.abs(vals[k] - pv[k]);
        shape += (vals[k] - mean) * (pv[k] - pm);
      });
      if (d < bd || (d === bd && shape > bshape)) { bd = d; bshape = shape; best = cls; }
    }
    const worst = quiz.dims.reduce((a, dm) => a + dimMax(quiz, dm.key), 0);
    return Object.assign({ egg: false, match: Math.round((1 - bd / worst) * 100) }, best);
  }

  function evaluate(quiz, answers) {
    const s = scoresOf(quiz, answers);
    const total = Object.values(s).reduce((a, b) => a + b, 0);
    const max = totalMax(quiz);
    const dims = quiz.dims.map(d => {
      const m = dimMax(quiz, d.key);
      return Object.assign({}, d, { score: s[d.key], max: m, pct: s[d.key] / m, level: levelOf(quiz, s[d.key]) });
    });
    return {
      scores: s,
      total,
      max,
      power: Math.round(total / max * quiz.powerMax),
      dims,
      rank: rankOf(quiz, s, total),
      cls: classOf(quiz, s, total, answers),
    };
  }

  // 出题顺序：各维轮流出，避免连续几道一个味道
  function order(quiz) {
    const byDim = quiz.dims.map(d => quiz.questions.map((q, i) => ({ q, i })).filter(x => x.q.dim === d.key));
    const out = [];
    const n = Math.max(...byDim.map(a => a.length));
    for (let k = 0; k < n; k++) byDim.forEach(a => { if (a[k]) out.push(a[k]); });
    return out;
  }

  // 选项显示顺序：按题目 id 固定打乱（同一道题每次顺序一样，但最高分不总在最后）
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function shuffledOptions(q) {
    let seed = hash(q.id);
    const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const arr = q.options.map((text, score) => ({ text, score }));
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }

  // 结果编码进链接：每题一位数字
  function encode(answers) { return answers.map(a => (a == null ? 'x' : String(a))).join(''); }
  function decode(quiz, str) {
    if (!str || str.length !== quiz.questions.length || !/^[0-3]+$/.test(str)) return null;
    return str.split('').map(Number);
  }

  // 给定每一维想要的分数，造一组答案（调试页、模拟脚本用）
  function answersForDims(quiz, target) {
    const ans = new Array(quiz.questions.length).fill(0);
    quiz.dims.forEach(d => {
      let left = Math.min(target[d.key] || 0, dimMax(quiz, d.key));
      quiz.questions.forEach((q, i) => {
        if (q.dim !== d.key) return;
        const v = Math.min(3, left);
        ans[i] = v; left -= v;
      });
    });
    return ans;
  }

  root.QuizCore = { evaluate, order, shuffledOptions, encode, decode, answersForDims, dimMax, totalMax, levelOf };
})(typeof window !== 'undefined' ? window : globalThis);
