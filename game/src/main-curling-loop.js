// Button & Broom — The Lantern Curling Club.
// A complete curling match against the Frostbite club: aim with the mouse,
// set power and curl, throw, then sweep to bend fate. Four ends, six stones
// a side per end, hammer flips to whoever did not score. Everything is
// drawn and sounded in code; the game runs offline from static files.

import {
  SHEET, TEAMS, STONES_PER_END, ENDS_IN_MATCH, ICE,
  makeStone, stepStones, applyHogRule, scoreEnd, nextHammer,
  planAiShot, launchVelocity, drawSpeed, DIFFICULTIES, DIFFICULTY_ORDER, matchOutcome,
  TAP_LAYOUT, hitRect, firstThrower, nextThrower,
} from './curling-rules.js';
import {
  VIEW, toPx, drawArena, drawSheet, drawTrail, drawStone, drawPerson, panel, meter, drawScoreTower,
} from './render-arena-sheet.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotScene = params.get('shot');

const SHOT_TYPES = {
  draw: { name: 'DRAW', key: '1', blurb: 'onto the button' },
  guard: { name: 'GUARD', key: '2', blurb: 'front of the house' },
  takeout: { name: 'TAKEOUT', key: '3', blurb: 'smash their stone' },
};

const state = {
  phase: 'aim', // aim | slide | ai-think | end-card | match-card
  end: 1,
  score: { you: 0, cpu: 0 },
  endScores: [],
  hammer: 'cpu', // you throw first in end 1, so CPU holds the hammer
  stones: [],
  thrown: { you: 0, cpu: 0 },
  turn: 'you',
  shotType: 'draw',
  aimY: 0.35, // metres off centre line at the house
  power: 0.52, // 0..1 -> launch speed
  curl: 1, // -1 in-turn .. +1 out-turn, sign only in club play
  sweeping: false,
  message: 'Your stone. Aim with the mouse, SPACE to throw!',
  subMessage: 'Draw weight is marked on the power meter — sweep to stretch it.',
  timer: 0,
  lastResult: null,
  muted: false,
  mode: 'cpu', // cpu = 1P vs AI, hotseat = 2P same keyboard/mouse/touch
  difficulty: 'club',
  extraEnd: false,
  help: false,
  paused: false,
  t: 0,
};

function speedForPower(p) { return 3.1 + p * 5.6; }
function powerForSpeed(v) { return (v - 3.1) / 5.6; }

function stonesLeft(team) { return STONES_PER_END - state.thrown[team]; }
function endOver() { return stonesLeft('you') === 0 && stonesLeft('cpu') === 0; }
function humanTurn() { return state.mode === 'hotseat' || state.turn === 'you'; }
function teamLabel(team) { return state.mode === 'hotseat' ? (team === 'you' ? 'PLAYER 1' : 'PLAYER 2') : TEAMS[team].short; }

