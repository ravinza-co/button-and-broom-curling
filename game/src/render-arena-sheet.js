// Button & Broom — arena, sheet, house, stones and people, all drawn in
// code (no image assets). The sheet is seen from above with the house on
// the right; the vertical axis is stretched so stones, sweepers and the
// brush trail stay large and readable in screenshots.

import { SHEET, TEAMS } from './curling-rules.js';

export const VIEW = { w: 1280, h: 720, left: 64, right: 1216, centreY: 386 };
const SX = (VIEW.right - VIEW.left) / SHEET.length; // px per metre, length
const SY = 64; // px per metre, width (stretched for readability)

export function toPx(x, y) {
  return { x: VIEW.left + x * SX, y: VIEW.centreY + y * SY };
}
export function stonePx() { return 16; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawArena(ctx, t, crowdSeed = 7) {
  // Arena bowl: dark stands top and bottom, crowd dots, banners, lights.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#0a1626'); g.addColorStop(0.5, '#12283f'); g.addColorStop(1, '#0a1626');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  let seed = crowdSeed * 9973;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const crowdCols = ['#e8b4b8', '#a8dadc', '#f1fa8c', '#ffb59d', '#cdb4db', '#90e0a8', '#f4f1de'];
  for (const band of [[86, 150], [596, 664]]) {
    for (let i = 0; i < 520; i++) {
      const x = rnd() * VIEW.w, y = band[0] + rnd() * (band[1] - band[0]);
      ctx.fillStyle = crowdCols[(rnd() * crowdCols.length) | 0];
      ctx.globalAlpha = 0.5 + rnd() * 0.5;
      ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
      ctx.fillRect(x - 3, y + 3, 6, 5);
    }
  }
  ctx.globalAlpha = 1;
  // Banners
  const banners = [
    ['BUTTON & BROOM', '#0e7c86'], ['LANTERN CURLING CLUB', '#e4572e'],
    ['EST. 2026 · SHEET 1', '#274156'], ['SWEEP HARD!', '#b8860b'],
  ];
  banners.forEach(([text, col], i) => {
    const x = 70 + i * 305;
    ctx.fillStyle = col; rr(ctx, x, 96, 272, 34, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 136, 114);
  });
  // Floodlight glows
  for (const x of [220, 640, 1060]) {
    const rg = ctx.createRadialGradient(x, 60, 4, x, 60, 190);
    rg.addColorStop(0, 'rgba(255,244,200,0.5)'); rg.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = rg; ctx.fillRect(x - 200, 0, 400, 260);
    ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(x, 58, 9, 0, 7); ctx.fill();
  }
  void t;
}

export function drawSheet(ctx) {
  const top = VIEW.centreY - (SHEET.width / 2) * SY - 26;
  const bot = VIEW.centreY + (SHEET.width / 2) * SY + 26;
  // Ice slab with boards
  ctx.fillStyle = '#5b7a99'; rr(ctx, VIEW.left - 26, top - 12, VIEW.right - VIEW.left + 52, bot - top + 24, 18); ctx.fill();
  const ice = ctx.createLinearGradient(0, top, 0, bot);
  ice.addColorStop(0, '#eaf6fb'); ice.addColorStop(0.5, '#ffffff'); ice.addColorStop(1, '#dceef7');
  ctx.fillStyle = ice; rr(ctx, VIEW.left - 14, top, VIEW.right - VIEW.left + 28, bot - top, 12); ctx.fill();
  // Pebble speckle + skate scratches
  let seed = 424243;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  ctx.fillStyle = 'rgba(140,180,210,0.35)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(VIEW.left + rnd() * (VIEW.right - VIEW.left), top + 6 + rnd() * (bot - top - 12), 2, 2);
  }
  ctx.strokeStyle = 'rgba(160,195,220,0.5)'; ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const x = VIEW.left + rnd() * (VIEW.right - VIEW.left), y = top + rnd() * (bot - top);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30 + rnd() * 70, y + (rnd() - 0.5) * 8); ctx.stroke();
  }
  const line = (x, col, w = 3, label = null) => {
    const p = toPx(x, 0);
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(p.x, top + 4); ctx.lineTo(p.x, bot - 4); ctx.stroke();
    if (label) {
      ctx.fillStyle = col; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(label, p.x, top - 20);
    }
  };
  // Centre line
  ctx.strokeStyle = 'rgba(90,140,180,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(VIEW.left, VIEW.centreY); ctx.lineTo(VIEW.right, VIEW.centreY); ctx.stroke();
  line(SHEET.hogNearX, '#d33', 5, 'HOG LINE');
  line(SHEET.hogFarX, '#d33', 5, 'HOG LINE');
  line(SHEET.houseX, 'rgba(40,90,140,0.8)', 3);
  line(SHEET.backLineX, '#274156', 4, 'BACK LINE');
  // Hack (starting footholds) at the left
  const hack = toPx(0, 0);
  ctx.fillStyle = '#274156';
  rr(ctx, hack.x - 16, hack.y - 34, 14, 26, 4); ctx.fill();
  rr(ctx, hack.x - 16, hack.y + 8, 14, 26, 4); ctx.fill();
  ctx.fillStyle = '#274156'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HACK', hack.x - 9, top - 20);
  drawHouse(ctx);
}

