// Rules proof: the same module the browser imports, tested in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHEET, makeStone, stepStones, applyHogRule, scoreEnd, nextHammer,
  drawSpeed, planAiShot, launchVelocity, DIFFICULTIES, matchOutcome,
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