// --- sound: tiny WebAudio clacks, broom swishes and crowd swells ----------
let audio = null;
function beep(freq, dur, type = 'sine', gain = 0.12) {
  if (state.muted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const sfx = {
  throwStone: () => beep(220, 0.18, 'triangle', 0.1),
  clack: () => beep(1400, 0.07, 'square', 0.08),
  sweep: () => beep(700 + Math.random() * 300, 0.06, 'sawtooth', 0.02),
  score: () => { beep(660, 0.16); setTimeout(() => beep(880, 0.22), 130); },
  groan: () => beep(180, 0.3, 'triangle', 0.1),
};

// --- match flow -------------------------------------------------------------
function resetMatch() {
  state.end = 1;
  state.score = { you: 0, cpu: 0 };
  state.endScores = [];
  state.hammer = 'cpu';
  state.extraEnd = false;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = { you: 0, cpu: 0 };
  // The team without the hammer throws the first stone of the end.
  state.turn = firstThrower(state.hammer);
  state.lastResult = null;
  nextTurn(state.extraEnd ? `EXTRA END ${state.end} — tied match, this end decides!` : `End ${state.end} of ${ENDS_IN_MATCH}. ${TEAMS[state.hammer].short} holds the hammer 🔨`);
}

function nextTurn(prefix = '') {
  if (endOver()) return finishEnd();
  state.phase = humanTurn() ? 'aim' : 'ai-think';
  state.timer = humanTurn() ? 0 : 1.15;
  state.sweeping = false;
  if (humanTurn()) {
    applyShotPreset(state.shotType);
    state.message = `${prefix} ${teamLabel(state.turn)} stone (${stonesLeft(state.turn)} left).`.trim();
  } else {
    state.message = `${prefix} Frostbite skip is reading the ice…`.trim();
  }
  statusEl.textContent = state.message;
}

function applyShotPreset(type) {
  state.shotType = type;
  if (type === 'draw') {
    state.power = powerForSpeed(drawSpeed(SHEET.houseX));
    state.aimY = 0.35;
  } else if (type === 'guard') {
    state.power = powerForSpeed(drawSpeed(SHEET.houseX - 3.6));
    state.aimY = -0.4;
  } else {
    const target = cpuShotStone();
    state.power = powerForSpeed(drawSpeed((target?.x ?? SHEET.houseX) + 6.5));
    state.aimY = target?.y ?? 0;
  }
}

function cpuShotStone() {
  const opp = state.turn === 'you' ? 'cpu' : 'you';
  return state.stones.filter((s) => !s.out && s.team === opp)
    .sort((a, b) => Math.hypot(a.x - SHEET.houseX, a.y) - Math.hypot(b.x - SHEET.houseX, b.y))[0] ?? null;
}

function throwStone(team, shot) {
  const stone = makeStone(team, SHEET.hackX, 0);
  const v = launchVelocity(shot);
  stone.vx = v.vx; stone.vy = v.vy; stone.spin = shot.spin;
  stone.moving = true;
  state.stones.push(stone);
  state.thrown[team]++;
  state.phase = 'slide';
  state.currentStone = stone;
  sfx.throwStone();
  state.message = humanTurn()
    ? `${teamLabel(team)} ${SHOT_TYPES[state.shotType].name} away! Hold SPACE / touch to SWEEP!`
    : `Frostbite throws a ${shot.type.toUpperCase()}…`;
  statusEl.textContent = state.message;
}

function throwPlayerStone() {
  const targetX = state.shotType === 'guard' ? SHEET.houseX - 3.6
    : state.shotType === 'takeout' ? (cpuShotStone()?.x ?? SHEET.houseX)
    : SHEET.houseX;
  throwStone(state.turn, {
    type: state.shotType, targetX, targetY: state.aimY,
    speed: speedForPower(state.power), spin: state.curl * 0.85, aimError: 0,
  });
}

function settleShot() {
  const stone = state.currentStone;
  const ruling = applyHogRule(state.stones, stone.id);
  if (ruling === 'hogged') {
    state.subMessage = 'Hogged! The stone never crossed the far hog line — removed.';
    sfx.groan();
  } else if (ruling === 'through') {
    state.subMessage = 'Through the house and out the back — removed.';
    sfx.groan();
  } else {
    const d = Math.hypot(stone.x - SHEET.houseX, stone.y);
    state.subMessage = stone.out ? 'Out of play off the side boards.'
      : d <= SHEET.rings[0] ? `Stone sits ${d.toFixed(2)} m from the button.`
      : 'Stone stops short of the house — a guard, maybe.';
  }
  // Alternate throws; a side out of stones lets the other throw the rest.
  state.turn = nextThrower(state.thrown, state.turn) ?? state.turn;
  nextTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastResult = result;
  if (result.scorer) state.score[result.scorer] += result.points;
  state.endScores.push({ end: state.end, ...result });
  state.hammer = nextHammer(state.hammer, result);
  const outcome = matchOutcome(state.score, state.end);
  state.extraEnd = outcome.extraEnd && !outcome.finished;
  state.phase = outcome.finished ? 'match-card' : 'end-card';
  state.timer = 4.2;
  if (result.scorer === 'you') sfx.score(); else if (result.scorer) sfx.groan();
  state.message = state.extraEnd
    ? `TIED ${state.score.you}–${state.score.cpu}! Extra end decides the match!`
    : result.scorer
    ? `${TEAMS[result.scorer].short} scores ${result.points} in end ${state.end}!`
    : `Blank end ${state.end} — nobody scores, hammer stays.`;
  statusEl.textContent = state.message;
}

// --- input ------------------------------------------------------------------
function toggleMode(mode) {
  state.mode = mode ?? (state.mode === 'cpu' ? 'hotseat' : 'cpu');
  // Switching mid-turn must hand the turn to the right pilot: AI think
  // becomes a human aim in hotseat, and a CPU aim becomes AI think in 1P.
  if ((state.phase === 'ai-think' && humanTurn()) ||
      (state.phase === 'aim' && !humanTurn())) {
    nextTurn(state.mode === 'hotseat' ? '2P hotseat on.' : '1P vs CPU on.');
  }
}

const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Digit1') applyShotPreset('draw');
  if (e.code === 'Digit2') applyShotPreset('guard');
  if (e.code === 'Digit3') applyShotPreset('takeout');
  if (e.code === 'KeyQ') state.curl = -1;
  if (e.code === 'KeyE') state.curl = 1;
  if (e.code === 'KeyM') state.muted = !state.muted;
  if (e.code === 'KeyT') toggleMode();
  if (e.code === 'KeyG') state.difficulty = DIFFICULTY_ORDER[(DIFFICULTY_ORDER.indexOf(state.difficulty) + 1) % 3];
  if (e.code === 'KeyH') state.help = !state.help;
  if (e.code === 'KeyP') state.paused = !state.paused;
  if (e.code === 'KeyR') resetMatch();
  if (e.code === 'Space') {
    e.preventDefault();
    if (state.phase === 'aim') throwPlayerStone();
    else if (state.phase === 'end-card') advanceEnd();
    else if (state.phase === 'match-card') resetMatch();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));

let mouseDown = false;
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = ((e.clientX - r.left) / r.width) * VIEW.w;
  const my = ((e.clientY - r.top) / r.height) * VIEW.h;
  if (state.phase === 'aim' && mx > VIEW.left + 200) {
    state.aimY = Math.max(-2.1, Math.min(2.1, (my - VIEW.centreY) / 64));
  }
  state.mouse = { x: mx, y: my };
});
canvas.addEventListener('pointerdown', (e) => {
  mouseDown = true;
  const r = canvas.getBoundingClientRect();
  const mx = ((e.clientX - r.left) / r.width) * VIEW.w;
  const my = ((e.clientY - r.top) / r.height) * VIEW.h;
  if (state.help || state.paused) { state.help = false; state.paused = false; return; }
  // Mode + difficulty selectors, bottom-right: 48px-tall hit areas
  // (TAP_LAYOUT), labelled, clickable/tappable.
  for (const pill of TAP_LAYOUT.modePills) {
    if (hitRect(pill, mx, my)) { toggleMode(pill.mode); return; }
  }
  for (const pill of TAP_LAYOUT.difficultyPills) {
    if (hitRect(pill, mx, my)) { state.difficulty = pill.difficulty; return; }
  }
  // Shot-type cards live in the bottom panel (64px tall hit areas).
  if (state.phase === 'aim') {
    for (const card of TAP_LAYOUT.shotCards) {
      if (hitRect(card, mx, my)) { applyShotPreset(card.type); return; }
    }
  }
  if (state.phase === 'aim' && my < 640) throwPlayerStone();
  else if (state.phase === 'end-card') advanceEnd();
  else if (state.phase === 'match-card') resetMatch();
});
addEventListener('pointerup', () => { mouseDown = false; });

