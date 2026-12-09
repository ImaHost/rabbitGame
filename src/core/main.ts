// core-loop 프로토타입 화면. 그림 없이 네모와 숫자로 "굴림 → 족보 → 토끼 발동 → 적 처치"만 확인한다.
// 규칙은 ./logic.ts, 설명은 NOTES-core.md.
import './style.css';
import {
  BUNNY, CoreRun, ENEMIES, Enemy, HANDS, HandId, LANES, Phase, PRICE, Resolution, SLOTS, T, WAVES, WaveEnd,
  evaluateHand,
} from './logic';

// ------------------------------------------------------------------ 기본 도구

const $ = <E extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as E;
const h = (tag: string, cls = '', html = '') => { const el = document.createElement(tag); if (cls) el.className = cls; if (html) el.innerHTML = html; return el; };
const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR');
const fmtMult = (n: number) => (Number.isInteger(n) ? String(n) : Number.isInteger(Math.round(n * 1000) / 100) ? n.toFixed(1) : n.toFixed(2));
const LANE_COLOR = ['var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--l5)', 'var(--l6)'];
const TIER_STARS = ['', '★', '★★', '★★★', '★★★★'];

let fast = false;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, fast ? ms * 0.45 : ms));
const restartAnim = (el: HTMLElement, cls: string) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

// ------------------------------------------------------------------ 소리 (WebAudio, 파일 없음)

let ac: AudioContext | null = null;
let muted = false;
function audio(): AudioContext | null {
  if (!ac) { try { ac = new AudioContext(); } catch { ac = null; } }
  if (ac && ac.state === 'suspended') void ac.resume();
  return ac;
}
function tone(freq: number, dur = 0.12, type: OscillatorType = 'triangle', vol = 0.1, delay = 0) {
  if (muted) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.03);
}
const semi = (n: number) => Math.pow(2, n / 12);
const sfx = {
  roll: () => { for (let i = 0; i < 4; i++) tone(500 + Math.random() * 400, 0.035, 'square', 0.03, i * 0.05); },
  hold: () => tone(660, 0.05, 'sine', 0.06),
  step: (k: number) => tone(330 * semi(Math.min(k, 24) * 1.5), 0.13, 'triangle', 0.11),
  hand: () => { tone(392, 0.12, 'triangle', 0.1); tone(523, 0.16, 'triangle', 0.08, 0.06); },
  final: (k: number) => { const b = 330 * semi(Math.min(k, 20) * 1.5); tone(b, 0.25, 'triangle', 0.1); tone(b * 1.25, 0.25, 'triangle', 0.08, 0.04); tone(b * 1.5, 0.3, 'triangle', 0.08, 0.08); },
  hit: () => tone(180 + Math.random() * 40, 0.06, 'square', 0.05),
  kill: () => { tone(880, 0.08, 'sine', 0.08); tone(1320, 0.1, 'sine', 0.06, 0.05); },
  miss: () => tone(140, 0.08, 'sine', 0.04),
  village: () => { tone(90, 0.3, 'sawtooth', 0.12); tone(70, 0.35, 'square', 0.06, 0.03); },
  block: () => tone(520, 0.12, 'square', 0.06),
  yacht: () => { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(392 * semi(s), 0.22, 'triangle', 0.1, i * 0.07)); },
  near: () => { tone(440, 0.18, 'triangle', 0.08); tone(415, 0.3, 'triangle', 0.08, 0.16); },
  buy: () => { tone(660, 0.08, 'sine', 0.08); tone(990, 0.1, 'sine', 0.06, 0.06); },
  clear: () => { [0, 4, 7, 12].forEach((s, i) => tone(523 * semi(s), 0.18, 'triangle', 0.08, i * 0.09)); },
  lose: () => { [0, -3, -7, -12].forEach((s, i) => tone(330 * semi(s), 0.3, 'triangle', 0.08, i * 0.16)); },
};

// ------------------------------------------------------------------ 상태

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
let run = new CoreRun(seed);
let busy = false;
let selected: number | null = null; // 자리 바꾸기용으로 고른 토끼 칸
const enemyEls = new Map<number, HTMLElement>();

// ------------------------------------------------------------------ 화면 뼈대

