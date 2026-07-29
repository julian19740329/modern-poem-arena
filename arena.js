/* ============================================================
   現代詩格鬥場 — 遊戲邏輯（本機練習版）
   ============================================================ */

const MAXHP = 360;
const W = { rebuild: 40, choice: 25, spectrum: 25, speed: 10 }; // 單回合最高 100 傷害

const $  = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

const S = {
  name: '', hpR: MAXHP, hpB: MAXHP, round: 1,
  order: [], cursor: 0, item: null,
  phase: 'play',
  t0: 0,
  line: 0, lineScore: [], lineTries: [], lineHint: [],
  choicePick: null,
  spec: { pos: null, dot: null, dir: null }
};

/* ---------------- 畫面切換 ---------------- */
function show(which) {
  ['screen-start', 'screen-game', 'screen-end'].forEach(s => $(s).classList.toggle('hide', s !== which));
}

/* ---------------- 開始 ---------------- */
$('btnStart').onclick = () => {
  const n = $('nick').value.trim();
  if (!n) { $('nick').focus(); $('nick').placeholder = '請先輸入暱稱'; return; }
  S.name = n;
  newGame();
};

function newGame() {
  S.hpR = S.hpB = MAXHP; S.round = 1;
  S.order = shuffle(POEM_ITEMS.map((_, i) => i)); S.cursor = 0;
  $('nameRed').textContent = '紅方・' + S.name;
  $('log').innerHTML = '';
  drawHP();
  show('screen-game');
  loadItem();
  logLine(`<b>${S.name}</b> 進入格鬥場，對戰開始。`);
}

/* ---------------- 血條 ---------------- */
function drawHP() {
  $('hpRed').style.width = Math.max(0, S.hpR / MAXHP * 100) + '%';
  $('hpBlue').style.width = Math.max(0, S.hpB / MAXHP * 100) + '%';
  $('hpRedTxt').textContent = Math.max(0, S.hpR);
  $('hpBlueTxt').textContent = Math.max(0, S.hpB);
}

function hit(side, dmg) {
  const box = side === 'red' ? $('fRed') : $('fBlue');
  box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
  const d = el('div', 'dmg', '-' + dmg); box.appendChild(d);
  setTimeout(() => d.remove(), 1000);
  if (side === 'red') S.hpR -= dmg; else S.hpB -= dmg;
  drawHP();
}

function logLine(html) {
  const d = el('div'); d.innerHTML = html;
  $('log').prepend(d);
}

/* ---------------- 載入題目 ---------------- */
function loadItem() {
  if (S.cursor >= S.order.length) { S.order = shuffle(S.order); S.cursor = 0; }
  S.item = POEM_ITEMS[S.order[S.cursor++]];
  S.phase = 'play';
  S.t0 = Date.now();
  S.line = 0;
  S.lineScore = []; S.lineTries = []; S.lineHint = [];
  S.choicePick = null;
  S.spec = { pos: null, dot: null, dir: null };

  $('pTitle').textContent = `${S.item.title}／${S.item.author}`;
  $('pMeta').textContent = S.item.source;
  $('roundNo').textContent = S.round;
  $('estDmg').textContent = '0';

  $('btnAttack').textContent = '完成並攻擊';
  $('btnAttack').disabled = true;
  $('btnSkip').disabled = false;

  $('st2').classList.add('locked'); $('choiceBox').classList.add('hide');
  $('st2tip').textContent = '完成第一關後解鎖。';
  $('st3').classList.add('locked'); $('specBox').classList.add('hide');
  $('st3tip').textContent = '完成第二關後解鎖。';
  $('cVerdict').textContent = ''; $('sVerdict').textContent = '';
  $('posTxt').textContent = '目前落點：尚未選擇';

  renderLines();
}

/* ============================================================
   第一關：詩句重組
   ============================================================ */