function advanceEnd() {
  state.end++;
  startEnd();
}

// --- update -----------------------------------------------------------------
function update(dt) {
  if (state.paused || state.help) return;
  state.t += dt;
  if (state.phase === 'aim') {
    if (keys.has('ArrowUp') || keys.has('KeyW')) state.power = Math.min(1, state.power + dt * 0.35);
    if (keys.has('ArrowDown') || keys.has('KeyS')) state.power = Math.max(0, state.power - dt * 0.35);
    if (keys.has('ArrowLeft') || keys.has('KeyA')) state.aimY = Math.max(-2.1, state.aimY - dt * 1.4);
    if (keys.has('ArrowRight') || keys.has('KeyD')) state.aimY = Math.min(2.1, state.aimY + dt * 1.4);
  }
  if (state.phase === 'ai-think') {
    state.timer -= dt;
    if (state.timer <= 0) throwStone('cpu', planAiShot(state.stones, Math.random, state.difficulty));
  }
  if (state.phase === 'slide') {
    const stone = state.currentStone;
    state.sweeping = (state.mode === 'hotseat' || stone.team === 'you') && (keys.has('Space') || mouseDown);
    if (state.sweeping && Math.random() < 0.3) sfx.sweep();
    // Fixed substeps keep collisions honest at any frame rate.
    let moving = true;
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      moving = stepStones(state.stones, dt / steps, state.sweeping ? stone.team : null);
    }
    if (state.stones.some((s) => s.clacked)) {
      sfx.clack();
      state.stones.forEach((s) => { s.clacked = false; });
    }
    if (!moving) settleShot();
  }
  if (state.phase === 'end-card') {
    state.timer -= dt;
    if (state.timer <= 0) advanceEnd();
  }
}