const stage = h('div'); stage.id = 'stage';
$('#app').append(stage);
stage.innerHTML = `
  <div id="topbar">
    <div class="pill round" id="wave"></div>
    <div class="pill small" id="turn"></div>
    <div class="pill hp" id="hp"></div>
    <div class="pill gold" id="gold"></div>
    <div class="spacer"></div>
    <button class="btn" id="btn-help">도움말</button>
    <button class="btn" id="btn-speed">빠르게: 끔</button>
    <button class="btn" id="btn-sound">소리: 켬</button>
    <button class="btn" id="btn-restart">처음부터</button>
  </div>
  <div id="bunnies"></div>
  <div id="field">
    <div id="village"><div class="vname round">토끼 마을</div><div class="vhp" id="vhp"></div><div style="font-size:20px;opacity:.8;text-align:center">적이 닿으면<br>♥ 감소</div></div>
    <div id="lanes"></div>
    <div id="enemies"></div>
    <div id="fx"></div>
  </div>
  <div id="tray">
    <div id="dice"></div>
    <div id="tray-info"><div id="rolls"></div><div id="hint"></div></div>
    <button class="btn sky" id="btn-roll">다시 굴리기</button>
    <button class="btn main round" id="btn-fire">발사!</button>
  </div>
  <div id="side">
    <div id="score">
      <div id="hand-name" class="round"></div>
      <div id="hand-note"></div>
      <div id="formula">
        <div class="box atk"><small>공격력</small><b id="atk">0</b></div><span>×</span>
        <div class="box mult"><small>배율</small><b id="mult">0</b></div>
      </div>
      <div id="dmg-line">주사위 한 발 피해 <b id="dmg">?</b></div>
    </div>
    <div id="hand-table"></div>
  </div>
  <div id="banner"></div>
  <div id="overlay"></div>`;

// 1920×1080 을 창에 맞춤
function fit() {
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `scale(${s})`;
  stage.style.left = `${(window.innerWidth - 1920 * s) / 2}px`;
  stage.style.top = `${(window.innerHeight - 1080 * s) / 2}px`;
}
window.addEventListener('resize', fit); fit();

// 줄과 칸
const LANE_TOP = (l: number) => l * 102;
const CELL_LEFT = (c: number) => 56 + (c - 1) * 250; // 줄 안쪽 좌표
const LANE_X0 = 180; // 전장 안에서 줄이 시작하는 x
/** 전장 좌표: 적 위치 p 의 가운데 x */
const posX = (p: number) => (p <= 0 ? 86 : LANE_X0 + CELL_LEFT(1) + 121 + (p - 1) * 250);
const lanesEl = $('#lanes');
for (let l = 0; l < LANES; l++) {
  const lane = h('div', 'lane'); lane.style.top = `${LANE_TOP(l)}px`; lane.dataset.lane = String(l);
  const tag = h('div', 'tag', `<span>${l + 1}</span>`); tag.style.background = LANE_COLOR[l];
  tag.append(h('div', 'aim'));
  lane.append(tag);
  for (let c = 1; c <= T.FIELD; c++) {
    const cell = h('div', 'cell'); cell.style.left = `${CELL_LEFT(c)}px`; cell.style.width = '242px'; cell.dataset.cell = String(c);
    lane.append(cell);
  }
  const gate = h('div', 'gate'); gate.style.left = `${CELL_LEFT(T.FIELD + 1)}px`; gate.style.width = `${1176 - CELL_LEFT(T.FIELD + 1)}px`;
  lane.append(gate);
  lanesEl.append(lane);
}
const diceEl = $('#dice');
for (let i = 0; i < 5; i++) {
  const d = h('div', 'die', `<span class="held-tag">잡음</span><span class="num">1</span><span class="lane-chip"></span>`);
  d.dataset.die = String(i);
  d.addEventListener('click', () => onDie(i));
  diceEl.append(d);
}
const handOrder: HandId[] = ['none', 'pair', 'twoPair', 'triple', 'smallStraight', 'fullHouse', 'largeStraight', 'four', 'yacht'];
$('#hand-table').innerHTML = handOrder.map((id) => {
  const d = HANDS[id];
  return `<div class="hrow" data-hand="${id}"><b>${d.name}</b><span class="val">${d.atk} × ${d.mult}</span><span class="note">${d.note}</span></div>`;
}).join('');

// ------------------------------------------------------------------ 그리기

function renderTop() {
  $('#wave').textContent = run.wave === 0 ? '출발 준비' : `웨이브 ${run.wave} / ${WAVES}`;
  const t = $('#turn');
  t.style.display = run.wave ? '' : 'none';
  t.textContent = `턴 ${run.turn} · 남은 적 무리 ${run.spawnsLeft}`;
  $('#hp').textContent = `♥ ${run.villageHp} / ${T.VILLAGE_HP}`;
  $('#gold').textContent = `● ${run.gold} 골드`;
  $('#vhp').textContent = `♥ ${run.villageHp}`;
}

function bunnyCard(id: string, stacks = 0): HTMLElement {
  const b = BUNNY[id];
  const c = h('div', `card t${b.tier}`);
  const extra = id === 'dalbit' && stacks > 0 ? ` <span class="stack">(지금 +${stacks})</span>` : '';
  c.innerHTML = `<div class="top"><span class="name round">${b.name}</span><span class="job">${b.job}</span><span class="tier">${TIER_STARS[b.tier]}</span></div>
    <div class="desc">${b.desc}${extra}</div>`;
  return c;
}

