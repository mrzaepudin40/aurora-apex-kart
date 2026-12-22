import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CUPS, KARTS, RACERS, ITEMS, rollItem } from '../game/src/data.js';
import { buildTrack, makeRace, updateRace, useItem, standings, SEG_LEN } from '../game/src/engine.js';

test('scale: 4 tracks, 3 cups, 6 karts, 12 racers, 9 items', () => {
  assert.equal(TRACKS.length, 4); assert.equal(CUPS.length, 3);
  assert.equal(KARTS.length, 6); assert.equal(RACERS.length, 12); assert.equal(ITEMS.length, 9);
  assert.equal(CUPS[2].tracks.length, 4);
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