// --- drawing ----------------------------------------------------------------
function drawTopBar() {
  panel(ctx, 24, 14, 1232, 68);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('🥌 BUTTON & BROOM', 44, 40);
  ctx.fillStyle = '#bcd6ea'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('THE LANTERN CURLING CLUB · SHEET 1', 46, 66);
  // End + score + hammer, the three things the brief demands on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(state.extraEnd ? `EXTRA END ${state.end}` : `END ${state.end} / ${ENDS_IN_MATCH}`, 520, 40);
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#bcd6ea';
  ctx.fillText(state.phase === 'match-card' ? 'FINAL' : state.extraEnd ? 'TIE-BREAK END' : 'IN PLAY', 520, 66);
  const scoreBox = (x, team) => {
    const t = TEAMS[team];
    ctx.fillStyle = t.color; ctx.beginPath(); ctx.roundRect(x, 22, 196, 52, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(t.short, x + 16, 40);
    ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(String(state.score[team]), x + 128, 48);
    if (state.hammer === team) {
      ctx.font = '24px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('🔨', x + 140, 40);
      ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillStyle = '#ffe9a8';
      ctx.fillText('HAMMER', x + 140, 62);
    }
  };
  scoreBox(648, 'you');
  scoreBox(862, 'cpu');
  // Stones remaining, both teams.
  ctx.textAlign = 'left'; ctx.fillStyle = '#bcd6ea'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('STONES LEFT', 1080, 30);
  for (const [team, y] of [['you', 50], ['cpu', 68]]) {
    ctx.fillStyle = TEAMS[team].color; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(TEAMS[team].short, 1080, y);
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.globalAlpha = i < stonesLeft(team) ? 1 : 0.18;
      ctx.beginPath(); ctx.arc(1124 + i * 21, y, 8, 0, 7);
      ctx.fillStyle = '#dfe9ef'; ctx.fill();
      ctx.fillStyle = TEAMS[team].color; ctx.fillRect(1118 + i * 21, y - 3, 12, 6);
    }
    ctx.globalAlpha = 1;
  }
}