function renderBunnies() {
  const box = $('#bunnies');
  box.innerHTML = '';
  const canEdit = !busy && (run.phase === 'shop' || run.phase === 'roll');
  for (let s = 0; s < SLOTS; s++) {
    const slot = h('div', 'slot');
    slot.dataset.slot = String(s);
    const inst = run.bunnies[s];
    if (!inst) {
      slot.innerHTML = `<span class="order">${s + 1}</span>빈 자리`;
      if (selected !== null && canEdit) { slot.style.cursor = 'pointer'; slot.addEventListener('click', () => { run.swap(selected!, s); selected = null; renderAll(); }); }
    } else {
      const card = bunnyCard(inst.id, inst.stacks);
      if (selected === s) card.style.boxShadow = '0 0 0 6px var(--mint)';
      if (canEdit) {
        const tools = h('div', 'tools');
        const mv = h('button', 'btn', selected === s ? '취소' : (selected !== null ? '여기와 바꾸기' : '자리 바꾸기')) as HTMLButtonElement;
        mv.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (selected === null) selected = s; else if (selected === s) selected = null; else { run.swap(selected, s); selected = null; }
          renderAll();
        });
        tools.append(mv);
        if (run.phase === 'shop') {
          const sell = h('button', 'btn', `판매 +${run.sellPrice(s)}`) as HTMLButtonElement;
          sell.addEventListener('click', (ev) => { ev.stopPropagation(); run.sell(s); selected = null; sfx.buy(); renderAll(); showShop(shopEnd); });
          tools.append(sell);
        }
        card.append(tools);
      }
      slot.append(card);
    }
    box.append(slot);
  }
}

function renderDice(lockAll = false) {
  const { kindFace } = evaluateHand(run.dice);
  diceEl.querySelectorAll<HTMLElement>('.die').forEach((d, i) => {
    const f = run.dice[i];
    $('.num', d).textContent = String(f);
    const chip = $('.lane-chip', d);
    chip.style.background = LANE_COLOR[f - 1];
    chip.textContent = f === 6 ? '자동 조준' : `${f}번 줄`;
    d.classList.toggle('held', run.held[i] && run.phase === 'roll');
    d.classList.toggle('kind', kindFace === f);
    d.classList.toggle('locked', lockAll || run.phase !== 'roll' || run.rollsLeft === 0);
  });
  // 조준 표시: 줄마다 이번에 날아갈 주사위
  const closest = [...run.enemies].sort((a, b) => a.pos - b.pos || a.lane - b.lane)[0];
  lanesEl.querySelectorAll<HTMLElement>('.lane').forEach((lane, l) => {
    const aim = $('.aim', lane);
    aim.innerHTML = '';
    if (run.phase !== 'roll') return;
    run.dice.forEach((f) => {
      const toLane = f === 6 ? (run.has('sixAll') ? l : closest?.lane) : f - 1;
      if (toLane !== l) return;
      const pierce = run.has('pierceAll') || kindFace === f;
      aim.append(h('i', `${pierce ? 'pierce' : ''} ${f === 6 ? 'auto' : ''}`));
    });
  });
}

function renderScoreIdle() {
  const name = $('#hand-name'); const note = $('#hand-note');
  if (run.phase === 'roll') {
    const p = run.preview();
    name.textContent = HANDS[p.hand].name;
    note.textContent = HANDS[p.hand].note || '토끼 효과는 발사할 때 공개';
    $('#atk').textContent = String(p.atk);
    $('#mult').textContent = fmtMult(p.mult);
    $('#dmg').textContent = '?';
    highlightHand(p.hand);
  } else if (run.phase === 'shop') {
    name.textContent = '준비 중'; note.textContent = '';
    $('#atk').textContent = '-'; $('#mult').textContent = '-'; $('#dmg').textContent = '?';
    highlightHand(null);
  }
}
function highlightHand(id: HandId | null) {
  document.querySelectorAll<HTMLElement>('.hrow').forEach((r) => r.classList.toggle('on', r.dataset.hand === id));
}

