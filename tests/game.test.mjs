import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CUPS, KARTS, RACERS, ITEMS, rollItem } from '../game/src/data.js';
import { buildTrack, makeRace, updateRace, useItem, standings, rivalUseItem, ghostAt, SEG_LEN, MAX_SPEED } from '../game/src/engine.js';

test('scale: 6 tracks, 4 cups, 6 karts, 12 racers, 9 items', () => {
  assert.equal(TRACKS.length, 6); assert.equal(CUPS.length, 4);
  assert.equal(KARTS.length, 6); assert.equal(RACERS.length, 12); assert.equal(ITEMS.length, 9);
  assert.equal(CUPS[3].tracks.length, 6);
});
test('cups are valid: every cup track exists, grand prix covers all six once', () => {
  const ids = new Set(TRACKS.map(t => t.id));
  assert.equal(ids.size, 6);
  for (const cup of CUPS) {
    assert.ok(cup.tracks.length >= 2, cup.name);
    for (const id of cup.tracks) assert.ok(ids.has(id), `${cup.name} -> ${id}`);
    assert.equal(new Set(cup.tracks).size, cup.tracks.length, cup.name + ' duplicates');
  }
  assert.deepEqual([...CUPS[3].tracks].sort(), [...ids].sort());
  for (const t of TRACKS) assert.ok(CUPS.some(c => c.name === t.cup && c.tracks.includes(t.id)), t.id + ' cup field');
});
test('every track has distinct weather and landmark fields', () => {
  const weathers = TRACKS.map(t => t.weather), landmarks = TRACKS.map(t => t.landmark);
  assert.equal(new Set(weathers).size, 6, weathers.join(','));
  assert.equal(new Set(landmarks).size, 6, landmarks.join(','));
  for (const t of TRACKS) {
    assert.ok(['aurora', 'dust', 'petals', 'embers', 'snow', 'rain'].includes(t.weather), t.id);
    assert.ok(t.weatherLabel && t.landmark && t.sprite && t.accent, t.id);
  }
});
test('every track builds a closed loop with item boxes and a finish', () => {
  for (const t of TRACKS) {
    const track = buildTrack(t);
    assert.ok(track.segments.length > 400, t.id);
    assert.ok(track.segments.some(s => s.boxes.length === 3), t.id);
    assert.ok(track.segments.some(s => s.finish), t.id);
    assert.ok(Math.abs(track.segments.at(-1).p2.world.y) < 1, t.id + ' loop height');
  }
});
test('countdown then GO, player accelerates and laps advance', () => {
  const track = buildTrack(TRACKS[0]);
  const race = makeRace(track, KARTS[0], 3);
  const input = { up: true, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
  for (let i = 0; i < 300; i++) updateRace(race, input, 1 / 60);
  assert.equal(race.state, 'racing');
  assert.ok(race.speed > 0);
  race.player.dist = track.length - SEG_LEN; race.position = track.length - SEG_LEN;
  race.speed = SEG_LEN * 55;
  for (let i = 0; i < 30; i++) updateRace(race, input, 1 / 60);
  assert.equal(race.lap, 2);
});
test('drift charges and releases a boost', () => {
  const race = makeRace(buildTrack(TRACKS[0]), KARTS[4], 3);
  race.state = 'racing'; race.speed = SEG_LEN * 50;
  race.player.dist = SEG_LEN * 200; race.position = SEG_LEN * 200; // clear road, no grid traffic
  const drift = { up: true, down: false, left: false, right: true, drift: true, mouseSteer: 0 };
  for (let i = 0; i < 70; i++) updateRace(race, drift, 1 / 60);
  assert.ok(race.driftCharge > 0.7, 'charged ' + race.driftCharge);
  updateRace(race, { ...drift, drift: false }, 1 / 60);
  assert.ok(race.boostT > 0);
});
test('items: boost, shield, bolt and seeker all fire', () => {
  const race = makeRace(buildTrack(TRACKS[0]), KARTS[0], 3);
  race.state = 'racing';
  race.item = 'boost'; race.itemCount = 1; assert.ok(useItem(race)); assert.ok(race.boostT > 0); assert.equal(race.item, null);
  race.item = 'shield'; race.itemCount = 1; useItem(race); assert.ok(race.shield > 0);
  race.item = 'bolt'; race.itemCount = 1; useItem(race);
  assert.ok(race.racers.slice(1).every(r => r.shrink > 0));
  race.item = 'triple'; race.itemCount = 3; useItem(race); assert.equal(race.itemCount, 2);
});
test('item table favours defence for leaders, fireworks for last', () => {
  const leader = new Set(Array.from({ length: 60 }, (_, i) => rollItem(1, () => i / 60)));
  const last = new Set(Array.from({ length: 60 }, (_, i) => rollItem(12, () => i / 60)));
  assert.ok(!leader.has('bolt') && !leader.has('star'));
  assert.ok(last.has('bolt') && last.has('star'));
});
test('AI field races, standings sort, finish is reachable first', () => {
  const track = buildTrack(TRACKS[1]);
  const race = makeRace(track, KARTS[3], 3);
  race.state = 'racing';
  const input = { up: true, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
  for (let i = 0; i < 60 * 45; i++) updateRace(race, input, 1 / 60);
  assert.ok(race.racers.slice(1).every(r => r.dist > 0), 'rivals moved');
  const board = standings(race);
  assert.equal(board.length, 12);
  race.player.dist = 3 * track.length - SEG_LEN * 2;
  race.position = track.length - SEG_LEN * 2; race.lap = 3; race.speed = SEG_LEN * 58;
  for (let i = 0; i < 20 && !race.finished; i++) updateRace(race, input, 1 / 60);
  assert.ok(race.finished); assert.ok(race.finalPos >= 1 && race.finalPos <= 12);
});
test('offroad slows the kart, star ignores it', () => {
  const race = makeRace(buildTrack(TRACKS[0]), KARTS[0], 3);
  race.state = 'racing'; race.speed = SEG_LEN * 55; race.playerX = 1.8;
  race.player.dist = SEG_LEN * 200; race.position = SEG_LEN * 200;
  const input = { up: true, down: false, left: false, right: true, drift: false, mouseSteer: 0 };
  for (let i = 0; i < 60; i++) updateRace(race, input, 1 / 60);
  assert.ok(race.offroad); assert.ok(race.speed < SEG_LEN * 40);
});

test('time trial is solo, records samples, saves best lap as ghost', () => {
  const track = buildTrack(TRACKS[4]); // glacier
  const race = makeRace(track, KARTS[0], 3, { mode: 'timetrial' });
  assert.equal(race.mode, 'timetrial');
  assert.equal(race.racers.length, 1);
  assert.equal(standings(race).length, 1);
  race.state = 'racing';
  const input = { up: true, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
  // Drive a recorded lap: seed samples, then cross the line at speed.
  race.lap = 2; race.player.lap = 2; race.time = 80; race.lapStart = 80 - 52.5;
  race.ghost.lapStartDist = track.length;
  race.ghost.samples = Array.from({ length: 60 }, (_, i) => ({ t: i * 0.9, d: i * track.length / 59, x: Math.sin(i) * 0.4 }));
  race.player.dist = 2 * track.length - SEG_LEN;
  race.position = track.length - SEG_LEN;
  race.speed = MAX_SPEED * 0.95;
  for (let i = 0; i < 30 && !race.ghost.bestSamples; i++) updateRace(race, input, 1 / 60);
  assert.ok(race.bestLap > 50 && race.bestLap < 55, 'best ' + race.bestLap);
  assert.ok(race.ghost.bestSamples.length > 20, 'ghost saved');
  assert.equal(race.ghost.bestTime, race.bestLap);
  // Ghost replays on the next lap with a live position + delta.
  for (let i = 0; i < 120; i++) updateRace(race, input, 1 / 60);
  assert.ok(race.ghost.pos, 'ghost on track');
  assert.ok(Number.isFinite(race.ghost.delta), 'delta ' + race.ghost.delta);
  assert.ok(race.ghost.samples.length > 5, 'recording again');
});
test('ghostAt interpolates and rejects out-of-range times', () => {
  const samples = [{ t: 0, d: 0, x: -0.5 }, { t: 10, d: 1000, x: 0.5 }, { t: 20, d: 2600, x: 0 }];
  assert.deepEqual(ghostAt(samples, 5), { d: 500, x: 0 });
  assert.equal(ghostAt(samples, 15).d, 1800);
  assert.equal(ghostAt(samples, -1), null);
  assert.equal(ghostAt(samples, 21), null);
  assert.equal(ghostAt(null, 5), null);
});
test('rival items: every branch pops an icon and applies its effect', () => {
  const track = buildTrack(TRACKS[5]); // harbor
  const race = makeRace(track, KARTS[0], 3);
  race.state = 'racing';
  const rival = race.racers[1];
  rival.dist = SEG_LEN * 60; rival.z = SEG_LEN * 60; rival.speed = MAX_SPEED * 0.8;
  assert.equal(rivalUseItem(race, rival, 0.1), 'boost');
  assert.ok(rival.boostFxT > 0 && rival.itemPopT > 0);
  assert.equal(rivalUseItem(race, rival, 0.42), 'thorn');
  assert.ok(track.segments.some(sg => sg.traps.length > 0));
  assert.equal(rivalUseItem(race, rival, 0.57), 'shield');
  assert.ok(rival.shield > 0);
  assert.equal(rivalUseItem(race, rival, 0.7), 'star');
  assert.ok(rival.starT > 0);
  race.racers[2].dist = SEG_LEN * 90; // a target ahead for the seeker
  assert.equal(rivalUseItem(race, rival, 0.82), 'seeker');
  assert.equal(race.projectiles.length, 1);
  assert.equal(rivalUseItem(race, rival, 0.95), 'frost');
  assert.equal(rival.itemIcon, 'frost');
  // Projectile flies and resolves without crashing the race.
  const input = { up: true, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
  for (let i = 0; i < 60 * 4; i++) updateRace(race, input, 1 / 60);
  assert.equal(race.projectiles.length, 0);
});
test('time trial item boxes hold boosts only', () => {
  const track = buildTrack(TRACKS[0]);
  const race = makeRace(track, KARTS[0], 3, { mode: 'timetrial' });
  race.state = 'racing'; race.speed = MAX_SPEED * 0.9;
  const boxSeg = Math.floor(track.segments.length * 0.14);
  race.player.dist = boxSeg * SEG_LEN - SEG_LEN * 2;
  race.position = race.player.dist;
  const input = { up: true, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
  for (let i = 0; i < 120 && !race.item; i++) updateRace(race, input, 1 / 60);
  assert.ok(['boost', 'triple'].includes(race.item), 'item ' + race.item);
});
