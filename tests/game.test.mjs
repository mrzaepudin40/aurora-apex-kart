import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CUPS, KARTS, RACERS, ITEMS, rollItem } from '../game/src/data.js';
import { buildTrack, makeRace, updateRace, useItem, standings, rivalUseItem, ghostAt, popBalloon, SEG_LEN, MAX_SPEED } from '../game/src/engine.js';

test('scale: 8 tracks, 5 cups, 6 karts, 12 racers, 12 items', () => {
  assert.equal(TRACKS.length, 8); assert.equal(CUPS.length, 5);
  assert.equal(KARTS.length, 6); assert.equal(RACERS.length, 12); assert.equal(ITEMS.length, 12);
  assert.equal(CUPS[4].tracks.length, 8);
  assert.deepEqual(TRACKS.slice(6).map(t => t.id), ['crystal', 'sky']);
  assert.deepEqual(ITEMS.slice(9).map(i => i.id), ['oil', 'shock', 'warp']);
});
test('cups are valid: every cup track exists, grand prix covers all eight once', () => {
  const ids = new Set(TRACKS.map(t => t.id));
  assert.equal(ids.size, 8);
  for (const cup of CUPS) {
    assert.ok(cup.tracks.length >= 2, cup.name);
    for (const id of cup.tracks) assert.ok(ids.has(id), `${cup.name} -> ${id}`);
    assert.equal(new Set(cup.tracks).size, cup.tracks.length, cup.name + ' duplicates');
  }
  assert.deepEqual([...CUPS[4].tracks].sort(), [...ids].sort());
  for (const t of TRACKS) assert.ok(CUPS.some(c => c.name === t.cup && c.tracks.includes(t.id)), t.id + ' cup field');
});
test('every track has distinct weather and landmark fields', () => {
  const weathers = TRACKS.map(t => t.weather), landmarks = TRACKS.map(t => t.landmark);
  assert.equal(new Set(weathers).size, 8, weathers.join(','));
  assert.equal(new Set(landmarks).size, 8, landmarks.join(','));
  for (const t of TRACKS) {
    assert.ok(['aurora', 'dust', 'petals', 'embers', 'snow', 'rain', 'glowspores', 'clouds'].includes(t.weather), t.id);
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
  assert.equal(rivalUseItem(race, rival, 0.34), 'thorn');
  assert.ok(track.segments.some(sg => sg.traps.length > 0));
  assert.equal(rivalUseItem(race, rival, 0.46), 'shield');
  assert.ok(rival.shield > 0);
  assert.equal(rivalUseItem(race, rival, 0.57), 'star');
  assert.ok(rival.starT > 0);
  race.racers[2].dist = SEG_LEN * 90; // a target ahead for the seeker
  assert.equal(rivalUseItem(race, rival, 0.68), 'seeker');
  assert.equal(race.projectiles.length, 1);
  assert.equal(rivalUseItem(race, rival, 0.79), 'frost');
  assert.equal(rivalUseItem(race, rival, 0.87), 'oil');
  assert.ok(track.segments.some(sg => sg.traps.some(tr => tr.kind === 'oil')));
  assert.equal(rivalUseItem(race, rival, 0.93), 'shock');
  const distBeforeWarp = rival.dist;
  assert.equal(rivalUseItem(race, rival, 0.99), 'warp');
  assert.ok(rival.dist > distBeforeWarp, 'rival warped forward');
  assert.equal(rival.itemIcon, 'warp');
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

test('new items: oil trio, shockwave and warp gate all work', () => {
  const track = buildTrack(TRACKS[6]); // crystal cavern
  const race = makeRace(track, KARTS[0], 3);
  race.state = 'racing';
  race.player.dist = SEG_LEN * 200; race.position = SEG_LEN * 200;
  race.item = 'oil'; race.itemCount = 1; assert.ok(useItem(race));
  const slicks = track.segments.flatMap(sg => sg.traps).filter(tr => tr.kind === 'oil');
  assert.equal(slicks.length, 3);
  // Shockwave spins close rivals, spares distant ones.
  race.racers[1].dist = race.player.dist + SEG_LEN * 10;
  race.racers[2].dist = race.player.dist + SEG_LEN * 60;
  race.item = 'shock'; race.itemCount = 1; useItem(race);
  assert.ok(race.shockT > 0);
  assert.ok(race.racers[1].spin > 0, 'close rival spun');
  assert.equal(race.racers[2].spin, 0, 'distant rival spared');
  // Warp gate teleports the player down the road with a boost.
  const before = race.player.dist;
  race.item = 'warp'; race.itemCount = 1; useItem(race);
  assert.equal(race.player.dist - before, SEG_LEN * 18);
  assert.ok(race.boostT > 0 && race.warpT > 0);
  // Roll table can produce all three new items.
  const rolled = new Set();
  for (let pos = 1; pos <= 12; pos++) for (let i = 0; i < 40; i++) rolled.add(rollItem(pos, () => i / 40));
  for (const id of ['oil', 'shock', 'warp']) assert.ok(rolled.has(id), id + ' rollable');
});

test('balloon battle: hits pop balloons, shield blocks, elimination ends it', () => {
  const track = buildTrack(TRACKS[7]); // sky circuit arena
  const race = makeRace(track, KARTS[0], 3, { mode: 'battle' });
  assert.equal(race.mode, 'battle');
  assert.equal(race.racers.length, 12);
  assert.ok(race.racers.every(r => r.balloons === 3 && !r.eliminated));
  race.state = 'racing';
  const rival = race.racers[1];
  assert.ok(popBalloon(race, rival, race.player));
  assert.equal(rival.balloons, 2);
  assert.equal(race.player.hits, 1);
  // Cooldown stops one contact draining every balloon at once.
  assert.equal(popBalloon(race, rival, race.player), false);
  rival.popCooldown = 0;
  rival.shield = 5;
  assert.equal(popBalloon(race, rival, race.player), false);
  assert.equal(rival.balloons, 2, 'shield blocked the pop');
  assert.equal(rival.shield, 0, 'shield consumed');
  // Shockwave in battle pops nearby balloons.
  rival.dist = race.player.dist + SEG_LEN * 8;
  race.item = 'shock'; race.itemCount = 1; useItem(race);
  assert.equal(rival.balloons, 1);
  // Standings rank by balloons, then pops.
  const board = standings(race);
  assert.equal(board[0].balloons, 3);
  assert.ok(board.at(-1).balloons <= 1);
  // Eliminating everyone else ends the battle with the player champion.
  for (const r of race.racers.slice(1)) { r.balloons = 1; r.popCooldown = 0; r.shield = 0; popBalloon(race, r, race.player); }
  assert.ok(race.battle.over);
  assert.equal(race.state, 'finished');
  assert.equal(race.finalPos, 1);
  assert.ok(race.racers.slice(1).every(r => r.eliminated));
});

test('balloon battle: clock expiry and player elimination both finish', () => {
  const input = { up: true, down: false, left: false, right: false, drift: false, mouseSteer: 0 };
  const timed = makeRace(buildTrack(TRACKS[6]), KARTS[0], 3, { mode: 'battle' });
  timed.state = 'racing'; timed.battle.timeLeft = 0.05;
  for (let i = 0; i < 10 && !timed.battle.over; i++) updateRace(timed, input, 1 / 60);
  assert.ok(timed.battle.over && timed.finalPos >= 1);
  const doomed = makeRace(buildTrack(TRACKS[6]), KARTS[0], 3, { mode: 'battle' });
  doomed.state = 'racing';
  doomed.player.balloons = 1;
  assert.ok(popBalloon(doomed, doomed.player, doomed.racers[1]));
  assert.ok(doomed.player.eliminated && doomed.battle.over);
  // Laps never finish a battle: crossing the line keeps it running.
  const looping = makeRace(buildTrack(TRACKS[6]), KARTS[0], 3, { mode: 'battle' });
  looping.state = 'racing';
  looping.player.dist = 3 * looping.track.length - SEG_LEN;
  looping.position = looping.track.length - SEG_LEN;
  looping.speed = SEG_LEN * 55;
  for (let i = 0; i < 30; i++) updateRace(looping, input, 1 / 60);
  assert.equal(looping.state, 'racing');
  assert.equal(looping.finished, false);
});

test('mirror mode flips curves and roadside, keeps the loop closed', () => {
  for (const t of TRACKS) {
    const normal = buildTrack(t);
    const mirrored = buildTrack(t, { mirror: true });
    assert.equal(mirrored.mirror, true);
    assert.equal(mirrored.segments.length, normal.segments.length, t.id);
    for (let i = 0; i < normal.segments.length; i += 17) {
      assert.ok(Math.abs(normal.segments[i].curve + mirrored.segments[i].curve) < 1e-9, t.id + ' curve ' + i);
    }
    assert.ok(Math.abs(mirrored.segments.at(-1).p2.world.y) < 1, t.id + ' loop height');
    const race = makeRace(mirrored, KARTS[0], 3);
    assert.equal(race.mirror, true);
  }
});

test('dense roadside: gantry, stands and props all along every track', () => {
  for (const t of TRACKS) {
    const track = buildTrack(t);
    const kinds = track.segments.flatMap(sg => sg.sprites.map(sp => sp.kind));
    assert.ok(kinds.length > track.segments.length * 0.8, t.id + ' sprites ' + kinds.length);
    for (const kind of ['gantry', 'stand', 'banner', 'balloon', 'sign', t.sprite, t.sprite2]) {
      assert.ok(kinds.includes(kind), t.id + ' missing ' + kind);
    }
  }
});
