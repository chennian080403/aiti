#!/usr/bin/env node
/* 上线前校验：①数据结构 ②每个人设/段位都测得到 ③随机作答 N 次看分布。
   用法：node scripts/simulate.cjs [次数]   有任何一项不过就以非 0 退出。 */
'use strict';
const path = require('path');
require(path.join(__dirname, '..', 'core.js'));
require(path.join(__dirname, '..', 'data', 'aiti.js'));
require(path.join(__dirname, '..', 'data', 'xiuxian.js'));
const C = globalThis.QuizCore;
const N = Number(process.argv[2]) || 100000;
let failed = 0;
const fail = m => { failed++; console.log('  ✗ ' + m); };

function check(quiz) {
  console.log(`\n== ${quiz.fullName}`);
  // ① 结构
  const ids = new Set();
  quiz.questions.forEach(q => {
    if (ids.has(q.id)) fail(`题目 id 重复：${q.id}`);
    ids.add(q.id);
    if (q.options.length !== 4) fail(`${q.id} 不是 4 个选项`);
    if (!quiz.dims.some(d => d.key === q.dim)) fail(`${q.id} 维度不存在：${q.dim}`);
  });
  quiz.classes.forEach(c => { if (c.pattern.length !== quiz.dims.length) fail(`${c.code} pattern 长度不对`); });
  const pats = quiz.classes.map(c => c.pattern.join(''));
  if (new Set(pats).size !== pats.length) fail('有两个人设 pattern 完全一样');

  // ② 每个人设用它的中心点答一遍，必须命中自己
  quiz.classes.forEach(c => {
    const t = {};
    quiz.dims.forEach((d, k) => {
      const cArr = d.centers || quiz.centers;
      const map = { L: cArr[0], M: cArr[1], H: cArr[2] };
      t[d.key] = map[c.pattern[k]];
    });
    const r = C.evaluate(quiz, C.answersForDims(quiz, t));
    if (r.cls.code !== c.code) fail(`人设 ${c.code} 用自己的中心点答，结果却是 ${r.cls.code}`);
  });

  // ③ 随机作答（两种：完全均匀；更像真人的「偏低」）
  const runs = [
    ['均匀随机', () => Math.floor(Math.random() * 4)],
    ['偏低（像真人）', () => { const x = Math.random(); return x < 0.35 ? 0 : x < 0.65 ? 1 : x < 0.88 ? 2 : 3; }],
  ];
  const seenTier = new Set(), seenCls = new Set();
  runs.forEach(([label, pick]) => {
    const tier = {}, cls = {};
    for (let n = 0; n < N; n++) {
      const a = quiz.questions.map(pick);
      const r = C.evaluate(quiz, a);
      const tn = r.rank.tier.name; tier[tn] = (tier[tn] || 0) + 1; seenTier.add(tn);
      const cn = r.cls.name; cls[cn] = (cls[cn] || 0) + 1; seenCls.add(cn);
    }
    const fmt = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N * 100).toFixed(1)}%`).join('  ');
    console.log(`  [${label}] ${quiz.rankWord}：${fmt(tier)}`);
    console.log(`  [${label}] ${quiz.classWord}：${fmt(cls)}`);
  });

  // 每一档都要能到达：用「全维同比例」从 0 扫到各维满分
  for (let p = 0; p <= 100; p++) {
    const t = {}; quiz.dims.forEach(d => { t[d.key] = Math.round(C.dimMax(quiz, d.key) * p / 100); });
    seenTier.add(C.evaluate(quiz, C.answersForDims(quiz, t)).rank.tier.name);
  }
  quiz.tiers.forEach(t => { if (!seenTier.has(t.name)) fail(`${quiz.rankWord}「${t.name}」永远测不到`); });
  quiz.classes.forEach(c => { if (!seenCls.has(c.name)) console.log(`  · 提示：${quiz.classWord}「${c.name}」随机作答没出现过（中心点能命中，属于稀有款）`); });
}

check(globalThis.QUIZ_AITI);
check(globalThis.QUIZ_XIUXIAN);
console.log(failed ? `\n不通过：${failed} 项` : '\n全部通过');
process.exit(failed ? 1 : 0);
