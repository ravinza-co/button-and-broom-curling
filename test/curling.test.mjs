// Rules proof: the same module the browser imports, tested in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHEET, makeStone, stepStones, applyHogRule, scoreEnd, nextHammer,
  drawSpeed, planAiShot, launchVelocity, DIFFICULTIES, matchOutcome,
  TAP_LAYOUT, hitRect, firstThrower, nextThrower, simulateMatch, STONES_PER_END, ENDS_IN_MATCH,
} from '../game/src/curling-rules.js';

function settle(stones, sweepTeam = null) {
  let moving = true, guard = 0;
  while (moving && guard++ < 20000) moving = stepStones(stones, 1 / 240, sweepTeam);
  assert.ok(guard < 20000, 'stones settle');
}

test('a draw-weight stone stops in the house', () => {
  const s = makeStone('you', 0, 0);
  s.vx = drawSpeed(SHEET.houseX); s.spin = 0;
  settle([s]);
  assert.ok(Math.abs(s.x - SHEET.houseX) < 1.6, `stopped at ${s.x}`);
  assert.equal(s.out, false);
});

test('sweeping stretches the same throw further', () => {
  const plain = makeStone('you', 0, 0);
  plain.vx = drawSpeed(SHEET.houseX - 3);
  settle([plain]);
  const swept = makeStone('you', 0, 0);
  swept.vx = drawSpeed(SHEET.houseX - 3);
  settle([swept], 'you');
  assert.ok(swept.x > plain.x + 2, `swept ${swept.x} vs plain ${plain.x}`);
});

test('curl bends the stone sideways', () => {
  const s = makeStone('you', 0, 0);
  s.vx = drawSpeed(SHEET.houseX); s.spin = 0.85;
  settle([s]);
  assert.ok(Math.abs(s.y) > 0.25, `bent to y=${s.y}`);
});

test('a takeout knocks the target stone away', () => {
  const target = makeStone('cpu', SHEET.houseX, 0);
  const thrown = makeStone('you', 0, 0);
  const v = launchVelocity({ targetX: SHEET.houseX, targetY: 0, speed: drawSpeed(SHEET.houseX + 7), spin: 0, aimError: 0 });
  thrown.vx = v.vx; thrown.vy = v.vy;
  settle([target, thrown]);
  assert.ok(target.x > SHEET.houseX + 1.5 || target.out, `target at ${target.x}`);
});

test('hog rule removes a stone that stops short', () => {
  const s = makeStone('you', SHEET.hogFarX - 2, 0);
  assert.equal(applyHogRule([s], s.id), 'hogged');
  assert.equal(s.out, true);
  const guard = makeStone('you', SHEET.houseX - 3.4, 0.3);
  assert.equal(applyHogRule([guard], guard.id), null);
});

test('scoring counts only stones closer than the opponent best', () => {
  const stones = [
    makeStone('you', SHEET.houseX - 0.2, 0.2),
    makeStone('you', SHEET.houseX + 0.7, -0.5),
    makeStone('cpu', SHEET.houseX - 1.05, -0.7),
    makeStone('you', SHEET.houseX + 1.6, 0.4), // in house but behind cpu best
    makeStone('cpu', SHEET.houseX - 3.4, 0), // guard, not in house
  ];
  const r = scoreEnd(stones);
  assert.equal(r.scorer, 'you');
  assert.equal(r.points, 2);
});

test('blank end scores nobody and hammer stays; scored end flips hammer', () => {
  const blank = scoreEnd([makeStone('you', SHEET.houseX - 4, 0)]);
  assert.equal(blank.scorer, null);
  assert.equal(nextHammer('cpu', blank), 'cpu');
  assert.equal(nextHammer('cpu', { scorer: 'cpu', points: 1 }), 'you');
  assert.equal(nextHammer('you', { scorer: 'you', points: 2 }), 'cpu');
});

test('AI plans a legal shot against a set house', () => {
  const stones = [makeStone('you', SHEET.houseX - 0.3, 0.2)];
  for (let i = 0; i < 40; i++) {
    const shot = planAiShot(stones);
    assert.ok(['draw', 'guard', 'takeout'].includes(shot.type));
    assert.ok(shot.speed > 3 && shot.speed < 9.5, `speed ${shot.speed}`);
  }
});

test('a full simulated end finishes with a scorer or a blank', () => {
  const stones = [];
  for (let i = 0; i < 12; i++) {
    const team = i % 2 === 0 ? 'you' : 'cpu';
    const shot = planAiShot(stones.map((s) => ({ ...s, team: s.team === team ? 'cpu' : 'you' })));
    const s = makeStone(team, 0, 0);
    const v = launchVelocity(shot);
    s.vx = v.vx; s.vy = v.vy; s.spin = shot.spin;
    stones.push(s);
    settle(stones);
    applyHogRule(stones, s.id);
  }
  const r = scoreEnd(stones);
  assert.ok(r.points >= 0 && r.points <= 6);
});

test('tied after the last end forces an extra end, then decides', () => {
  assert.deepEqual(matchOutcome({ you: 5, cpu: 5 }, 4),
    { finished: false, extraEnd: true, winner: null });
  assert.deepEqual(matchOutcome({ you: 6, cpu: 5 }, 5),
    { finished: true, extraEnd: true, winner: 'you' });
  assert.deepEqual(matchOutcome({ you: 5, cpu: 5 }, 5),
    { finished: false, extraEnd: true, winner: null });
  assert.equal(matchOutcome({ you: 9, cpu: 0 }, 3).finished, false);
  assert.equal(matchOutcome({ you: 3, cpu: 7 }, 4).winner, 'cpu');
});

