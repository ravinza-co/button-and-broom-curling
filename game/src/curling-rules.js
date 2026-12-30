// Button & Broom — curling rules, ice physics and end scoring.
// Pure logic with no DOM access, so the Node test suite imports this exact
// module and proves the scoring the browser game uses.
//
// The sheet is measured in metres like a real one, shortened for pace:
// hack at x=0, the far house centre (the button) at x=34, sheet width 4.75.
// A stone is 0.29 m across; the house rings are 1.83 / 1.22 / 0.61 / 0.15 m
// in radius (12 / 8 / 4 foot and the button), as on a real sheet.

export const SHEET = {
  length: 38, // hack to back boards, metres
  width: 4.75,
  hackX: 0,
  houseX: 34, // button centre
  hogNearX: 6.4, // near hog line
  hogFarX: 27.6, // far hog line: a stone must fully cross it to stay
  backLineX: 35.83,
  stoneRadius: 0.145,
  rings: [1.83, 1.22, 0.61, 0.15],
};

export const TEAMS = {
  you: { id: 'you', name: 'Lantern Club (You)', short: 'YOU', color: '#0e7c86', dark: '#083f45', light: '#7fe3ea' },
  cpu: { id: 'cpu', name: 'Frostbite CC (CPU)', short: 'CPU', color: '#e4572e', dark: '#7c2d12', light: '#ffb59d' },
};

export const STONES_PER_END = 6;
export const ENDS_IN_MATCH = 4;

// AI difficulty tiers: errorScale multiplies every human-sized error in
// planAiShot; takeoutChance is how often the AI attacks a shot stone.
export const DIFFICULTIES = {
  rookie: { id: 'rookie', name: 'ROOKIE', errorScale: 1.9, takeoutChance: 0.42 },
  club: { id: 'club', name: 'CLUB', errorScale: 1.0, takeoutChance: 0.72 },
  pro: { id: 'pro', name: 'PRO', errorScale: 0.42, takeoutChance: 0.92 },
};
export const DIFFICULTY_ORDER = ['rookie', 'club', 'pro'];

// Match outcome after an end: tied at the scheduled end means one extra
// end decides it (real bonspiel rule); extra ends repeat while still tied.
export function matchOutcome(score, end, endsInMatch = ENDS_IN_MATCH) {
  if (end < endsInMatch) return { finished: false, extraEnd: false, winner: null };
  if (score.you === score.cpu) return { finished: false, extraEnd: true, winner: null };
  return { finished: true, extraEnd: end > endsInMatch, winner: score.you > score.cpu ? 'you' : 'cpu' };
}

// Ice friction: deceleration in m/s^2. Sweeping warms the pebble and cuts
// friction, which is the whole point of the brooms.
export const ICE = {
  friction: 0.42,
  sweptFriction: 0.24,
  curlAccel: 0.055, // sideways bend at full rotation, m/s^2
  stopSpeed: 0.045,
  restitution: 0.92, // stone-on-stone bounce
};

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return { id: nextStoneId++, team, x, y, vx: 0, vy: 0, spin: 0, moving: false, out: false, trail: [] };
}

// Launch speed for a draw that should stop near targetX, from the hack.
// v^2 = 2 * a * d, with a small allowance for the curl path lengthening.
export function drawSpeed(targetX, swept = false) {
  const a = swept ? ICE.sweptFriction : ICE.friction;
  return Math.sqrt(2 * a * Math.max(1, targetX - SHEET.hackX)) * 1.01;
}