function renderTray() {
  const rolls = $('#rolls');
  const dots = Array.from({ length: run.maxRolls }, (_, i) => `<i class="${i < run.rollsUsed ? 'used' : ''}"></i>`).join('');
  rolls.innerHTML = run.phase === 'roll' ? `굴림 ${run.rollsUsed} / ${run.maxRolls}<span class="dots">${dots}</span>` : '';
  $('#hint').innerHTML = run.phase === 'roll'
    ? (run.rollsLeft > 0 ? '주사위를 눌러 잡고 나머지를 다시 굴리세요.<br>눈 1~5 = 그 줄 공격 · 6 = 가장 가까운 적' : '굴림을 다 썼어요. 발사!')
    : '';
  const canRoll = run.phase === 'roll' && !busy && run.rollsLeft > 0;
  ($('#btn-roll') as HTMLButtonElement).disabled = !canRoll;
  ($('#btn-roll') as HTMLButtonElement).textContent = run.rollsLeft > 0 ? `다시 굴리기 (${run.rollsLeft})` : '다시 굴리기';
  ($('#btn-fire') as HTMLButtonElement).disabled = run.phase !== 'roll' || busy;
}

function enemyStackIndex(e: { uid: number; lane: number; pos: number }, list: readonly { uid: number; lane: number; pos: number }[]) {
  return list.filter((o) => o.lane === e.lane && Math.abs(o.pos - e.pos) < 0.01 && o.uid < e.uid).length;
}
function placeEnemy(el: HTMLElement, e: Pick<Enemy, 'uid' | 'lane' | 'pos' | 'type'>, k: number) {
  const w = e.type === 'boss' ? 190 : e.type === 'elite' ? 170 : 150;
  const x = posX(e.pos) - w / 2 + k * 46;
  const y = LANE_TOP(e.lane) + (e.type === 'boss' ? 4 : 8) - k * 6;
  el.style.transform = `translate(${x}px, ${y}px)`;
  el.style.zIndex = String(10 + k);
}
function drawEnemy(el: HTMLElement, e: Enemy) {
  const d = ENEMIES[e.type];
  const speed = d.speed >= 2 ? '빠름' : d.speed < 1 ? '느림' : '';
  el.innerHTML = `<div class="ename"><span>${d.name}</span><small>${speed}${d.dmg > 1 ? ` ♥${d.dmg}` : ''}</small></div>
    <div class="hpbar"><i style="width:${Math.max(0, (100 * e.hp) / e.maxHp)}%"></i></div><div class="hptext">${fmt(e.hp)}</div>`;
  el.classList.toggle('arrive', run.phase === 'roll' && e.pos - d.speed <= 0);
}
function syncEnemies(spawnAnim = false) {
  const layer = $('#enemies');
  const alive = new Set(run.enemies.map((e) => e.uid));
  for (const [uid, el] of enemyEls) if (!alive.has(uid)) { el.remove(); enemyEls.delete(uid); }
  for (const e of run.enemies) {
    let el = enemyEls.get(e.uid);
    if (!el) {
      el = h('div', `enemy ${e.type}`);
      enemyEls.set(e.uid, el);
      layer.append(el);
      if (spawnAnim) restartAnim(el, 'spawn');
    }
    drawEnemy(el, e);
    placeEnemy(el, e, enemyStackIndex(e, run.enemies));
  }
  // 위험 칸 표시 + 다음 턴 등장 미리 보기
  lanesEl.querySelectorAll<HTMLElement>('.lane').forEach((lane, l) => {
    lane.querySelectorAll<HTMLElement>('.cell').forEach((c) => c.classList.toggle('danger', c.dataset.cell === '1'));
    const gate = $('.gate', lane);
    gate.innerHTML = '';
    if (run.phase !== 'roll') return;
    for (const s of run.upcoming().filter((s) => s.lane === l)) {
      gate.append(h('div', `ghost ${s.type}`, `다음 턴<br>${ENEMIES[s.type].name}`));
    }
  });
}

function renderAll() {
  renderTop();
  renderBunnies();
  renderDice();
  renderTray();
  renderScoreIdle();
  syncEnemies();
}

// ------------------------------------------------------------------ 연출 도구

function pop(parent: HTMLElement, text: string, x: number, y: number, cls = '', replace = false) {
  if (replace) parent.querySelectorAll(':scope > .pop').forEach((o) => o.remove());
  const p = h('div', `pop ${cls}`, text);
  p.style.left = `${x}px`; p.style.top = `${y}px`;
  parent.append(p);
  setTimeout(() => p.remove(), 900);
}
function banner(text: string, cls = '') {
  const b = $('#banner');
  b.innerHTML = '';
  b.append(h('div', `msg round ${cls}`, text));
  setTimeout(() => { if (b.firstChild && (b.firstChild as HTMLElement).textContent === text) b.innerHTML = ''; }, 1300);
}
function cardOf(slot: number): HTMLElement | null { return $(`#bunnies .slot[data-slot="${slot}"] .card`); }
function dieEl(i: number): HTMLElement { return diceEl.children[i] as HTMLElement; }
function setBox(id: 'atk' | 'mult', val: string) {
  const b = $(`#${id}`); b.textContent = val; restartAnim(b.parentElement!, 'bump');
}