function renderLines() {
  const box = $('lines'); box.innerHTML = '';
  S.item.rebuild.lines.forEach((L, i) => {
    const b = el('div', 'lineblock');
    b.appendChild(el('div', 'lbl', `第 ${i + 1} 行` + (i > S.line ? '｜未解鎖（完成上一行後開啟）' : '')));

    const slots = el('div', 'slots'); slots.id = 'slots' + i;
    const bank = el('div', 'bank'); bank.id = 'bank' + i;
    b.appendChild(slots); b.appendChild(bank);

    if (i > S.line) { b.style.opacity = .4; box.appendChild(b); return; }

    if (i < S.line) {                       // 已完成
      slots.classList.add('ok');
      L.tokens.forEach(t => slots.appendChild(el('span', 'chip fixed', t)));
      const v = el('div', 'verdict ok', `✓ 正確（本行取得 ${S.lineScore[i]} 點傷害）`);
      b.appendChild(v); box.appendChild(b); return;
    }

    // 進行中的那一行
    const placed = [];
    const pool = shuffle(L.tokens);
    pool.forEach((t, k) => {
      const c = el('span', 'chip', t); c.dataset.k = k;
      c.onclick = () => {
        c.classList.add('used');
        const p = el('span', 'chip placed', t);
        p.onclick = () => { p.remove(); c.classList.remove('used'); const ix = placed.indexOf(p); if (ix > -1) placed.splice(ix, 1); };
        slots.appendChild(p); placed.push(p);
      };
      bank.appendChild(c);
    });

    const acts = el('div', 'row-actions');
    const bCheck = el('button', 'btn sm', '確認這一行');
    const bHint = el('button', 'btn sm ghost', '提示（傷害減半）');
    const bClear = el('button', 'btn sm ghost', '清空');
    acts.append(bCheck, bHint, bClear);
    const verdict = el('div', 'verdict');
    b.appendChild(acts); b.appendChild(verdict);

    bClear.onclick = () => { slots.innerHTML = ''; placed.length = 0; bank.querySelectorAll('.chip').forEach(c => c.classList.remove('used')); };
    bHint.onclick = () => { S.lineHint[i] = true; verdict.className = 'verdict'; verdict.textContent = '提示：' + L.hint; };

    bCheck.onclick = () => {
      const got = [...slots.children].map(x => x.textContent).join('');
      const want = L.tokens.join('');
      if (got !== want) {
        S.lineTries[i] = (S.lineTries[i] || 0) + 1;
        if (S.lineTries[i] >= 3) {
          S.lineScore[i] = 0;
          verdict.className = 'verdict bad';
          verdict.textContent = `✗ 已達 3 次，直接公布：${want}（本行 0 點傷害）`;
          setTimeout(() => nextLine(), 900);
        } else {
          verdict.className = 'verdict bad';
          verdict.textContent = `✗ 順序不對，再試一次（第 ${S.lineTries[i]} 次，共 3 次）`;
        }
        return;
      }
      const per = Math.round(W.rebuild / S.item.rebuild.lines.length);
      S.lineScore[i] = (S.lineTries[i] || S.lineHint[i]) ? Math.round(per / 2) : per;
      verdict.className = 'verdict ok';
      verdict.textContent = `✓ 正確！本行取得 ${S.lineScore[i]} 點傷害`;
      setTimeout(() => nextLine(), 550);
    };

    box.appendChild(b);
  });
}

function nextLine() {
  S.line++;
  if (S.line >= S.item.rebuild.lines.length) { renderLines(); unlockChoice(); }
  else renderLines();
  updateEstimate();
}

/* ============================================================
   第二關：四選一
   ============================================================ */
function unlockChoice() {
  $('st2').classList.remove('locked');
  $('st2tip').textContent = '選出你認為正確的一項。';
  $('choiceBox').classList.remove('hide');
  const C = S.item.choice;
  $('cStem').textContent = C.stem;
  const box = $('cOpts'); box.innerHTML = '';
  C.options.forEach((o, i) => {
    const b = el('button', 'opt', `（${'ABCD'[i]}）${o}`);
    b.onclick = () => {
      if (S.phase !== 'play') return;
      [...box.children].forEach(x => x.classList.remove('sel'));
      b.classList.add('sel');
      S.choicePick = i;
      unlockSpectrum();
      updateEstimate();
    };
    box.appendChild(b);
  });
}