// One physics step for every stone on the sheet. dt in seconds.
// sweepTeam: stones of this team get swept friction while they move and
// their sweepers are working (the brush trail the screenshots show).
export function stepStones(stones, dt, sweepTeam = null) {
  const live = stones.filter((s) => !s.out);
  for (const s of live) {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= ICE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
      continue;
    }
    s.moving = true;
    const swept = sweepTeam === s.team;
    const a = swept ? ICE.sweptFriction : ICE.friction;
    // Curl: rotation bends the path sideways, stronger as the stone slows.
    const bend = ICE.curlAccel * s.spin * Math.min(1.6, 2.2 / (speed + 0.6));
    const px = -s.vy / speed, py = s.vx / speed; // left-hand perpendicular
    s.vx += px * bend * dt;
    s.vy += py * bend * dt;
    // Friction opposes travel.
    const ns = Math.max(0, speed - a * dt);
    const k = speed > 0 ? ns / speed : 0;
    s.vx *= k; s.vy *= k;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y) > 0.35) {
      s.trail.push({ x: s.x, y: s.y, swept });
      if (s.trail.length > 90) s.trail.shift();
    }
    // Side boards and back boards take the stone out of play.
    if (Math.abs(s.y) > SHEET.width / 2 - SHEET.stoneRadius * 0.4 || s.x > SHEET.length || s.x < -1) {
      s.out = true; s.vx = 0; s.vy = 0; s.moving = false;
    }
  }
  // Stone-on-stone collisions: equal masses, elastic with restitution.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = SHEET.stoneRadius * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = (-(1 + ICE.restitution) * along) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true;
      a.clacked = b.clacked = true;
    }
  }
  return live.some((s) => s.moving);
}

// After a shot settles: stones that never crossed the far hog line and are
// not touching the house are removed (the hog-line rule), unless the stone
// was moved there by a takeout — we keep it simple and apply it to the
// just-thrown stone only, which is how club curling teaches it.
export function applyHogRule(stones, thrownId) {
  const s = stones.find((t) => t.id === thrownId);
  if (!s || s.out) return null;
  const distToButton = Math.hypot(s.x - SHEET.houseX, s.y);
  const touchesHouse = distToButton <= SHEET.rings[0] + SHEET.stoneRadius;
  if (s.x + SHEET.stoneRadius < SHEET.hogFarX && !touchesHouse) {
    s.out = true;
    return 'hogged';
  }
  if (s.x - SHEET.stoneRadius > SHEET.backLineX && !touchesHouse) {
    s.out = true;
    return 'through';
  }
  return null;
}

// Score an end: the team with the stone closest to the button scores one
// point for each of its stones closer than the opponent's best stone.
// Only stones touching the house count. Blank end: nobody scores.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out)
    .map((s) => ({ team: s.team, d: Math.hypot(s.x - SHEET.houseX, s.y) }))
    .filter((s) => s.d <= SHEET.rings[0] + SHEET.stoneRadius)
    .sort((a, b) => a.d - b.d);
  if (inHouse.length === 0) return { scorer: null, points: 0, counting: [] };
  const scorer = inHouse[0].team;
  const oppBest = inHouse.find((s) => s.team !== scorer);
  const limit = oppBest ? oppBest.d : Infinity;
  const counting = inHouse.filter((s) => s.team === scorer && s.d < limit);
  return { scorer, points: counting.length, counting };
}

// The hammer (last stone of the end) passes to the team that did not score;
// on a blank end it stays where it was.
export function nextHammer(hammer, result) {
  if (!result.scorer) return hammer;
  return result.scorer === 'you' ? 'cpu' : 'you';
}

// AI shot choice: read the house and pick draw / guard / takeout with a
// human-sized error, so ends stay winnable but never free.
export function planAiShot(stones, rng = Math.random, difficulty = 'club') {
  const tier = DIFFICULTIES[difficulty] ?? DIFFICULTIES.club;
  const live = stones.filter((s) => !s.out);
  const yours = live.filter((s) => s.team === 'you')
    .map((s) => ({ s, d: Math.hypot(s.x - SHEET.houseX, s.y) }))
    .sort((a, b) => a.d - b.d);
  const err = () => (rng() - 0.5) * 2 * tier.errorScale;
  if (yours.length && yours[0].d < 1.1 && rng() < tier.takeoutChance) {
    // Takeout: hit the shot stone with weight to spare.
    const t = yours[0].s;
    return { type: 'takeout', targetX: t.x, targetY: t.y, speed: drawSpeed(t.x + 7), spin: err() * 0.25, aimError: err() * 0.16 };
  }
  if (yours.length && yours[0].d < 1.83 && rng() < 0.4) {
    // Guard the front of the house.
    return { type: 'guard', targetX: SHEET.houseX - 3.4, targetY: err() * 0.5, speed: drawSpeed(SHEET.houseX - 3.4), spin: err() * 0.5, aimError: err() * 0.2 };
  }
  // Draw to the button, biased to the open side.
  const side = yours.length && yours[0].s.y > 0 ? -1 : 1;
  return {
    type: 'draw', targetX: SHEET.houseX + err() * 0.7, targetY: side * (0.25 + rng() * 0.55),
    speed: drawSpeed(SHEET.houseX + err() * 1.1), spin: side * (0.55 + rng() * 0.4), aimError: err() * 0.22,
  };
}