async function animateRoll(indices: number[]) {
  indices.forEach((i) => { const d = dieEl(i); d.classList.add('rolling'); const c = $('.lane-chip', d); c.style.background = '#b9a48e'; c.textContent = '…'; });
  sfx.roll();
  const until = performance.now() + (fast ? 160 : 340);
  while (performance.now() < until) {
    indices.forEach((i) => { $('.num', dieEl(i)).textContent = String(1 + Math.floor(Math.random() * 6)); });
    await new Promise((r) => setTimeout(r, 45));
  }
  indices.forEach((i) => dieEl(i).classList.remove('rolling'));
}

// ------------------------------------------------------------------ 입력

function onDie(i: number) {
  if (busy || run.phase !== 'roll' || run.rollsLeft === 0) return;
  run.toggleHold(i);
  sfx.hold();
  renderDice(); renderTray();
}

async function onRoll() {
  if (busy || run.phase !== 'roll' || run.rollsLeft === 0) return;
  if (run.held.every(Boolean)) { banner('잡지 않은 주사위가 없어요', 'sm'); return; }
  busy = true;
  const idx = [0, 1, 2, 3, 4].filter((i) => !run.held[i]);
  run.roll();
  renderTray();
  await animateRoll(idx);
  busy = false;
  renderAll();
}

async function onFire() {
  if (busy || run.phase !== 'roll') return;
  busy = true;
  selected = null;
  // 연출용으로 발사 전 적 상태를 복사해 둔다 (logic 은 즉시 반영됨)
  const before = new Map(run.enemies.map((e) => [e.uid, { ...e }]));
  const dice = [...run.dice];
  const res = run.fire()!;
  renderBunnies(); renderTray(); renderDice(true);
  await playScore(res, dice);
  await playShots(res, before);
  await playMoves(res, before);
  renderTop();
  if ((run.phase as Phase) === 'defeat') { busy = false; sfx.lose(); showResult(false); return; }
  const end = run.advance();
  if (end) {
    await sleep(250);
    if ((run.phase as Phase) === 'victory') { busy = false; sfx.clear(); showResult(true); return; }
    sfx.clear();
    banner(`웨이브 ${end.wave} 방어 성공!`, 'sm');
    await sleep(900);
    busy = false;
    syncEnemies();
    showShop(end);
    renderAll();
    return;
  }
  // 다음 턴: 새 적 등장 + 첫 굴림
  syncEnemies(true);
  renderTop(); renderBunnies(); renderTray(); renderScoreIdle();
  await animateRoll([0, 1, 2, 3, 4]);
  busy = false;
  renderAll();
}

async function playScore(res: Resolution, dice: number[]) {
  const s = res.score;
  let k = 0;
  const first = s.steps[0];
  if (first.kind === 'hand') {
    $('#hand-name').textContent = HANDS[s.hand].name;
    $('#hand-note').textContent = HANDS[s.hand].note;
    highlightHand(s.hand);
    setBox('atk', String(first.atk)); setBox('mult', fmtMult(first.mult));
    $('#dmg').textContent = '…';
    sfx.hand();
    dice.forEach((f, i) => dieEl(i).classList.toggle('glow', s.kindFace === f));
    await sleep(380);
  }
  for (const st of s.steps.slice(1)) {
    if (st.kind !== 'bunny') continue;
    k += 1;
    const card = cardOf(st.slot);
    if (card) {
      restartAnim(card, 'fire');
      const label = st.op === 'atk' ? `+${st.value} 공격력` : st.op === 'mult' ? `+${fmtMult(st.value)} 배율` : `×${fmtMult(st.value)} 배율`;
      pop(card, label, card.clientWidth / 2, 46, st.op, true);
    }
    if (st.die !== null) restartAnim(dieEl(st.die), 'glow');
    if (st.op === 'atk') setBox('atk', String(st.atk)); else setBox('mult', fmtMult(st.mult));
    sfx.step(k);
    await sleep(st.op === 'xmult' ? 420 : 260);
  }
  const dl = $('#dmg-line');
  $('#dmg').textContent = fmt(s.damage);
  restartAnim(dl, 'big');
  sfx.final(k + 2);
  await sleep(420);
  if (s.hand === 'yacht') {
    restartAnim(stage, 'gold-flash');
    banner('요트!!');
    sfx.yacht();
    await sleep(900);
  } else if (res.nearYacht) {
    banner('요트까지 하나!', 'sm');
    sfx.near();
    await sleep(650);
  }
}

