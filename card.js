/* 结果卡：Canvas 画 1080×1440 竖图。页面上展示的和保存的分享图是同一张。 */
(function (root) {
  'use strict';
  const W = 1080, H = 1440;
  const SANS = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const KAI = '"Kaiti SC","STKaiti","KaiTi","BiauKai","Noto Serif CJK SC",serif';

  function wrap(ctx, text, x, y, maxW, lh, maxLines) {
    const chars = Array.from(text);
    let line = '', lines = [];
    for (const ch of chars) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'; }
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
    return lines.length * lh;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function hexPath(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i - Math.PI / 2;
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  // ---------- AITI：电竞暗色 ----------
  function drawEsports(ctx, quiz, r, opt) {
    const t = r.rank.tier;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a0f1f'); bg.addColorStop(1, '#151b36');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 斜线纹理
    ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    for (let x = -H; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); }
    ctx.restore();
    // 段位光晕
    const glow = ctx.createRadialGradient(W / 2, 400, 40, W / 2, 400, 520);
    glow.addColorStop(0, t.c1 + '55'); glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, 900);

    // 顶栏
    ctx.fillStyle = '#ffffffcc'; ctx.font = `700 34px ${SANS}`; ctx.textAlign = 'left';
    ctx.fillText('AITI', 64, 92);
    ctx.fillStyle = '#ffffff77'; ctx.font = `400 26px ${SANS}`;
    ctx.fillText('AI 战力段位', 160, 92);
    ctx.textAlign = 'right'; ctx.fillText(opt.date, W - 64, 92);

    // 徽章
    const cx = W / 2, cy = 380;
    const g = ctx.createLinearGradient(cx - 200, cy - 200, cx + 200, cy + 200);
    g.addColorStop(0, t.c1); g.addColorStop(1, t.c2);
    ctx.save(); ctx.shadowColor = t.c1; ctx.shadowBlur = 60;
    hexPath(ctx, cx, cy, 200); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    hexPath(ctx, cx, cy, 200); ctx.lineWidth = 8; ctx.strokeStyle = '#ffffffaa'; ctx.stroke();
    hexPath(ctx, cx, cy, 168); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff55'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#0a0f1f';
    ctx.font = `900 120px ${SANS}`; ctx.fillText(t.short || t.name, cx, cy + 30);
    const st = r.rank.step;
    ctx.font = `800 56px ${SANS}`;
    const starNum = r.rank.stars != null && st.stars ? r.rank.stars : (r.total - st.min + 1);
    ctx.fillText(st.stars ? `★ ${starNum}` : st.sub, cx, cy + 110);

    // 段位名 + 战力
    ctx.fillStyle = '#fff'; ctx.font = `800 76px ${SANS}`;
    ctx.fillText(quiz.rankLabel(r.rank, r.total), cx, 690);
    ctx.fillStyle = t.c1; ctx.font = `700 40px ${SANS}`;
    ctx.fillText(`「${t.title}」 · ${quiz.powerWord} ${r.power.toLocaleString('en-US')}`, cx, 750);

    // 职业
    roundRect(ctx, 64, 800, W - 128, 250, 28); ctx.fillStyle = '#ffffff10'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff22'; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `800 30px ${SANS}`;
    const code = r.cls.code; const cw = ctx.measureText(code).width + 36;
    roundRect(ctx, 104, 836, cw, 48, 10); ctx.fillStyle = t.c1; ctx.fill();
    ctx.fillStyle = '#0a0f1f'; ctx.fillText(code, 122, 870);
    ctx.fillStyle = '#fff'; ctx.font = `800 52px ${SANS}`;
    ctx.fillText(`${quiz.classWord}：${r.cls.name}`, 104 + cw + 24, 878);
    ctx.fillStyle = '#ffffffdd'; ctx.font = `500 38px ${SANS}`;
    wrap(ctx, `“${r.cls.tagline}”`, 104, 950, W - 208, 56, 2);

    // 四维条（有独立品阶时右侧亮出品阶名 + 分数，反差一目了然）
    let y = 1110;
    r.dims.forEach(d => {
      ctx.fillStyle = '#ffffffcc'; ctx.font = `600 32px ${SANS}`; ctx.textAlign = 'left';
      ctx.fillText(`${d.icon} ${d.name}`, 64, y + 12);
      const barW = d.grade ? 520 : 640;
      roundRect(ctx, 250, y - 14, barW, 30, 15); ctx.fillStyle = '#ffffff18'; ctx.fill();
      const bw = Math.max(30, barW * d.pct);
      const bg2 = ctx.createLinearGradient(250, 0, 250 + bw, 0); bg2.addColorStop(0, t.c2); bg2.addColorStop(1, t.c1);
      roundRect(ctx, 250, y - 14, bw, 30, 15); ctx.fillStyle = bg2; ctx.fill();
      ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = `700 28px ${SANS}`;
      const rightTxt = d.grade ? `${d.grade.name} ${d.score}/${d.max}` : `${d.score}/${d.max}`;
      ctx.fillText(rightTxt, W - 64, y + 12);
      y += 62;
    });

    // 底栏
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff66'; ctx.font = `400 24px ${SANS}`;
    ctx.fillText(`${opt.url}  ·  趣味测试，不是能力认证`, cx, H - 40);
  }

  // ---------- 修仙：宣纸水墨 ----------
  function drawInk(ctx, quiz, r, opt) {
    ctx.fillStyle = '#f2e8d5'; ctx.fillRect(0, 0, W, H);
    // 纸纹
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { ctx.fillStyle = `rgba(120,90,50,${rnd() * 0.06})`; ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 1 + rnd() * 2); }
    // 远山：只在大字背后，淡淡一层
    ctx.save(); ctx.fillStyle = '#1d1d1b';
    [[0.07, 430, 70, 150, 0], [0.05, 470, 50, 95, 1.3]].forEach(([al, base, amp, per, ph]) => {
      ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(60, 600);
      for (let x = 60; x <= W - 60; x += 12) ctx.lineTo(x, base - Math.abs(Math.sin(x / per + ph)) * amp - Math.sin(x / 37) * 8);
      ctx.lineTo(W - 60, 600); ctx.closePath();
      const fade = ctx.createLinearGradient(0, base - amp, 0, 600); fade.addColorStop(0, '#1d1d1b'); fade.addColorStop(1, 'rgba(29,29,27,0)');
      ctx.fillStyle = fade; ctx.fill();
    });
    ctx.restore();
    // 边框
    ctx.strokeStyle = '#1d1d1b'; ctx.lineWidth = 4; ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.lineWidth = 1.5; ctx.strokeRect(54, 54, W - 108, H - 108);

    ctx.fillStyle = '#1d1d1b'; ctx.textAlign = 'left'; ctx.font = `700 34px ${KAI}`;
    ctx.fillText('AI 修仙 · 境界鉴定', 96, 124);
    ctx.textAlign = 'right'; ctx.font = `400 26px ${KAI}`; ctx.fillStyle = '#1d1d1b99';
    ctx.fillText(opt.date, W - 96, 124);

    // 大字境界
    const t = r.rank.tier;
    ctx.textAlign = 'center'; ctx.fillStyle = '#1d1d1b';
    ctx.font = `900 260px ${KAI}`; ctx.fillText(t.name, W / 2, 420);
    ctx.font = `700 64px ${KAI}`; ctx.fillText(r.rank.step.sub, W / 2, 520);
    ctx.font = `400 34px ${KAI}`; ctx.fillStyle = '#1d1d1bbb';
    ctx.fillText(`第 ${r.rank.step.tier + 1} 境 · ${quiz.powerWord} ${r.power.toLocaleString('en-US')}`, W / 2, 586);

    // 朱砂印章：流派
    const sx = W - 250, sy = 640;
    ctx.save(); ctx.translate(sx + 80, sy + 80); ctx.rotate(-0.06);
    ctx.fillStyle = '#b3261e'; roundRect(ctx, -80, -80, 160, 160, 14); ctx.fill();
    ctx.strokeStyle = '#f2e8d5'; ctx.lineWidth = 5; roundRect(ctx, -66, -66, 132, 132, 8); ctx.stroke();
    ctx.fillStyle = '#f2e8d5'; ctx.font = `900 100px ${KAI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(r.cls.seal || r.cls.name[0], 0, 6);
    ctx.restore(); ctx.textBaseline = 'alphabetic';

    ctx.textAlign = 'left'; ctx.fillStyle = '#1d1d1b';
    ctx.font = `900 64px ${KAI}`; ctx.fillText(`${quiz.classWord}：${r.cls.name}`, 96, 720);
    ctx.font = `400 40px ${KAI}`; ctx.fillStyle = '#1d1d1bdd';
    wrap(ctx, `“${r.cls.tagline}”`, 96, 800, W - 400, 58, 3);

    // 维度修为（自动适配 4 维或 5 维，有独立品阶时右侧亮出品阶名）
    const isFive = r.dims.length >= 5;
    ctx.strokeStyle = '#1d1d1b33'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(96, isFive ? 964 : 990); ctx.lineTo(W - 96, isFive ? 964 : 990); ctx.stroke();
    let y = isFive ? 1020 : 1060;
    const stepY = isFive ? 62 : 70;
    r.dims.forEach(d => {
      ctx.fillStyle = '#b3261e'; ctx.font = `900 ${isFive ? 34 : 40}px ${KAI}`; ctx.textAlign = 'center';
      ctx.fillText(d.icon, 118, y + 12);
      ctx.fillStyle = '#1d1d1b'; ctx.textAlign = 'left'; ctx.font = `700 ${isFive ? 30 : 34}px ${KAI}`;
      ctx.fillText(d.name, 156, y + 10);
      // 墨条
      const barX = isFive ? 344 : 330;
      const barW = d.grade ? (isFive ? 372 : 420) : 560;
      ctx.fillStyle = '#1d1d1b14'; ctx.fillRect(barX, y - 10, barW, 20);
      ctx.fillStyle = '#1d1d1b'; ctx.globalAlpha = 0.85;
      ctx.beginPath(); const bw = Math.max(22, barW * d.pct);
      ctx.moveTo(barX, y - 12); ctx.lineTo(barX + bw, y - 6); ctx.lineTo(barX + bw - 8, y + 12); ctx.lineTo(barX, y + 10); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.textAlign = 'right'; ctx.font = `700 ${isFive ? 26 : 30}px ${KAI}`;
      const rightTxt = d.grade ? `${d.grade.name} ${d.score}/${d.max}` : `${d.score}/${d.max}`;
      ctx.fillText(rightTxt, W - 96, y + 10);
      y += stepY;
    });

    ctx.textAlign = 'center'; ctx.fillStyle = '#1d1d1b88'; ctx.font = `400 24px ${KAI}`;
    ctx.fillText(`${opt.url}  ·  趣味测试，不作修为凭证`, W / 2, H - 76);
  }

  function draw(canvas, quiz, r, opt) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    (quiz.theme === 'ink' ? drawInk : drawEsports)(ctx, quiz, r, opt);
    return canvas;
  }

  root.ResultCard = { draw, W, H };
})(typeof window !== 'undefined' ? window : globalThis);