export function drawHouse(ctx) {
  const c = toPx(SHEET.houseX, 0);
  const ringCols = ['#2e6fb7', '#ffffff', '#d33a2c', '#ffffff'];
  SHEET.rings.forEach((r, i) => {
    ctx.fillStyle = ringCols[i];
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r * SX * 2.05, r * SY, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,60,90,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  });
  // The button
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.ellipse(c.x, c.y, 9, 14, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a6d00'; ctx.stroke();
  ctx.fillStyle = '#274156'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE · BUTTON', c.x, c.y - SHEET.rings[0] * SY - 34);
}

export function drawTrail(ctx, stone, label = true) {
  if (stone.trail.length < 2) return;
  for (let i = 1; i < stone.trail.length; i++) {
    const a = toPx(stone.trail[i - 1].x, stone.trail[i - 1].y);
    const b = toPx(stone.trail[i].x, stone.trail[i].y);
    const swept = stone.trail[i].swept;
    ctx.strokeStyle = swept ? 'rgba(255,170,40,0.85)' : 'rgba(120,170,205,0.45)';
    ctx.lineWidth = swept ? 13 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  const last = stone.trail[stone.trail.length - 1];
  if (last.swept && label) {
    const p = toPx(last.x, last.y);
    ctx.fillStyle = '#8a5a00'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('BRUSH TRAIL', p.x, p.y - 30);
  }
}

export function drawStone(ctx, stone, highlight = false) {
  if (stone.out) return;
  const p = toPx(stone.x, stone.y);
  const r = stonePx();
  const team = TEAMS[stone.team];
  ctx.fillStyle = 'rgba(40,70,100,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 6, r, r * 0.55, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 3, p.x, p.y, r + 2);
  g.addColorStop(0, '#f4f7f9'); g.addColorStop(0.7, '#b9c6cf'); g.addColorStop(1, '#7e939f');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#546e7c'; ctx.lineWidth = 2; ctx.stroke();
  // Running band + coloured handle
  ctx.strokeStyle = 'rgba(84,110,124,0.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, r - 4, 0, 7); ctx.stroke();
  ctx.fillStyle = team.color;
  rr(ctx, p.x - 9, p.y - 5, 18, 10, 5); ctx.fill();
  ctx.fillStyle = team.light;
  rr(ctx, p.x - 9, p.y - 5, 18, 4, 2); ctx.fill();
  if (highlight) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 7, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// A big readable club curler: head, jacket in team colours, trousers,
// slider shoe, and a broom whose pose follows the job (skip / sweep / throw).
export function drawPerson(ctx, x, y, teamId, pose, label, t = 0, flip = 1) {
  const team = TEAMS[teamId];
  const bob = pose === 'sweep' ? Math.sin(t * 14) * 3 : Math.sin(t * 2 + x) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(flip, 1);
  // shadow
  ctx.fillStyle = 'rgba(40,70,100,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 52, 26, 8, 0, 0, 7); ctx.fill();
  // legs
  ctx.strokeStyle = '#22303e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  const stride = pose === 'sweep' ? 16 : pose === 'throw' ? 20 : 10;
  ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(-stride, 50); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(stride, 50); ctx.stroke();
  // shoes (one slider, one gripper)
  ctx.fillStyle = '#111'; rr(ctx, -stride - 10, 48, 20, 8, 3); ctx.fill();
  ctx.fillStyle = '#c0c8ce'; rr(ctx, stride - 10, 48, 20, 8, 3); ctx.fill();
  // jacket
  ctx.fillStyle = team.color;
  rr(ctx, -17, -26, 34, 44, 12); ctx.fill();
  ctx.fillStyle = team.dark; rr(ctx, -17, 8, 34, 10, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-2, -26, 4, 44);
  // head + bobble hat
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(0, -40, 14, 0, 7); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, -46, 14, Math.PI, 0); ctx.fill();
  ctx.fillRect(-14, -48, 28, 6);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(0, -62, 6, 0, 7); ctx.fill();
  // eyes
  ctx.fillStyle = '#22303e';
  ctx.beginPath(); ctx.arc(-5, -40, 2, 0, 7); ctx.arc(5, -40, 2, 0, 7); ctx.fill();
  // arms + broom by pose
  ctx.strokeStyle = team.dark; ctx.lineWidth = 9;
  if (pose === 'skip') {
    // One arm up calling the shot, broom planted as the target.
    ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(34, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(-26, 8); ctx.stroke();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-26, 8); ctx.lineTo(-34, 52); ctx.stroke();
    ctx.fillStyle = '#e8c766'; rr(ctx, -46, 48, 26, 12, 4); ctx.fill();
  } else if (pose === 'sweep') {
    const sw = Math.sin(t * 14) * 12;
    ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(30 + sw * 0.4, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(16 + sw * 0.4, 16); ctx.stroke();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(34 + sw * 0.4, -2); ctx.lineTo(52 + sw, 46); ctx.stroke();
    ctx.fillStyle = '#e8c766'; rr(ctx, 36 + sw, 42, 34, 13, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,170,40,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(30 + sw, 58); ctx.lineTo(76 + sw, 58); ctx.stroke();
  } else { // throw: low delivery slide
    ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(38, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(-30, 2); ctx.stroke();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(-44, 44); ctx.stroke();
    ctx.fillStyle = '#e8c766'; rr(ctx, -56, 40, 26, 12, 4); ctx.fill();
  }
  ctx.restore();
  if (label) {
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(10,22,38,0.82)';
    rr(ctx, x - w / 2, y - 96 + bob, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 83 + bob);
  }
}

export function panel(ctx, x, y, w, h, fill = 'rgba(10,22,38,0.86)') {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,230,0.45)'; ctx.lineWidth = 2; ctx.stroke();
}

export function meter(ctx, x, y, w, frac, col, label, valueText) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, x, y, w, 16, 8); ctx.fill();
  ctx.fillStyle = col; rr(ctx, x, y, Math.max(10, w * Math.min(1, Math.max(0, frac))), 16, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 11);
  ctx.textAlign = 'right'; ctx.fillText(valueText, x + w, y - 11);
}