/* ============================================================
   第三關：情感光譜
   ============================================================ */
function unlockSpectrum() {
  if (!$('st3').classList.contains('locked')) return;
  $('st3').classList.remove('locked');
  $('st3tip').textContent = '① 點軸上一格放置情感落點　② 選抒情方式　③ 選情感流向';
  $('specBox').classList.remove('hide');

  const axis = $('axis'); axis.innerHTML = '';
  for (let v = -10; v <= 10; v++) {
    const t = el('button', 'tick'); t.dataset.v = v;
    if (v % 5 === 0) t.appendChild(el('i', null, String(v)));
    t.onclick = () => {
      if (S.phase !== 'play') return;
      S.spec.pos = v;
      paintAxis(); updateEstimate();
    };
    axis.appendChild(t);
  }
  bindSeg('segDot', 'dot');
  bindSeg('segDir', 'dir');
}

function bindSeg(id, key) {
  const box = $(id);
  [...box.querySelectorAll('button')].forEach(b => {
    b.classList.remove('on');
    b.onclick = () => {
      if (S.phase !== 'play') return;
      [...box.querySelectorAll('button')].forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      S.spec[key] = b.dataset.v;
      paintAxis(); updateEstimate();
    };
  });
}

function paintAxis() {
  [...$('axis').children].forEach(t => {
    const v = +t.dataset.v;
    t.classList.toggle('on', v === S.spec.pos);
    t.classList.toggle('solid', S.spec.dot === 'solid');
  });
  const p = S.spec.pos;
  $('posTxt').textContent = p == null ? '目前落點：尚未選擇'
    : `目前落點：${p > 0 ? '+' + p : p}　${p <= -6 ? '（沉痛）' : p < -1 ? '（低落）' : p <= 1 ? '（平靜）' : p < 6 ? '（溫暖）' : '（昂揚）'}`;
}

/* ============================================================
   計分
   ============================================================ */
function calcDamage() {
  const it = S.item;
  let d = { rebuild: 0, choice: 0, spec: 0, speed: 0 };
  d.rebuild = S.lineScore.reduce((a, b) => a + (b || 0), 0);
  d.choice = (S.choicePick === it.choice.answer) ? W.choice : 0;

  const sp = it.spectrum, g = S.spec;
  if (g.pos != null) {
    const diff = Math.abs(g.pos - sp.value);
    d.spec += diff <= (sp.tol ?? 2) ? 15 : (diff <= (sp.tol ?? 2) + 2 ? 7 : 0);
  }
  if (g.dot === sp.dot) d.spec += 5;
  if (g.dir === sp.dir) d.spec += 5;

  const sec = (Date.now() - S.t0) / 1000;
  d.speed = sec <= 60 ? W.speed : Math.max(0, Math.round(W.speed * (180 - sec) / 120));

  d.total = d.rebuild + d.choice + d.spec + d.speed;
  return d;
}

function ready() {
  return S.line >= S.item.rebuild.lines.length &&
    S.choicePick != null &&
    S.spec.pos != null && S.spec.dot && S.spec.dir;
}

function updateEstimate() {
  const d = calcDamage();
  $('estDmg').textContent = d.total;
  $('btnAttack').disabled = !(ready() && S.phase === 'play');
}

/* ============================================================
   攻擊
   ============================================================ */
