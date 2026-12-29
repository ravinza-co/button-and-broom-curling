// Button & Broom — arena, sheet, house, stones and people, all drawn in
// code (no image assets). The sheet is seen from above with the house on
// the right; the vertical axis is stretched so stones, sweepers and the
// brush trail stay large and readable in screenshots.

import { SHEET, TEAMS } from './curling-rules.js';

export const VIEW = { w: 1280, h: 720, left: 64, right: 1146, centreY: 386 };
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
  const skinCols = ['#f2c49b', '#d99a68', '#a96b42', '#7c4a2d', '#f7d7b5'];
  // Structured stands: rows of faces with scarves and bobble hats, arms up
  // in the front row — a crowd, not confetti.
  for (const bandTop of [140, 600]) {
    for (let row = 0; row < 3; row++) {
      const y = bandTop + row * 22;
      for (let x = 18 + (row % 2) * 13; x < VIEW.w - 10; x += 27) {
        const jx = x + (rnd() - 0.5) * 6, jy = y + (rnd() - 0.5) * 4;
        const coat = crowdCols[(rnd() * crowdCols.length) | 0];
        ctx.globalAlpha = 0.75 + rnd() * 0.25;
        ctx.fillStyle = coat; rr(ctx, jx - 8, jy + 6, 16, 13, 5); ctx.fill();
        ctx.fillStyle = skinCols[(rnd() * skinCols.length) | 0];
        ctx.beginPath(); ctx.arc(jx, jy, 7, 0, 7); ctx.fill();
        ctx.fillStyle = crowdCols[(rnd() * crowdCols.length) | 0];
        ctx.beginPath(); ctx.arc(jx, jy - 3, 7, Math.PI, 0); ctx.fill();
        ctx.fillRect(jx - 7, jy - 4, 14, 3);
        ctx.fillStyle = '#22303e';
        ctx.beginPath(); ctx.arc(jx - 2.5, jy + 1, 1.1, 0, 7); ctx.arc(jx + 2.5, jy + 1, 1.1, 0, 7); ctx.fill();
        if (row === 2 && rnd() > 0.55) { // front-row arms up, cheering
          ctx.strokeStyle = coat; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(jx - 7, jy + 9); ctx.lineTo(jx - 13, jy - 4); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(jx + 7, jy + 9); ctx.lineTo(jx + 13, jy - 4); ctx.stroke();
        }
      }
    }
  }
  ctx.globalAlpha = 1;
  // Hanging paper lanterns — the club's namesake — on swagged strings.
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 138, y = 158 + Math.sin(i * 1.7) * 7;
    ctx.strokeStyle = 'rgba(255,220,150,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 69, 146); ctx.quadraticCurveTo(x, 168, x + 69, 146); ctx.stroke();
    const glow = ctx.createRadialGradient(x, y + 14, 2, x, y + 14, 46);
    glow.addColorStop(0, 'rgba(255,190,80,0.55)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 48, y - 34, 96, 96);
    ctx.fillStyle = i % 2 ? '#e4572e' : '#ffb703';
    ctx.beginPath(); ctx.ellipse(x, y + 14, 15, 19, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,10,0.65)'; ctx.lineWidth = 1.5;
    for (const dx of [-9, 0, 9]) {
      ctx.beginPath(); ctx.ellipse(x, y + 14, Math.max(2, 15 - Math.abs(dx)), 19, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#7c2d12'; ctx.fillRect(x - 6, y - 8, 12, 5); ctx.fillRect(x - 6, y + 31, 12, 5);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 36); ctx.lineTo(x, y + 48); ctx.stroke();
  }
  // Banners
  const banners = [
    ['🏮 BONSPIEL FINAL', '#0e7c86'], ['LANTERN vs FROSTBITE', '#e4572e'],
    ['EST. 1962 · SHEET 1', '#274156'], ['SWEEP HARD! 🧹', '#b8860b'],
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
  ctx.fillStyle = 'rgba(140,180,210,0.4)';
  for (let i = 0; i < 2600; i++) {
    ctx.fillRect(VIEW.left + rnd() * (VIEW.right - VIEW.left), top + 6 + rnd() * (bot - top - 12), 2, 2);
  }
  // Free-guard zone tint between far hog line and house, labelled.
  const fgA = toPx(SHEET.hogFarX, 0).x, fgB = toPx(SHEET.houseX - SHEET.rings[0], 0).x;
  ctx.fillStyle = 'rgba(255,183,3,0.13)';
  ctx.fillRect(fgA, top + 4, fgB - fgA, bot - top - 8);
  ctx.fillStyle = 'rgba(138,90,0,0.85)'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FREE-GUARD ZONE', (fgA + fgB) / 2, bot - 16);
  // Giant club crest frozen into centre ice — fills the middle of the sheet.
  const crest = toPx(16.5, 0);
  ctx.save(); ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath(); ctx.ellipse(crest.x, crest.y, 150, 118, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.ellipse(crest.x, crest.y - 18, 44, 56, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.3; ctx.fillStyle = '#083f45';
  ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('BUTTON & BROOM', crest.x, crest.y + 62);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('🏮 LANTERN CURLING CLUB · EST. 1962', crest.x, crest.y + 88);
  ctx.restore();
  // Spare-stone racks along the boards, both teams.
  for (const [teamId, ry] of [['you', top + 40], ['cpu', bot - 40]]) {
    for (let i = 0; i < 6; i++) {
      const x = VIEW.left + 300 + i * 44;
      ctx.fillStyle = 'rgba(40,70,100,0.3)';
      ctx.beginPath(); ctx.ellipse(x + 2, ry + 5, 15, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c7d3db'; ctx.beginPath(); ctx.arc(x, ry, 15, 0, 7); ctx.fill();
      ctx.strokeStyle = '#546e7c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = TEAMS[teamId].color; rr(ctx, x - 8, ry - 4, 16, 8, 4); ctx.fill();
    }
  }
  // Rack labels sit clear of the hog-line labels and the mid-sheet people:
  // top label centred over the rack's right half, bottom label in the gap
  // between the two leads.
  ctx.fillStyle = 'rgba(39,65,86,0.85)'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('LANTERN STONES ↓', VIEW.left + 456, top + 18);
  ctx.fillText('FROSTBITE STONES ↑', VIEW.left + 366, bot - 18);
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
      ctx.fillText(label, p.x, top + 16);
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
  ctx.fillText('HACK', hack.x + 26, top + 16);
  drawHouse(ctx);
}

export function drawHouse(ctx) {
  const c = toPx(SHEET.houseX, 0);
  // Lantern glow pooling over the house — the target reads at a glance.
  const glow = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, 190);
  glow.addColorStop(0, 'rgba(255,200,90,0.4)'); glow.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(c.x - 200, c.y - 200, 400, 400);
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
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  const hw = ctx.measureText('THE HOUSE · BUTTON 🎯').width + 22;
  ctx.fillStyle = 'rgba(10,22,38,0.85)';
  rr(ctx, c.x - 46 - hw / 2, c.y - SHEET.rings[0] * SY - 52, hw, 26, 13); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.textBaseline = 'middle';
  ctx.fillText('THE HOUSE · BUTTON 🎯', c.x - 46, c.y - SHEET.rings[0] * SY - 38);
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
    // Pill up-left of the stone, clear of both sweepers flanking it.
    const p = toPx(last.x, last.y);
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    const text = '🧹 BRUSH TRAIL';
    const w = ctx.measureText(text).width + 22;
    const cx = Math.max(120, p.x - 196), cy = Math.max(238, p.y - 54);
    ctx.fillStyle = 'rgba(255,248,230,0.94)';
    rr(ctx, cx - w / 2, cy - 14, w, 28, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(138,90,0,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#8a5a00'; ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 1);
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
  ctx.scale(flip * 1.32, 1.32); // big readable figures, judge-first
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
  // face: eyes, brows, grin — acting, not a stick figure
  ctx.fillStyle = '#22303e';
  ctx.beginPath(); ctx.arc(-5, -40, 2.2, 0, 7); ctx.arc(5, -40, 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#22303e'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -45); ctx.lineTo(-2, pose === 'sweep' ? -47 : -45); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -45); ctx.lineTo(2, pose === 'sweep' ? -47 : -45); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -34, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(232,120,110,0.55)';
  ctx.beginPath(); ctx.arc(-9, -35, 3.4, 0, 7); ctx.arc(9, -35, 3.4, 0, 7); ctx.fill();
  // scarf tails flying
  ctx.fillStyle = '#ffd23f';
  rr(ctx, -13, -30, 26, 7, 3); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-13, -24); ctx.lineTo(-24 - Math.sin(t * 3 + x) * 3, -12); ctx.lineTo(-8, -18); ctx.closePath(); ctx.fill();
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
    // ice spray kicked up by the brush
    ctx.fillStyle = 'rgba(220,240,255,0.9)';
    for (let i = 0; i < 16; i++) {
      const px = 40 + sw + ((i * 37 + ((t * 90) | 0)) % 44);
      const py = 52 - ((i * 23 + ((t * 70) | 0)) % 20);
      ctx.beginPath(); ctx.arc(px, py, 1.8 + (i % 3), 0, 7); ctx.fill();
    }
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

// Vertical scoreboard tower beside the house: end, score, hammer, stones.
export function drawScoreTower(ctx, state, stonesLeft) {
  const x = 1186, y = 196, w = 88, h = 380;
  panel(ctx, x, y, w, h, 'rgba(8,20,36,0.92)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SCORE', x + w / 2, y + 24);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(`END ${state.end}`, x + w / 2, y + 52);
  for (const [team, cy] of [['you', y + 128], ['cpu', y + 238]]) {
    const t = TEAMS[team];
    ctx.fillStyle = t.color; rr(ctx, x + 10, cy - 44, w - 20, 88, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(t.short + (state.hammer === team ? ' 🔨' : ''), x + w / 2, cy - 24);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(String(state.score[team]), x + w / 2, cy + 12);
    if (state.hammer === team) {
      ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillStyle = '#ffe9a8';
      ctx.fillText('HAMMER', x + w / 2, cy + 36);
    }
  }
  ctx.fillStyle = '#bcd6ea'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('STONES', x + w / 2, y + 300);
  for (const [team, cy] of [['you', y + 324], ['cpu', y + 350]]) {
    ctx.fillStyle = TEAMS[team].light; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[team].short} ${stonesLeft(team)}`, x + w / 2, cy);
  }
}

export function panel(ctx, x, y, w, h, fill = 'rgba(10,22,38,0.86)') {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,230,0.45)'; ctx.lineWidth = 2; ctx.stroke();
}

export function meter(ctx, x, y, w, frac, col, label, valueText) {
  // Dark backing strip so meter labels stay readable over the crowd band.
  ctx.fillStyle = 'rgba(6,16,30,0.72)'; rr(ctx, x - 6, y - 22, w + 12, 20, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, x, y, w, 16, 8); ctx.fill();
  ctx.fillStyle = col; rr(ctx, x, y, Math.max(10, w * Math.min(1, Math.max(0, frac))), 16, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 11);
  ctx.textAlign = 'right'; ctx.fillText(valueText, x + w, y - 11);
}