async function playShots(res: Resolution, before: Map<number, Enemy>) {
  const fx = $('#fx');
  const view = new Map([...before].map(([u, e]) => [u, { ...e }]));
  const applyHits = (hits: { uid: number; damage: number; killed: boolean }[]) => {
    for (const hit of hits) {
      const v = view.get(hit.uid); const el = enemyEls.get(hit.uid);
      if (!v || !el) continue;
      v.hp = Math.max(0, v.hp - hit.damage);
      drawEnemy(el, v);
      restartAnim(el, 'hit');
      pop(fx, fmt(hit.damage), posX(v.pos), LANE_TOP(v.lane) - 6, hit.damage >= 1000 ? 'big' : '');
      if (hit.killed) {
        el.classList.add('dead');
        sfx.kill();
        const bounty = ENEMIES[v.type].bounty;
        if (bounty) setTimeout(() => pop(fx, `+${bounty} 골드`, posX(v.pos), LANE_TOP(v.lane) + 40, 'gold'), 120);
      } else sfx.hit();
    }
  };
  for (const shot of res.shots) {
    const d = dieEl(shot.die);
    restartAnim(d, 'glow');
    if (shot.kind === 'miss') {
      const lane = shot.face <= 5 ? shot.face - 1 : 2;
      beam(fx, lane, 1176, LANE_COLOR[shot.face - 1], false, true);
      pop(fx, '빗나감', 700, LANE_TOP(lane) + 10, 'bad');
      sfx.miss();
      await sleep(150);
      continue;
    }
    for (const lane of shot.lanes) {
      const target = shot.hits.map((x) => view.get(x.uid)).find((v) => v && v.lane === lane);
      const len = shot.pierce ? 1176 : (target ? posX(target.pos) - LANE_X0 : 1176);
      beam(fx, lane, len, LANE_COLOR[shot.face - 1], shot.pierce, false);
      restartAnim(lanesEl.children[lane] as HTMLElement, 'flash');
    }
    if (shot.kind === 'redirect') pop(fx, '먹물: 방향 전환', 420, LANE_TOP(shot.lanes[0]) + 10, 'atk');
    await sleep(90);
    applyHits(shot.hits);
    await sleep(shot.pierce ? 230 : 170);
  }
  if (res.blast) {
    restartAnim(stage, 'gold-flash');
    sfx.yacht();
    await sleep(200);
    applyHits(res.blast);
    await sleep(500);
  }
  await sleep(220);
  // 죽은 적 정리
  for (const [uid, el] of enemyEls) {
    const v = view.get(uid);
    if (v && v.hp <= 0) { el.remove(); enemyEls.delete(uid); }
  }
}

function beam(fx: HTMLElement, lane: number, len: number, color: string, pierce: boolean, miss: boolean) {
  const b = h('div', `beam${pierce ? ' pierce' : ''}${miss ? ' miss' : ''}`);
  b.style.left = `${LANE_X0}px`;
  b.style.top = `${LANE_TOP(lane) + 46 - (pierce ? 12 : 7)}px`;
  b.style.width = `${Math.max(40, len)}px`;
  b.style.background = color;
  fx.append(b);
  setTimeout(() => b.remove(), 400);
}

async function playMoves(res: Resolution, before: Map<number, Enemy>) {
  const fx = $('#fx');
  if (res.frozen) {
    banner('실에 묶여 적이 못 움직여요', 'sm');
    await sleep(700);
    return;
  }
  if (!res.moves.length) return;
  // 이동 후 자리 (겹침 계산용)
  const after = res.moves.map((m) => ({ uid: m.uid, lane: before.get(m.uid)!.lane, pos: m.reached ? 0 : m.to }));
  for (const m of res.moves) {
    const el = enemyEls.get(m.uid); const b = before.get(m.uid);
    if (!el || !b) continue;
    el.classList.remove('arrive');
    const a = after.find((x) => x.uid === m.uid)!;
    placeEnemy(el, { ...b, pos: a.pos }, m.reached ? 0 : enemyStackIndex(a, after.filter((x) => x.pos > 0)));
  }
  await sleep(360);
  const village = $('#village');
  for (const m of res.moves.filter((x) => x.reached)) {
    const el = enemyEls.get(m.uid);
    if (m.blocked) {
      pop(fx, '콩떡이 막음!', 90, 200, 'atk');
      sfx.block();
    } else {
      restartAnim(village, 'shake');
      pop(fx, `−${m.damage} ♥`, 90, 160, 'bad');
      sfx.village();
    }
    if (el) { el.classList.add('dead'); setTimeout(() => { el.remove(); enemyEls.delete(m.uid); }, 260); }
    await sleep(260);
  }
}

// ------------------------------------------------------------------ 상점·결과·도움말

function waveInfo(w: number): string {
  if (w === WAVES) return `웨이브 ${w}: 보스 <b>여우 왕</b> (체력이 아주 많고 느림, 닿으면 ♥10)`;
  if (w === 4 || w === 6) return `웨이브 ${w}: <b>대장 늑대</b> 등장 (닿으면 ♥3)`;
  if (w === 1) return '웨이브 1: 족제비가 한두 마리씩';
  if (w === 2) return '웨이브 2: 빠른 여우가 섞여요 (한 번에 2칸)';
  return `웨이브 ${w}: 족제비·여우·늑대`;
}