// Tap-target layout for the bottom control panel, in canvas pixels.
// Every control's hit area is at least 48px tall and 48px wide (the
// phone tap-bar rule), even where the painted pill is slimmer; the main
// loop draws and hit-tests from these exact rectangles, and the test
// suite proves the minimums. On narrow screens a DOM tap bar with real
// 48 CSS px buttons takes over (see game/index.html).
export const TAP_LAYOUT = {
  shotCards: ['draw', 'guard', 'takeout'].map((type, i) => ({
    type, x: 36 + i * 176, y: 632, w: 162, h: 64,
  })),
  modePills: [
    { mode: 'cpu', x: 1078, y: 622, w: 80, h: 48 },
    { mode: 'hotseat', x: 1162, y: 622, w: 82, h: 48 },
  ],
  difficultyPills: DIFFICULTY_ORDER.map((difficulty, i) => ({
    difficulty, x: 1078 + i * 56, y: 670, w: 52, h: 48,
  })),
};
export function hitRect(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

// Turn flow, pure so hotseat order is testable: the team without the
// hammer throws first; throws then alternate, and a side that runs out
// of stones lets the other throw the rest of the end.
export function firstThrower(hammer) { return hammer === 'you' ? 'cpu' : 'you'; }
export function nextThrower(thrown, current, perEnd = STONES_PER_END) {
  const other = current === 'you' ? 'cpu' : 'you';
  if (thrown[other] < perEnd) return other;
  if (thrown[current] < perEnd) return current;
  return null;
}

// Headless full-match simulation with the exact physics, AI, hog rule,
// scoring, hammer flips and extra-end rule the browser game uses.
// rng is injectable so tests are deterministic. Both sides plan with
// planAiShot (which reads the opponent as 'you', hence the team flip).
export function simulateMatch(rng = Math.random, difficulty = 'club') {
  const score = { you: 0, cpu: 0 };
  const endScores = [];
  let hammer = 'cpu';
  let end = 0;
  let outcome = { finished: false, extraEnd: false, winner: null };
  while (!outcome.finished && end < ENDS_IN_MATCH + 8) {
    end++;
    const stones = [];
    const thrown = { you: 0, cpu: 0 };
    let turn = firstThrower(hammer);
    while (turn) {
      const view = stones.map((s) => ({ ...s, team: s.team === turn ? 'cpu' : 'you' }));
      const shot = planAiShot(view, rng, difficulty);
      const stone = makeStone(turn, SHEET.hackX, 0);
      const v = launchVelocity(shot);
      stone.vx = v.vx; stone.vy = v.vy; stone.spin = shot.spin; stone.moving = true;
      stones.push(stone);
      thrown[turn]++;
      let moving = true, guard = 0;
      while (moving && guard++ < 20000) moving = stepStones(stones, 1 / 240);
      applyHogRule(stones, stone.id);
      turn = nextThrower(thrown, turn);
    }
    const result = scoreEnd(stones);
    if (result.scorer) score[result.scorer] += result.points;
    endScores.push({ end, ...result });
    hammer = nextHammer(hammer, result);
    outcome = matchOutcome(score, end);
  }
  return { score, endScores, ends: end, winner: outcome.winner, extraEnd: end > ENDS_IN_MATCH };
}

// Convert a planned shot (target + speed + spin) into a launch velocity
// from the hack, aiming up-sheet with the curl allowance baked in.
export function launchVelocity(shot) {
  const dx = shot.targetX - SHEET.hackX;
  const dy = (shot.targetY ?? 0) + (shot.aimError ?? 0) - (shot.spin ?? 0) * 0.55;
  const len = Math.hypot(dx, dy);
  return { vx: (shot.speed * dx) / len, vy: (shot.speed * dy) / len };
}