function drawAimGuide() {
  if (state.phase !== 'aim') return;
  const from = toPx(0, 0);
  const targetX = state.shotType === 'guard' ? SHEET.houseX - 3.6 : SHEET.houseX;
  const to = toPx(targetX, state.aimY);
  // Predicted curl path: a gentle arc bending with the chosen turn.
  ctx.strokeStyle = 'rgba(14,124,134,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(from.x + 20, from.y);
  ctx.quadraticCurveTo((from.x + to.x) / 2, from.y + (to.y - from.y) * 0.32 - state.curl * 34, to.x, to.y);
  ctx.stroke(); ctx.setLineDash([]);
  // Target ring + label
  ctx.strokeStyle = '#0e7c86'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(to.x, to.y, 24, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(to.x - 32, to.y); ctx.lineTo(to.x + 32, to.y);
  ctx.moveTo(to.x, to.y - 32); ctx.lineTo(to.x, to.y + 32); ctx.stroke();
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  const aimText = `🎯 AIM: ${SHOT_TYPES[state.shotType].name}`;
  const aw = ctx.measureText(aimText).width + 22;
  // Keep the aim pill clear of the THE HOUSE · BUTTON pill (top-right of
  // the sheet): slide it left and down when the target is high in the house.
  let pillCx = to.x - 150, pillCy = to.y - 98;
  if (pillCx + aw / 2 > 862 && pillCy < 268) { pillCx = 862 - aw / 2; pillCy = Math.max(pillCy + 34, 282); }
  ctx.fillStyle = 'rgba(8,63,69,0.92)';
  ctx.beginPath(); ctx.roundRect(pillCx - aw / 2, pillCy - 14, aw, 28, 14); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.fillText(aimText, pillCx, pillCy + 1);
  // Where this weight stops, if unswept — the honest club readout.
  const stopX = (speedForPower(state.power) ** 2) / (2 * ICE.friction);
  const sp = toPx(Math.min(stopX, SHEET.houseX + 1.2), state.aimY * 0.8);
  ctx.fillStyle = '#b8860b';
  ctx.beginPath(); ctx.moveTo(sp.x, sp.y - 40); ctx.lineTo(sp.x - 10, sp.y - 58); ctx.lineTo(sp.x + 10, sp.y - 58); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  const wl = '⚖ WEIGHT STOPS HERE';
  const ww = ctx.measureText(wl).width + 20;
  const wx = Math.max(70, Math.min(800, sp.x - ww / 2));
  ctx.fillStyle = 'rgba(10,22,38,0.88)';
  ctx.beginPath(); ctx.roundRect(wx, sp.y + 34, ww, 26, 13); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(wl, wx + ww / 2, sp.y + 48);
}

function drawPeople() {
  const house = toPx(SHEET.houseX, 0);
  const hack = toPx(0, 0);
  const throwing = state.phase === 'slide' ? state.currentStone.team : state.turn;
  // Skips stand by the house calling the shot; the throwing team's skip is
  // the big figure with the broom target planted.
  drawPerson(ctx, house.x + 92, VIEW.centreY - 118, throwing, 'skip',
    throwing === 'you' ? 'SKIP MAYA' : 'SKIP BRUNO', state.t, -1);
  const other = throwing === 'you' ? 'cpu' : 'you';
  drawPerson(ctx, house.x + 92, VIEW.centreY + 128, other, 'skip',
    other === 'you' ? 'SKIP MAYA' : 'SKIP BRUNO', state.t + 2, -1);
  // Vice-skips and leads work the middle of the sheet — no dead ice.
  // On the end/match card they step aside so no label peeks from behind it.
  if (state.phase === 'end-card' || state.phase === 'match-card') return;
  const mid = toPx(15.5, 0);
  drawPerson(ctx, mid.x - 120, VIEW.centreY - 128, 'you', 'sweep', 'VICE-SKIP RUTH', state.t + 1);
  drawPerson(ctx, mid.x + 30, VIEW.centreY + 132, 'cpu', 'skip', 'LEAD OTTO', state.t + 3, -1);
  drawPerson(ctx, toPx(8.5, 0).x, VIEW.centreY + 132, 'you', 'skip', 'LEAD PIP', state.t + 5);
  // Thrower in the hack while aiming / thinking.
  if (state.phase === 'aim' || state.phase === 'ai-think') {
    drawPerson(ctx, hack.x + 40, VIEW.centreY - 74, state.turn, 'throw',
      state.turn === 'you' ? 'YOU IN THE HACK' : 'FROSTBITE THROWS', state.t);
    const ready = makeStonePreview(state.turn);
    drawStone(ctx, ready);
  }
  // Sweepers flank the moving stone, brooms working.
  if (state.phase === 'slide' && state.currentStone && !state.currentStone.out) {
    const s = state.currentStone;
    const p = toPx(s.x, s.y);
    const team = s.team;
    drawPerson(ctx, p.x - 6, p.y - 84, team, 'sweep',
      state.sweeping ? 'SWEEPING! FRICTION DOWN' : 'SWEEPERS READY', state.t);
    drawPerson(ctx, p.x - 64, p.y + 92, team, 'sweep', null, state.t + 0.4);
  }
}

function makeStonePreview(team) {
  return { team, x: 0.55, y: 0, out: false, trail: [] };
}

function drawBottomPanel() {
  panel(ctx, 24, 620, 1232, 92);
  // Shot-type cards: 64px tall, big labels — readable and tappable.
  for (const card of TAP_LAYOUT.shotCards) {
    const info = SHOT_TYPES[card.type];
    const active = state.shotType === card.type && humanTurn();
    ctx.fillStyle = active ? '#0e7c86' : 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 12); ctx.fill();
    if (active) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${info.key} · ${info.name}`, card.x + card.w / 2, card.y + 22);
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = '#d7e7f2';
    ctx.fillText(info.blurb, card.x + card.w / 2, card.y + 46);
  }
  // Power meter with draw-weight tick
  const drawP = powerForSpeed(drawSpeed(SHEET.houseX));
  meter(ctx, 584, 658, 250, state.power, '#ffd23f', 'POWER  ↑ ↓',
    `${speedForPower(state.power).toFixed(1)} m/s`);
  ctx.fillStyle = '#7fe3ea';
  ctx.fillRect(584 + 250 * drawP - 2, 652, 4, 28);
  ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('DRAW', 584 + 250 * drawP, 684);
  // Curl + friction readouts
  meter(ctx, 584, 696, 250, state.curl > 0 ? 0.85 : 0.15, '#7fe3ea',
    'CURL  Q / E', state.curl > 0 ? 'OUT ↷' : 'IN ↶');
  const friction = state.sweeping ? ICE.sweptFriction : ICE.friction;
  meter(ctx, 856, 658, 138, friction / 0.5, state.sweeping ? '#ffaa28' : '#8fb8d8',
    'ICE FRICTION', state.sweeping ? 'SWEPT' : 'PEBBLE');
  ctx.fillStyle = '#d7e7f2'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('TOUCH: tap throw · hold sweep', 856, 686);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('📱 PHONE: 48px tap bar below', 856, 702);
  // Mode + AI difficulty selectors (T / G keys, click or tap).
  // Painted pills sit centred in their 48px hit areas (TAP_LAYOUT).
  const pill = (rect, text, on) => {
    ctx.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(rect.x, rect.y + 6, rect.w, 36, 10); ctx.fill();
    ctx.fillStyle = on ? '#22303e' : '#d7e7f2';
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(text, rect.x + rect.w / 2, rect.y + 25);
  };
  ctx.fillStyle = '#bcd6ea'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('MODE', 1006, 647);
  pill(TAP_LAYOUT.modePills[0], '1P vs CPU', state.mode === 'cpu');
  pill(TAP_LAYOUT.modePills[1], '2P HOTSEAT', state.mode === 'hotseat');
  ctx.fillStyle = '#bcd6ea'; ctx.textAlign = 'left';
  ctx.fillText('AI', 1006, 695);
  TAP_LAYOUT.difficultyPills.forEach((rect) =>
    pill(rect, DIFFICULTIES[rect.difficulty].name, state.difficulty === rect.difficulty));
}

function drawMessage() {
  panel(ctx, 290, 584, 700, 40, 'rgba(10,22,38,0.78)');
  ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(state.message, 640, 600);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#bcd6ea';
  ctx.fillText(state.subMessage, 640, 618);
}

function drawEndCard() {
  if (state.phase !== 'end-card' && state.phase !== 'match-card') return;
  // Compact card offset to the left of the sheet so the house, both teams'
  // stones and the brush trail stay visible beside it.
  const cx = 404;
  panel(ctx, 142, 212, 524, 306, 'rgba(8,20,36,0.9)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText(state.phase === 'match-card' ? '🏆 MATCH RESULT' : `END ${state.end} SCORED`, cx, 252);
  // End-by-end scoreboard
  ctx.font = 'bold 16px system-ui, sans-serif';
  const cols = Math.max(ENDS_IN_MATCH, state.endScores.length);
  const colX = (i) => 318 + i * Math.min(68, 300 / cols);
  ctx.fillStyle = '#bcd6ea'; ctx.fillText('END', 226, 300);
  for (let i = 0; i < cols; i++) ctx.fillText(String(i + 1), colX(i), 300);
  ctx.fillText('TOTAL', colX(cols) + 4, 300);
  for (const [team, y] of [['you', 338], ['cpu', 376]]) {
    ctx.fillStyle = TEAMS[team].light; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(TEAMS[team].short + (state.hammer === team ? ' 🔨' : ''), 226, y);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < cols; i++) {
      const rec = state.endScores[i];
      ctx.fillText(rec ? String(rec.scorer === team ? rec.points : 0) : '·', colX(i), y);
    }
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.fillText(String(state.score[team]), colX(cols) + 4, y);
  }
  ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  if (state.phase === 'match-card') {
    const winner = state.score.you === state.score.cpu ? null : state.score.you > state.score.cpu ? 'you' : 'cpu';
    ctx.fillText(winner === 'you' ? '🎉 LANTERN CLUB WINS THE BONSPIEL!'
      : winner === 'cpu' ? 'Frostbite takes it — rematch?'
      : 'A dead-even bonspiel. Honours shared!', cx, 434);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#bcd6ea';
    ctx.fillText('SPACE or click for a rematch', cx, 474);
  } else {
    ctx.fillText(state.message, cx, 434);
    ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#bcd6ea';
    ctx.fillText(state.extraEnd ? 'Extra end on tie — winner takes the bonspiel · SPACE'
      : `${TEAMS[state.hammer].short} has the hammer 🔨 next · tied after 4 = extra end`, cx, 474);
  }
}

function drawHelpPause() {
  if (!state.help && !state.paused) return;
  ctx.fillStyle = 'rgba(4,12,22,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 340, 150, 600, 420, 'rgba(8,20,36,0.96)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(state.paused && !state.help ? '⏸ PAUSED' : '🥌 HOW TO PLAY', 640, 196);
  ctx.fillStyle = '#eaf4fb'; ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'MOUSE / TOUCH: aim · click or tap to throw',
    'Hold SPACE or touch while sliding: SWEEP (less friction)',
    '1 DRAW · 2 GUARD · 3 TAKEOUT · Q/E curl · ↑↓ power',
    'T: 1P vs CPU ⇄ 2P HOTSEAT (share mouse, keys or touch)',
    'G: AI difficulty ROOKIE / CLUB / PRO',
    '4 ends, 6 stones a side. Hammer = last stone, flips',
    'to the team that did not score. Blank end: hammer stays.',
    'TIED after end 4? An EXTRA END decides the match!',
    'H help · P pause · R restart · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 248 + i * 34));
  ctx.fillStyle = '#bcd6ea'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Click / tap or press H / P to return to the ice', 640, 540);
}

function draw() {
  drawArena(ctx, state.t);
  drawSheet(ctx);
  for (const s of state.stones) drawTrail(ctx, s, state.phase === 'slide' && s === state.currentStone);
  drawAimGuide();
  const shot = scoreEnd(state.stones);
  for (const s of state.stones) {
    const isShot = shot.scorer === s.team
      && Math.hypot(s.x - SHEET.houseX, s.y) === Math.min(...state.stones.filter((t) => !t.out).map((t) => Math.hypot(t.x - SHEET.houseX, t.y)));
    drawStone(ctx, s, isShot && state.phase !== 'slide');
  }
  drawPeople();
  drawScoreTower(ctx, state, stonesLeft);
  drawTopBar();
  drawBottomPanel();
  drawMessage();
  drawEndCard();
  drawHelpPause();
}

// --- staged screenshot scenes (real game state, seeded) ---------------------
function seedStone(team, x, y, trail = false, swept = false) {
  const s = makeStone(team, x, y);
  if (trail) {
    for (let i = 0; i <= 14; i++) {
      s.trail.push({ x: x - (14 - i) * 0.85, y: y + Math.sin(i * 0.5) * 0.14, swept: swept && i > 4 });
    }
  }
  state.stones.push(s);
  return s;
}

function stageScene(name) {
  state.end = 3;
  state.score = { you: 4, cpu: 3 };
  state.endScores = [
    { end: 1, scorer: 'you', points: 2 }, { end: 2, scorer: 'cpu', points: 3 },
  ];
  state.hammer = 'you';
  if (name === 'aim') {
    state.thrown = { you: 2, cpu: 3 };
    seedStone('cpu', SHEET.houseX - 0.5, 0.55);
    seedStone('you', SHEET.houseX + 0.75, -0.7);
    seedStone('cpu', SHEET.houseX - 3.5, -0.35); // their guard
    seedStone('you', SHEET.houseX - 1.5, 1.05);
    state.turn = 'you'; state.phase = 'aim';
    applyShotPreset('draw');
    state.message = 'End 3, you hold the hammer 🔨 — draw for two!';
    state.subMessage = 'Their guard sits at the front. Curl around it: E for out-turn.';
  } else if (name === 'sweep') {
    state.thrown = { you: 3, cpu: 3 };
    seedStone('cpu', SHEET.houseX - 0.4, -0.6);
    seedStone('you', SHEET.houseX + 0.9, 0.8);
    seedStone('cpu', SHEET.houseX - 3.4, 0.3);
    const moving = seedStone('you', 24.5, 0.42, true, true);
    moving.vx = 2.6; moving.vy = -0.05; moving.spin = 0.85; moving.moving = true;
    state.currentStone = moving;
    state.turn = 'you'; state.phase = 'slide'; state.sweeping = true;
    state.message = 'SWEEP! Brush trail down, friction dropping…';
    state.subMessage = 'Sweeping stretches the stone past their guard to the button.';
  } else if (name === 'house') {
    state.thrown = { you: 5, cpu: 6 };
    seedStone('you', SHEET.houseX - 0.18, 0.22, true, true);
    seedStone('you', SHEET.houseX + 0.62, -0.55);
    seedStone('cpu', SHEET.houseX - 0.95, -0.8);
    seedStone('cpu', SHEET.houseX + 1.25, 0.65);
    seedStone('you', SHEET.houseX - 3.3, 0.5);
    seedStone('cpu', SHEET.houseX - 2.1, 1.3);
    state.turn = 'you'; state.phase = 'aim';
    applyShotPreset('takeout');
    state.message = 'Last stone, hammer in hand — you lie two!';
    state.subMessage = 'Takeout weight is set. Guard the house or go for three?';
  } else if (name === 'score') {
    state.thrown = { you: 6, cpu: 6 };
    seedStone('you', SHEET.houseX - 0.2, 0.25, true, true);
    seedStone('you', SHEET.houseX + 0.7, -0.6);
    seedStone('cpu', SHEET.houseX - 1.05, -0.75);
    seedStone('cpu', SHEET.houseX + 1.3, 0.7);
    state.endScores.push({ end: 3, scorer: 'you', points: 2 });
    state.score = { you: 6, cpu: 3 };
    state.hammer = 'cpu';
    state.phase = 'end-card'; state.timer = 999;
    state.message = 'YOU scores 2 in end 3!';
    state.subMessage = 'Hammer passes to Frostbite for the final end.';
  }
}

// --- phone tap bar (DOM, 48 CSS px targets on narrow screens) --------------
const touchbar = document.getElementById('touchbar');
function syncTouchbar() {
  if (!touchbar) return;
  touchbar.querySelectorAll('[data-shot]').forEach((b) =>
    b.classList.toggle('on', b.dataset.shot === state.shotType));
  const modeBtn = document.getElementById('tb-mode');
  const aiBtn = document.getElementById('tb-ai');
  const modeText = state.mode === 'hotseat' ? '2P HOTSEAT' : '1P vs CPU';
  const aiText = `AI: ${DIFFICULTIES[state.difficulty].name}`;
  if (modeBtn.textContent !== modeText) modeBtn.textContent = modeText;
  if (aiBtn.textContent !== aiText) aiBtn.textContent = aiText;
}
if (touchbar) {
  touchbar.querySelectorAll('[data-shot]').forEach((b) =>
    b.addEventListener('click', () => { applyShotPreset(b.dataset.shot); syncTouchbar(); }));
  document.getElementById('tb-mode').addEventListener('click', () => { toggleMode(); syncTouchbar(); });
  document.getElementById('tb-ai').addEventListener('click', () => {
    state.difficulty = DIFFICULTY_ORDER[(DIFFICULTY_ORDER.indexOf(state.difficulty) + 1) % 3];
    syncTouchbar();
  });
  document.getElementById('tb-help').addEventListener('click', () => { state.help = !state.help; });
  const throwBtn = document.getElementById('tb-throw');
  throwBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state.help || state.paused) { state.help = false; state.paused = false; }
    else if (state.phase === 'aim' && humanTurn()) throwPlayerStone();
    else if (state.phase === 'end-card') advanceEnd();
    else if (state.phase === 'match-card') resetMatch();
    mouseDown = true; // holding the button sweeps the sliding stone
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) {
    throwBtn.addEventListener(ev, () => { mouseDown = false; });
  }
}

// --- boot -------------------------------------------------------------------
if (shotScene) stageScene(shotScene);
else resetMatch();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotScene || shotScene === 'sweep') {
    // The sweep screenshot keeps its stone gliding in place: physics runs,
    // then the stone is held at the staged mark so the trail stays framed.
    const hold = shotScene === 'sweep' && state.currentStone
      ? { x: state.currentStone.x, y: state.currentStone.y } : null;
    update(dt);
    if (hold && state.phase === 'slide') {
      state.currentStone.x = hold.x; state.currentStone.y = hold.y;
      state.currentStone.vx = 2.6; state.currentStone.moving = true;
      state.sweeping = true;
    }
  } else {
    state.t += dt; // idle bobbing only; staged state stays put
  }
  draw();
  syncTouchbar();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtest handle (no effect on play).
window.buttonBroom = { state, update, throwPlayerStone, applyShotPreset, resetMatch, toggleMode };