function showShop(end: WaveEnd | null) {
  const ov = $('#overlay');
  ov.className = 'show';
  const reward = end
    ? `보상 +${end.base} 골드 · 이자 +${end.interest}${end.bonus ? ` · 꿀단지 +${end.bonus}` : ''}${end.heal ? ` · 마을 체력 +${end.heal}` : ''}`
    : '골드로 토끼를 데려오세요. 토끼는 <b>왼쪽부터 차례로</b> 발동해요. 순서가 중요합니다.';
  ov.innerHTML = `<div class="panel">
    <h2 class="round">${end ? `웨이브 ${end.wave} 방어 성공!` : '출발 준비'}</h2>
    <div class="sub">${reward}</div>
    <div class="offers"></div>
    <div class="shop-row">
      <button class="btn sky" id="btn-reroll">다시 뽑기 ${T.SHOP_REROLL_COST}골드</button>
      <button class="btn mint" id="btn-repair">마을 수리 ${T.REPAIR_COST}골드 (♥+${T.REPAIR_HP})</button>
      <div class="grow"></div>
      <button class="btn main round" id="btn-start" style="font-size:30px;padding:14px 30px">웨이브 ${run.wave + 1} 시작 ▶</button>
    </div>
    <div class="next-info">${waveInfo(run.wave + 1)} · 이자: 골드 5마다 +1 (최대 ${T.INTEREST_MAX}) · 위의 토끼 카드에서 판매·자리 바꾸기</div>
  </div>`;
  const offers = $('.offers', ov);
  run.offers.forEach((id, i) => {
    const wrap = h('div', `offer${id ? '' : ' sold'}`);
    if (id) {
      const card = bunnyCard(id);
      const price = PRICE[BUNNY[id].tier];
      const btn = h('button', 'btn main', `데려오기 ${price}골드`) as HTMLButtonElement;
      btn.disabled = run.gold < price || !run.bunnies.includes(null);
      if (!run.bunnies.includes(null)) btn.textContent = '자리가 없어요 (판매 먼저)';
      btn.addEventListener('click', () => { if (run.buy(i)) { sfx.buy(); showShop(end); renderAll(); } });
      card.append(btn);
      wrap.append(card);
    } else {
      wrap.append(h('div', 'card', '<div class="desc" style="display:grid;place-items:center;font-size:26px">데려왔어요</div>'));
    }
    offers.append(wrap);
  });
  const rr = $('#btn-reroll', ov) as HTMLButtonElement;
  rr.disabled = run.gold < T.SHOP_REROLL_COST;
  rr.addEventListener('click', () => { if (run.rerollShop()) { sfx.roll(); showShop(end); renderAll(); } });
  const rp = $('#btn-repair', ov) as HTMLButtonElement;
  rp.disabled = run.gold < T.REPAIR_COST || run.villageHp >= T.VILLAGE_HP;
  rp.addEventListener('click', () => { if (run.repair()) { sfx.buy(); showShop(end); renderAll(); } });
  $('#btn-start', ov).addEventListener('click', startWave);
  // 판매 후 상점 버튼 상태도 갱신되도록
  shopEnd = end;
}
let shopEnd: WaveEnd | null = null;

async function startWave() {
  if (run.phase !== 'shop' || busy) return;
  hideOverlay();
  selected = null;
  run.startWave();
  busy = true;
  banner(`웨이브 ${run.wave}`, 'sm');
  syncEnemies(true);
  renderTop(); renderBunnies(); renderTray(); renderScoreIdle();
  await animateRoll([0, 1, 2, 3, 4]);
  busy = false;
  renderAll();
}

function hideOverlay() { const ov = $('#overlay'); ov.className = ''; ov.innerHTML = ''; }