test('difficulty tiers scale AI error: pro aims tighter than rookie', () => {
  assert.ok(DIFFICULTIES.pro.errorScale < DIFFICULTIES.club.errorScale);
  assert.ok(DIFFICULTIES.club.errorScale < DIFFICULTIES.rookie.errorScale);
  const stones = [makeStone('you', SHEET.houseX - 0.3, 0.2)];
  const spread = (tier) => {
    let seed = 12345;
    const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let total = 0;
    for (let i = 0; i < 300; i++) total += Math.abs(planAiShot(stones, rng, tier).aimError);
    return total / 300;
  };
  assert.ok(spread('pro') < spread('club'), 'pro tighter than club');
  assert.ok(spread('club') < spread('rookie'), 'club tighter than rookie');
});

// --- v5: phone tap targets, hotseat flow, full-match simulation ---------

test('every tap target is at least 48px in both dimensions', () => {
  const rects = [...TAP_LAYOUT.shotCards, ...TAP_LAYOUT.modePills, ...TAP_LAYOUT.difficultyPills];
  assert.equal(rects.length, 8);
  for (const r of rects) {
    assert.ok(r.w >= 48 && r.h >= 48, `${JSON.stringify(r)} too small to tap`);
    assert.ok(hitRect(r, r.x + r.w / 2, r.y + r.h / 2));
    assert.ok(!hitRect(r, r.x - 1, r.y - 1));
  }
  // No two hit areas overlap, so a tap can never fire the wrong control.
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert.ok(!overlap, `hit areas overlap: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
    }
  }
});

test('hotseat turn flow: non-hammer first, alternate, last stones stay', () => {
  assert.equal(firstThrower('cpu'), 'you');
  assert.equal(firstThrower('you'), 'cpu');
  const thrown = { you: 0, cpu: 0 };
  let turn = firstThrower('cpu');
  const order = [];
  while (turn) { order.push(turn); thrown[turn]++; turn = nextThrower(thrown, turn); }
  assert.deepEqual(order, Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? 'you' : 'cpu')));
  assert.deepEqual(thrown, { you: STONES_PER_END, cpu: STONES_PER_END });
  // Hammer end where one side is already out: the other throws the rest.
  assert.equal(nextThrower({ you: 6, cpu: 4 }, 'cpu'), 'cpu');
  assert.equal(nextThrower({ you: 6, cpu: 6 }, 'cpu'), null);
});

test('a full simulated match finishes with a winner in 4+ ends', () => {
  let seed = 987654321;
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const m = simulateMatch(rng, 'club');
  assert.ok(m.winner === 'you' || m.winner === 'cpu', `winner ${m.winner}`);
  assert.ok(m.ends >= ENDS_IN_MATCH, `ends ${m.ends}`);
  assert.notEqual(m.score.you, m.score.cpu);
  assert.equal(m.endScores.length, m.ends);
  const summed = { you: 0, cpu: 0 };
  for (const e of m.endScores) if (e.scorer) summed[e.scorer] += e.points;
  assert.deepEqual(summed, m.score);
});

test('simulated matches are deterministic for a fixed seed and tier', () => {
  const run = () => {
    let seed = 424242;
    const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    return simulateMatch(rng, 'pro');
  };
  assert.deepEqual(run(), run());
});

test('hog rule: guard in the free-guard zone stays, through stone goes', () => {
  const guard = makeStone('you', SHEET.hogFarX + 0.6, 0.4); // past far hog, short of house
  assert.equal(applyHogRule([guard], guard.id), null);
  assert.equal(guard.out, false);
  const through = makeStone('you', SHEET.backLineX + 1.2, 1.9); // out the back, wide
  assert.equal(applyHogRule([through], through.id), 'through');
  assert.equal(through.out, true);
  const touching = makeStone('cpu', SHEET.houseX + SHEET.rings[0] + 0.1, 0); // clips house
  assert.equal(applyHogRule([touching], touching.id), null);
});

test('scoring: blank house, single counter, and a steal of three', () => {
  assert.deepEqual(scoreEnd([]), { scorer: null, points: 0, counting: [] });
  const one = scoreEnd([makeStone('cpu', SHEET.houseX, 0), makeStone('you', SHEET.houseX - 3.4, 0)]);
  assert.equal(one.scorer, 'cpu'); assert.equal(one.points, 1);
  const steal = scoreEnd([
    makeStone('you', SHEET.houseX - 0.1, 0.1),
    makeStone('you', SHEET.houseX + 0.4, -0.3),
    makeStone('you', SHEET.houseX - 0.6, 0.5),
    makeStone('cpu', SHEET.houseX + 1.4, 0.9),
  ]);
  assert.equal(steal.scorer, 'you'); assert.equal(steal.points, 3);
});

test('takeout plan attacks a shot stone; rookie errors dwarf pro errors', () => {
  const stones = [makeStone('you', SHEET.houseX - 0.2, 0.1)];
  let takeouts = 0;
  let seed = 13579;
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 200; i++) if (planAiShot(stones, rng, 'pro').type === 'takeout') takeouts++;
  assert.ok(takeouts > 120, `pro took the takeout ${takeouts}/200`);
  assert.ok(DIFFICULTIES.rookie.errorScale > DIFFICULTIES.pro.errorScale * 3);
});

test('extra ends repeat while tied and stop at the first decision', () => {
  assert.equal(matchOutcome({ you: 4, cpu: 4 }, 6).finished, false);
  assert.equal(matchOutcome({ you: 4, cpu: 5 }, 6).winner, 'cpu');
  assert.equal(matchOutcome({ you: 8, cpu: 2 }, 4).extraEnd, false);
});