$('btnAttack').onclick = () => {
  if (S.phase === 'review') { S.round++; loadItem(); return; }
  if (!ready()) return;

  S.phase = 'review';
  $('btnAttack').disabled = true;
  $('btnSkip').disabled = true;

  const d = calcDamage();
  revealAnswers(d);

  hit('blue', d.total);
  logLine(`第 ${S.round} 回合｜<b>${S.name}</b> 造成 <b>${d.total}</b> 傷害（重組 ${d.rebuild}・辨識 ${d.choice}・光譜 ${d.spec}・速度 ${d.speed}）`);

  setTimeout(() => {
    if (S.hpB <= 0) return finish(true);
    const back = 30 + Math.round(Math.random() * 45);
    hit('red', back);
    logLine(`第 ${S.round} 回合｜藍方反擊，造成 <b>${back}</b> 傷害`);
    setTimeout(() => {
      if (S.hpR <= 0) return finish(false);
      $('btnAttack').textContent = '下一回合 →';
      $('btnAttack').disabled = false;
    }, 500);
  }, 1000);
};

function revealAnswers(d) {
  const it = S.item;
  // 四選一
  [...$('cOpts').children].forEach((b, i) => {
    b.classList.remove('sel');
    if (i === it.choice.answer) b.classList.add('right');
    else if (i === S.choicePick) b.classList.add('wrong');
  });
  $('cVerdict').className = 'verdict ' + (S.choicePick === it.choice.answer ? 'ok' : 'bad');
  $('cVerdict').textContent = (S.choicePick === it.choice.answer ? '✓ ' : '✗ ') + it.choice.explain;

  // 光譜
  [...$('axis').children].forEach(t => { if (+t.dataset.v === it.spectrum.value) t.classList.add('ans'); });
  const okDot = S.spec.dot === it.spectrum.dot, okDir = S.spec.dir === it.spectrum.dir;
  const diff = Math.abs(S.spec.pos - it.spectrum.value);
  $('sVerdict').className = 'verdict ' + (diff <= it.spectrum.tol && okDot && okDir ? 'ok' : 'bad');
  $('sVerdict').textContent =
    `參考答案：落點 ${it.spectrum.value}（你 ${S.spec.pos}）` +
    `／${it.spectrum.dot === 'solid' ? '實心點・直抒' : '空心點・含蓄'}${okDot ? ' ✓' : ' ✗'}` +
    `／${it.spectrum.dir === 'left' ? '由揚轉抑' : '由抑轉揚'}${okDir ? ' ✓' : ' ✗'}。${it.spectrum.explain}`;
}

/* ---------------- 其他按鈕 ---------------- */
$('btnSkip').onclick = () => { if (S.phase === 'play') { logLine('（跳過一題，未造成傷害）'); loadItem(); } };
$('btnQuit').onclick = () => show('screen-start');
$('btnAgain').onclick = () => newGame();
$('btnHome').onclick = () => show('screen-start');

/* ---------------- QR：放大投影／複製網址 ---------------- */
const qrOverlay = $('qrOverlay');
$('btnQrBig').onclick = () => qrOverlay.classList.remove('hide');
qrOverlay.onclick = () => qrOverlay.classList.add('hide');
document.addEventListener('keydown', e => { if (e.key === 'Escape') qrOverlay.classList.add('hide'); });

$('btnQrCopy').onclick = async () => {
  const url = $('qrUrl').textContent.trim();
  const b = $('btnQrCopy');
  try {
    await navigator.clipboard.writeText(url);
    b.textContent = '已複製 ✓';
  } catch {
    const r = document.createRange(); r.selectNodeContents($('qrUrl'));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    b.textContent = '已選取，請按 Ctrl+C';
  }
  setTimeout(() => { b.textContent = '複製網址'; }, 2500);
};

function finish(win) {
  $('endTitle').textContent = win ? '勝　利' : '落　敗';
  $('endTitle').className = 'endbig ' + (win ? 'win' : 'lose');
  $('endMsg').textContent = win
    ? `${S.name} 在第 ${S.round} 回合擊倒對手，剩餘體力 ${Math.max(0, S.hpR)}。`
    : `${S.name} 撐到第 ${S.round} 回合。再讀一次詩，捲土重來。`;
  show('screen-end');
}