function showResult(win: boolean) {
  const ov = $('#overlay');
  ov.className = 'full show';
  const st = run.stats;
  const top = (Object.entries(st.hands) as [HandId, number][]).sort((a, b) => b[1] - a[1])[0];
  ov.innerHTML = `<div class="panel result">
    <h2 class="round">${win ? '마을을 지켜냈어요!' : '마을이 무너졌어요…'}</h2>
    <div class="sub">${win ? `${WAVES}웨이브를 모두 막았어요.` : `웨이브 ${run.wave}에서 졌어요.`}</div>
    <div class="stats">
      <div>버틴 턴 <b>${st.turns}</b></div><div>처치한 적 <b>${st.kills}</b></div>
      <div>최고 한 발 피해 <b>${fmt(st.bestShot)}</b></div><div>요트 <b>${st.yachts}번</b></div>
      <div>가장 많이 낸 족보 <b>${HANDS[top[0]].name}</b></div><div>남은 마을 체력 <b>${run.villageHp}</b></div>
    </div>
    <div style="font-size:22px;margin-bottom:8px">마지막 토끼: ${run.bunnies.filter(Boolean).map((b) => BUNNY[b!.id].name).join(' → ') || '없음'}</div>
    <div class="ask">스스로 확인해 보기: 굴릴 때마다 "잡을까, 다시 굴릴까" 고민했나요? 지금 바로 한 판 더 하고 싶나요?</div>
    <button class="btn main round" id="btn-again" style="font-size:32px;padding:14px 40px">한 판 더</button>
  </div>`;
  $('#btn-again', ov).addEventListener('click', () => newRun());
}

function showHelp(onClose?: () => void) {
  const ov = $('#overlay');
  const prev = ov.innerHTML; const prevCls = ov.className;
  ov.className = 'full show';
  ov.innerHTML = `<div class="panel help">
    <h2 class="round">토끼 마을 수비대 · 핵심 재미 실험</h2>
    <div class="sub">그림 없이 규칙만 있는 판이에요. 한 판 10분 정도.</div>
    <ol>
      <li>주사위 5개를 굴려요. 마음에 드는 주사위를 눌러 <b>잡고</b>, 나머지를 다시 굴려요. 한 턴에 3번까지.</li>
      <li>눈 <b>1~5는 그 번호 줄</b>을 공격하고, <b>6은 마을에 가장 가까운 적</b>을 자동으로 노려요.</li>
      <li>족보가 <b>공격력 × 배율</b>을 정하고, 주사위 5개가 전부 그 피해로 한 발씩 쏴요. 트리플 이상이면 그 눈 주사위가 <b>줄 전체를 관통</b>, 요트는 <b>전체 폭발</b>.</li>
      <li>토끼는 <b>왼쪽부터 차례로</b> 발동해요. "+배율" 다음에 "×배율"이 오게 놓으면 더 세요.</li>
      <li>적이 왼쪽 마을에 닿으면 체력이 깎여요. 빨간 테두리 적은 다음 턴에 도착해요. ${WAVES}웨이브를 버티면 승리.</li>
    </ol>
    <div class="keys">단축키: 1~5 주사위 잡기 · Space 다시 굴리기 · Enter 발사</div>
    <button class="btn main round" id="btn-ok" style="font-size:30px;padding:12px 40px">알겠어요</button>
  </div>`;
  $('#btn-ok', ov).addEventListener('click', () => {
    ov.className = prevCls; ov.innerHTML = prev;
    if (run.phase === 'shop') showShop(shopEnd);
    else if (run.phase === 'victory' || run.phase === 'defeat') showResult(run.phase === 'victory');
    onClose?.();
  });
}

function newRun(s?: number) {
  seed = s ?? Math.floor(Math.random() * 1e9);
  run = new CoreRun(seed);
  for (const el of enemyEls.values()) el.remove();
  enemyEls.clear();
  busy = false; selected = null; shopEnd = null;
  hideOverlay();
  renderAll();
  showShop(null);
}

// ------------------------------------------------------------------ 버튼·키

$('#btn-roll').addEventListener('click', () => void onRoll());
$('#btn-fire').addEventListener('click', () => void onFire());
$('#btn-restart').addEventListener('click', () => { if (!busy) newRun(); });
$('#btn-help').addEventListener('click', () => { if (!busy) showHelp(); });
$('#btn-speed').addEventListener('click', () => { fast = !fast; $('#btn-speed').textContent = `빠르게: ${fast ? '켬' : '끔'}`; });
$('#btn-sound').addEventListener('click', () => { muted = !muted; $('#btn-sound').textContent = `소리: ${muted ? '끔' : '켬'}`; });
window.addEventListener('keydown', (ev) => {
  if ($('#overlay').classList.contains('full')) return;
  if (run.phase === 'roll') {
    if (ev.key >= '1' && ev.key <= '5') onDie(Number(ev.key) - 1);
    else if (ev.code === 'Space' || ev.key === 'r') { ev.preventDefault(); void onRoll(); }
    else if (ev.key === 'Enter' || ev.key === 'f') { ev.preventDefault(); void onFire(); }
  } else if (run.phase === 'shop' && ev.key === 'Enter') void startWave();
});

// 자동 확인용 (헤드리스 브라우저)
(window as any).__core = { get run() { return run; }, newRun, onFire, onRoll, onDie, startWave, get busy() { return busy; }, setFast: (v: boolean) => { fast = v; }, setMuted: (v: boolean) => { muted = v; } };

renderAll();
showShop(null);
if (!params.has('nohelp')) showHelp();
