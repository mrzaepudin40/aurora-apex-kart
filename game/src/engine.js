// Race engine: pseudo-3D segment track, kart physics, drift, AI rivals, 12 items, laps, positions,
// a solo time-trial mode that records your best lap and replays it as a ghost kart, a balloon
// battle mode (3 balloons each, item hits pop them, last kart floating wins) and mirror mode
// (every circuit flipped left-right: curves and roadside swap sides).
import { RACERS, rollItem } from './data.js';

export const SEG_LEN = 200, ROAD_W = 2100, RUMBLE = 3, CAM_H = 1150, CAM_DEPTH = 0.84;
export const MAX_SPEED = SEG_LEN * 60, CENTRIFUGAL = 0.31;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, p = 1) => {
  const h1 = w1 * p / 2, h2 = w2 * p / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};
function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

export function buildTrack(trackDef, opts = {}) {
  const mirror = !!opts.mirror, flip = mirror ? -1 : 1;
  const segments = [];
  const addSeg = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], karts: [], boxes: [], traps: [], fog: 0, clip: 0, looped: false,
      color: Math.floor(n / RUMBLE) % 2,
    });
  };
  const lastY = segs => segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y;
  const addRoad = (enter, hold, leave, curve, dy) => {
    const startY = lastY(segments), endY = startY + dy * SEG_LEN, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSeg(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSeg(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSeg(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };
  for (const [len, curve, dy] of trackDef.layout) {
    const third = Math.floor(len / 3);
    addRoad(third, third, len - third * 2, curve * flip, dy);
  }
  // Flatten the finish straight so the line reads clearly, then close the loop height.
  const totalY = lastY(segments);
  segments.forEach((s, i) => { const fix = totalY * i / segments.length; s.p1.world.y -= fix; s.p2.world.y -= totalY * (i + 1) / segments.length; });
  // Roadside sprites + item box rows + start/finish paint.
  let seed = trackDef.id.length * 7919 + 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Dense roadside: main sprite every 3-4 segments on both sides, a secondary prop
  // (rock / torch / lantern / container / balloon post) in between, far silhouettes,
  // plus banners, crowd stands, balloons and arches strung along the lap.
  segments.forEach((s, i) => {
    const add = (kind, offset, scale) => s.sprites.push({ kind, offset: offset * flip, scale });
    if (i % 3 === 0) add(trackDef.sprite, -(1.45 + rnd() * 1.9), 0.75 + rnd() * 0.75);
    if (i % 4 === 2) add(trackDef.sprite, 1.45 + rnd() * 2.0, 0.75 + rnd() * 0.75);
    if (i % 6 === 3) add(trackDef.sprite2 || 'rock', (i % 12 === 3 ? -1 : 1) * (1.35 + rnd() * 0.9), 0.7 + rnd() * 0.6);
    if (i % 11 === 5) add(trackDef.sprite, (i % 22 === 5 ? -1 : 1) * (4.2 + rnd() * 2.2), 1.5 + rnd() * 0.9);
    if (i % 13 === 7) add('sign', (i % 26 === 7 ? -1 : 1) * 1.3, 0.8 + rnd() * 0.3);
    const clearOfGrid = i > 34 && i < segments.length - 34;
    if (clearOfGrid && i % 43 === 20) add('banner', 0, 1);
    if (clearOfGrid && i % 59 === 30) add('stand', (i % 118 === 30 ? -3.6 : 3.6), 1.05);
    if (clearOfGrid && i % 67 === 44) add('balloon', 2.8 + rnd() * 2, 1);
    if (clearOfGrid && i % 83 === 60) add('arch', 0, 1);
  });
  // Start/finish gantry over the line and crowd stands flanking the grid straight.
  segments[4].sprites.push({ kind: 'gantry', offset: 0, scale: 1.5 });
  segments[6].sprites.push({ kind: 'stand', offset: -3.6 * flip, scale: 1.3 });
  segments[12].sprites.push({ kind: 'stand', offset: 3.6 * flip, scale: 1.3 });
  segments[14].sprites.push({ kind: 'balloon', offset: -3.2 * flip, scale: 1.1 });
  segments[segments.length - 12].sprites.push({ kind: 'stand', offset: 3.6 * flip, scale: 1.1 });
  const boxRows = [0.14, 0.38, 0.62, 0.86];
  for (const f of boxRows) {
    const idx = Math.floor(segments.length * f);
    for (const off of [-0.62, 0, 0.62]) segments[idx].boxes.push({ offset: off, taken: 0, spin: rnd() * 6 });
  }
  segments[2].finish = true; segments[3].finish = true;
  return { segments, length: segments.length * SEG_LEN, trackDef, mirror };
}
export const findSegment = (track, z) => track.segments[Math.floor(z / SEG_LEN) % track.segments.length];

export function makeRace(track, kartDef, laps, opts = {}) {
  const mode = opts.mode === 'timetrial' ? 'timetrial' : opts.mode === 'battle' ? 'battle' : 'race';
  const field = mode === 'timetrial' ? RACERS.slice(0, 1) : RACERS;
  const racers = field.map((r, i) => ({
    ...r, isPlayer: i === 0, grid: i,
    z: 0, dist: i === 0 ? -SEG_LEN * 19.5 : -SEG_LEN * (1 + i * 1.5), offset: (i % 2 === 0 ? -0.45 : 0.45),
    speed: 0, lap: 1, finished: false, finishTime: 0, spin: 0, shrink: 0, frozen: 0, shield: 0,
    wobble: Math.random() * 6.28, itemTimer: 6 + Math.random() * 10, progress: 0,
    itemIcon: null, itemPopT: 0, starT: 0, boostFxT: 0,
    balloons: 3, hits: 0, eliminated: false, popCooldown: 0, // balloon battle state (unused in race modes)
  }));
  for (const r of racers) r.z = ((r.dist % track.length) + track.length) % track.length;
  return {
    track, kartDef, laps, racers, player: racers[0], mode,
    playerX: racers[0].offset, speed: 0, position: track.length - SEG_LEN * 19.5, lap: 1,
    time: 0, countdown: 3.999, state: 'countdown', message: '', messageT: 0,
    item: null, itemCount: 0, roulette: 0, shield: 0, star: 0, boostT: 0, magnetT: 0,
    drift: 0, driftDir: 0, driftCharge: 0, offroad: false, shake: 0, particles: [],
    bestLap: null, lapStart: 0, lastLap: null, finished: false, finalPos: 0, traps: [],
    seeker: null, events: [], projectiles: [],
    mirror: !!track.mirror, braking: false, shockT: 0, warpT: 0, confettiT: 0,
    battle: mode === 'battle' ? { timeLeft: 120, over: false } : null,
    // Time-trial ghost: samples of the current lap, best lap kept for replay.
    ghost: { samples: [], sampleT: 0, lapStartDist: racers[0].dist, bestSamples: null, bestTime: null, pos: null, delta: null },
  };
}
export function raceProgress(r, trackLen) { return r.dist ?? ((r.lap - 1) * trackLen + ((r.z % trackLen) + trackLen) % trackLen); }
export function standings(race) {
  if (race.mode === 'battle') {
    // Balloon battle ranking: most balloons left, then most pops scored.
    return [...race.racers].sort((a, b) =>
      (b.balloons - a.balloons) || (b.hits - a.hits) || (a.grid - b.grid));
  }
  return [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return raceProgress(b, race.track.length) - raceProgress(a, race.track.length);
  });
}
function emit(race, type, data = {}) { race.events.push({ type, ...data }); }

// Balloon battle: one hit pops one balloon (shield/star block it). At zero the kart
// is eliminated; the battle ends when one kart still floats or the clock runs out.
export function popBalloon(race, victim, attacker = null) {
  if (race.mode !== 'battle' || victim.eliminated || victim.balloons <= 0 || victim.popCooldown > 0) return false;
  const shielded = victim.isPlayer ? race.shield > 0 : victim.shield > 0;
  const starred = victim.isPlayer ? race.star > 0 : victim.starT > 0;
  if (shielded) { if (victim.isPlayer) race.shield = 0; else victim.shield = 0; emit(race, 'shieldBlock'); return false; }
  if (starred) { emit(race, 'trapSmashed'); return false; }
  victim.balloons--; victim.popCooldown = 1.2;
  if (attacker && attacker !== victim) attacker.hits++;
  victim.spin = Math.max(victim.spin, 1.4);
  emit(race, 'balloonPop', { name: victim.name, left: victim.balloons, by: attacker?.name });
  if (victim.isPlayer) { race.speed *= 0.4; race.shake = 0.7; race.message = victim.balloons > 0 ? `🎈 POP! ${victim.balloons} LEFT` : '🎈 OUT OF BALLOONS!'; race.messageT = 1.6; }
  if (victim.balloons <= 0) {
    victim.eliminated = true;
    emit(race, 'eliminated', { name: victim.name });
    if (victim.isPlayer) endBattle(race);
  }
  const alive = race.racers.filter(r => !r.eliminated);
  if (alive.length <= 1 && !race.battle.over) endBattle(race);
  return true;
}
export function endBattle(race) {
  if (!race.battle || race.battle.over) return;
  race.battle.over = true; race.finished = true; race.state = 'finished';
  race.finalPos = standings(race).findIndex(r => r.isPlayer) + 1;
  race.confettiT = 4;
  emit(race, 'finish', { pos: race.finalPos });
}

// Interpolate a recorded best lap at elapsed lap time t -> {d, x} or null.
export function ghostAt(samples, t) {
  if (!samples || samples.length < 2 || t < samples[0].t || t > samples.at(-1).t) return null;
  let lo = 0, hi = samples.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; (samples[mid].t <= t ? lo = mid : hi = mid); }
  const a = samples[lo], b = samples[hi], f = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return { d: a.d + (b.d - a.d) * f, x: a.x + (b.x - a.x) * f };
}
// One rival fires an item: visible icon pop + a real effect on the field.
// roll in [0,1) picks the item so tests can drive every branch.
export function rivalUseItem(race, r, roll = Math.random()) {
  const trackLen = race.track.length, gap = raceProgress(r, trackLen) - raceProgress(race.player, trackLen);
  const pop = id => { r.itemIcon = id; r.itemPopT = 1.7; };
  if (roll < 0.28) { pop('boost'); r.boostFxT = 1.4; r.speed = Math.min(MAX_SPEED * 1.06, r.speed * 1.2 + MAX_SPEED * 0.04); }
  else if (roll < 0.40) { pop('thorn'); findSegment(race.track, r.z).traps.push({ offset: r.offset, life: 25, owner: r }); }
  else if (roll < 0.52) { pop('shield'); r.shield = 10; }
  else if (roll < 0.62) { pop('star'); r.starT = 6; r.boostFxT = 2; r.speed = Math.min(MAX_SPEED * 1.08, r.speed * 1.15); }
  else if (roll < 0.74) {
    pop('seeker');
    const ahead = standings(race).filter(o => o !== r && raceProgress(o, trackLen) > raceProgress(r, trackLen))[0];
    if (ahead) race.projectiles.push({ kind: 'seeker', from: r, target: ahead, t: 0, dist: r.dist + SEG_LEN * 2, offset: r.offset });
    else { r.boostFxT = 1.2; r.speed = Math.min(MAX_SPEED * 1.05, r.speed * 1.14); }
  } else if (roll < 0.84) {
    pop('frost');
    for (const o of race.racers) if (o !== r && !o.isPlayer && raceProgress(o, trackLen) > raceProgress(r, trackLen)) o.frozen = Math.max(o.frozen, 1.8);
    if (gap < 0 && gap > -trackLen * 0.2) emit(race, 'rivalFrost', { name: r.name });
  } else if (roll < 0.90) {
    pop('oil');
    for (let i = 1; i <= 3; i++) findSegment(race.track, r.z - SEG_LEN * i * 2).traps.push({ offset: r.offset + (i - 2) * 0.35, life: 25, kind: 'oil', owner: r });
  } else if (roll < 0.96) {
    pop('shock');
    for (const o of race.racers) {
      if (o === r || Math.abs(raceProgress(o, trackLen) - raceProgress(r, trackLen)) > SEG_LEN * 22) continue;
      if (race.mode === 'battle') popBalloon(race, o, r);
      else if (o.isPlayer) {
        if (race.star > 0) emit(race, 'trapSmashed');
        else if (race.shield > 0) { race.shield = 0; emit(race, 'shieldBlock'); }
        else { race.speed *= 0.45; race.shake = 0.6; race.message = '📯 SHOCKWAVE!'; race.messageT = 1.4; emit(race, 'hit'); }
      } else o.spin = Math.max(o.spin, 1.4);
    }
    emit(race, 'rivalShock', { name: r.name });
  } else {
    pop('warp');
    r.dist += SEG_LEN * 16; r.z = ((r.dist % trackLen) + trackLen) % trackLen; r.boostFxT = 1.2;
  }
  return r.itemIcon;
}

export function useItem(race) {
  if (!race.item || race.roulette > 0 || race.state !== 'racing') return false;
  const id = race.item;
  if (id === 'boost' || id === 'triple') { race.boostT = Math.max(race.boostT, 1.6); emit(race, 'boost'); }
  else if (id === 'shield') { race.shield = 12; emit(race, 'shield'); }
  else if (id === 'star') { race.star = 8; race.boostT = Math.max(race.boostT, 2); emit(race, 'star'); }
  else if (id === 'magnet') { race.magnetT = 5; emit(race, 'magnet'); }
  else if (id === 'thorn') {
    const seg = findSegment(race.track, race.position - SEG_LEN * 2);
    seg.traps.push({ offset: race.playerX, life: 25, owner: race.player }); emit(race, 'trap');
  } else if (id === 'seeker') {
    const ahead = standings(race).filter(r => !r.isPlayer && raceProgress(r, race.track.length) > raceProgress(race.player, race.track.length))[0];
    if (ahead) { race.seeker = { target: ahead, t: 0, z: race.position + SEG_LEN * 3, offset: race.playerX }; emit(race, 'seeker'); }
    else { race.boostT = 1.2; emit(race, 'boost'); }
  } else if (id === 'frost') {
    for (const r of race.racers) if (!r.isPlayer && raceProgress(r, race.track.length) > raceProgress(race.player, race.track.length)) r.frozen = Math.max(r.frozen, 2.2);
    emit(race, 'frost');
  } else if (id === 'bolt') {
    for (const r of race.racers) if (!r.isPlayer) { r.shrink = 6; r.spin = Math.max(r.spin, 0.9); }
    if (race.mode === 'battle') {
      // In battle the bolt also pops the three nearest rivals' balloons.
      const near = race.racers.filter(r => !r.isPlayer && !r.eliminated)
        .sort((a, b) => Math.abs(a.dist - race.player.dist) - Math.abs(b.dist - race.player.dist)).slice(0, 3);
      for (const r of near) popBalloon(race, r, race.player);
    }
    emit(race, 'bolt');
  } else if (id === 'oil') {
    for (let i = 1; i <= 3; i++) {
      const seg = findSegment(race.track, race.position - SEG_LEN * i * 2);
      seg.traps.push({ offset: race.playerX + (i - 2) * 0.35, life: 25, kind: 'oil', owner: race.player });
    }
    emit(race, 'oil');
  } else if (id === 'shock') {
    race.shockT = 0.7;
    for (const r of race.racers) {
      if (r.isPlayer || Math.abs(r.dist - race.player.dist) > SEG_LEN * 24) continue;
      if (race.mode === 'battle') popBalloon(race, r, race.player);
      else if (r.shield > 0) r.shield = 0;
      else r.spin = Math.max(r.spin, 1.6);
    }
    emit(race, 'shock');
  } else if (id === 'warp') {
    race.warpT = 0.8;
    race.player.dist += SEG_LEN * 18;
    race.position = ((race.player.dist % race.track.length) + race.track.length) % race.track.length;
    race.player.z = race.position;
    race.boostT = Math.max(race.boostT, 1.0);
    emit(race, 'warp');
  }
  race.itemCount--;
  if (race.itemCount <= 0) race.item = null;
  return true;
}

export function updateRace(race, input, dt) {
  const { track, player } = race, trackLen = track.length;
  race.events.length = 0;
  if (race.messageT > 0) race.messageT -= dt;
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.state = 'racing'; race.message = 'GO!'; race.messageT = 1.2; emit(race, 'go'); }
    return race;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return race;
  race.time += dt;
  race.braking = !!input.down;
  if (race.shockT > 0) race.shockT -= dt;
  if (race.warpT > 0) race.warpT -= dt;
  if (race.confettiT > 0) race.confettiT -= dt;
  if (player.popCooldown > 0) player.popCooldown -= dt;
  if (race.mode === 'battle' && race.state === 'racing' && !race.battle.over) {
    race.battle.timeLeft -= dt;
    if (race.battle.timeLeft <= 0) { race.battle.timeLeft = 0; endBattle(race); }
  }
  const seg = findSegment(track, race.position);
  const speedPct = race.speed / MAX_SPEED;
  const startPos = race.position;
  // --- player kart physics (stats from the chosen kart) ---
  const k = race.kartDef;
  const topSpeed = MAX_SPEED * (0.9 + k.speed * 0.016) * (race.star > 0 ? 1.12 : 1) * (race.magnetT > 0 ? 1.1 : 1);
  const accel = MAX_SPEED * (0.16 + k.accel * 0.014);
  const dx = dt * (1.7 + k.handling * 0.09) * (0.35 + speedPct);
  const steering = (input.left ? -1 : 0) + (input.right ? 1 : 0) + (input.mouseSteer || 0);
  // Drift: hold drift while steering at speed to charge a mini-turbo.
  const wantDrift = input.drift && steering !== 0 && speedPct > 0.45 && Math.abs(race.playerX) < 1.15;
  if (wantDrift && race.drift === 0) { race.drift = 1; race.driftDir = Math.sign(steering); }
  if (race.drift && (!input.drift || speedPct < 0.3)) {
    if (race.driftCharge > 1.6) { race.boostT = Math.max(race.boostT, 1.5); emit(race, 'driftBoost', { big: true }); }
    else if (race.driftCharge > 0.7) { race.boostT = Math.max(race.boostT, 0.8); emit(race, 'driftBoost'); }
    race.drift = 0; race.driftCharge = 0;
  }
  if (race.drift) {
    race.driftCharge += dt;
    race.playerX += race.driftDir * dx * 0.82;
    if (steering !== 0) race.playerX += steering * dx * 0.35;
  } else {
    race.playerX += steering * dx;
  }
  race.playerX -= dx * speedPct * seg.curve * CENTRIFUGAL * (race.drift ? 0.55 : 1);
  if (input.up) race.speed += accel * dt;
  else if (input.down) race.speed -= MAX_SPEED * 0.55 * dt;
  else race.speed -= MAX_SPEED * 0.08 * dt;
  race.offroad = Math.abs(race.playerX) > 1;
  if (race.offroad && race.speed > MAX_SPEED * 0.32 && race.star <= 0) race.speed -= MAX_SPEED * 0.85 * dt;
  if (race.boostT > 0) { race.boostT -= dt; race.speed += MAX_SPEED * 0.9 * dt; }
  if (race.magnetT > 0) race.magnetT -= dt;
  if (race.shield > 0) race.shield -= dt;
  if (race.star > 0) race.star -= dt;
  race.speed = clamp(race.speed, 0, race.boostT > 0 ? topSpeed * 1.22 : topSpeed);
  race.playerX = clamp(race.playerX, -2.4, 2.4);
  const prevDist = player.dist;
  player.dist += race.speed * dt;
  race.position = ((player.dist % trackLen) + trackLen) % trackLen;
  player.z = race.position; player.offset = race.playerX; player.speed = race.speed;
  // Lap crossing (total distance passes a multiple of the track length).
  if (Math.floor(player.dist / trackLen) > Math.floor(prevDist / trackLen) && player.dist > 0) {
    const lapTime = race.time - race.lapStart;
    if (race.lap >= 1 && lapTime > 5) {
      race.lastLap = lapTime;
      if (!race.bestLap || lapTime < race.bestLap) {
        race.bestLap = lapTime;
        if (race.mode === 'timetrial' && race.ghost.samples.length > 20) {
          race.ghost.bestSamples = race.ghost.samples.slice();
          race.ghost.bestTime = lapTime;
          emit(race, 'ghostSaved', { time: lapTime });
        }
      }
    }
    race.ghost.samples = []; race.ghost.sampleT = 0; race.ghost.lapStartDist = player.dist;
    race.lapStart = race.time; race.lap++; player.lap = race.lap;
    if (race.mode === 'battle') { /* arena loop: laps never end a balloon battle */ }
    else if (race.lap > race.laps && !race.finished) {
      race.finished = true; player.finished = true; player.finishTime = race.time;
      race.finalPos = standings(race).findIndex(r => r.isPlayer) + 1;
      race.state = 'finished'; race.confettiT = 4; emit(race, 'finish', { pos: race.finalPos });
    } else if (race.lap === race.laps) { race.message = 'FINAL LAP!'; race.messageT = 2; emit(race, 'finalLap'); }
    else { race.message = `LAP ${race.lap}`; race.messageT = 1.6; emit(race, 'lap'); }
  }
  // Item boxes.
  const pSeg = findSegment(track, race.position + SEG_LEN);
  for (const box of pSeg.boxes) {
    if (box.taken <= 0 && overlap(race.playerX, 0.55, box.offset, 0.5, 1)) {
      box.taken = 6;
      if (!race.item) {
        const pos = standings(race).findIndex(r => r.isPlayer) + 1;
        race.item = race.mode === 'timetrial' ? (Math.random() < 0.4 ? 'triple' : 'boost') : rollItem(pos);
        race.itemCount = race.item === 'triple' ? 3 : 1; race.roulette = 0.9;
        emit(race, 'pickup', { item: race.item });
      }
    }
  }
  if (race.roulette > 0) race.roulette -= dt;
  for (const s of track.segments) for (const b of s.boxes) if (b.taken > 0) b.taken -= dt;
  // Traps.
  for (const trap of pSeg.traps) {
    if (trap.life > 0 && trap.owner !== player && overlap(race.playerX, 0.5, trap.offset, 0.45, 1)) {
      trap.life = 0;
      if (race.star > 0) emit(race, 'trapSmashed');
      else if (race.shield > 0) { race.shield = 0; emit(race, 'shieldBlock'); }
      else {
        race.speed *= trap.kind === 'oil' ? 0.22 : 0.3; race.shake = 0.6; emit(race, 'hit');
        race.message = trap.kind === 'oil' ? '🛢 OIL SLICK!' : 'THORN TRAP!'; race.messageT = 1.4;
        if (race.mode === 'battle') popBalloon(race, player, trap.owner || null);
      }
    }
  }
  // Seeker orb flight.
  if (race.seeker) {
    const s = race.seeker; s.t += dt; s.z += MAX_SPEED * 1.25 * dt; s.offset = lerp(s.offset, s.target.offset, dt * 3);
    if (s.t > 1.1 || raceProgress(s.target, trackLen) - ((s.z % trackLen) + trackLen) % trackLen < SEG_LEN * 2) {
      if (race.mode === 'battle') popBalloon(race, s.target, player);
      else if (s.target.shield > 0) s.target.shield = 0; else s.target.spin = 1.6;
      emit(race, 'seekerHit', { name: s.target.name }); race.seeker = null;
    }
  }
  // --- time-trial ghost: record this lap, replay the best lap beside you ---
  if (race.mode === 'timetrial' && !race.finished) {
    const g = race.ghost, lapT = race.time - race.lapStart;
    g.sampleT -= dt;
    if (g.sampleT <= 0) {
      g.sampleT = 0.1;
      g.samples.push({ t: lapT, d: player.dist - g.lapStartDist, x: race.playerX });
    }
    const at = ghostAt(g.bestSamples, lapT);
    if (at) {
      const gDist = g.lapStartDist + at.d;
      g.pos = { dist: gDist, z: ((gDist % trackLen) + trackLen) % trackLen, offset: at.x };
      g.delta = (player.dist - gDist) / Math.max(MAX_SPEED * 0.35, race.speed);
    } else { g.pos = null; g.delta = null; }
  }
  // --- rival projectiles (seeker orbs) in flight ---
  for (const pr of race.projectiles) {
    pr.t += dt; pr.dist += MAX_SPEED * 1.3 * dt;
    pr.offset = lerp(pr.offset, pr.target.offset, dt * 3.5);
    const dz = raceProgress(pr.target, trackLen) - pr.dist;
    if (pr.t > 2.4 || dz < SEG_LEN * 1.2) {
      pr.done = true;
      if (race.mode === 'battle') popBalloon(race, pr.target, pr.from);
      else if (pr.target.isPlayer) {
        if (race.star > 0) emit(race, 'trapSmashed');
        else if (race.shield > 0) { race.shield = 0; emit(race, 'shieldBlock'); }
        else { race.speed *= 0.38; race.shake = 0.6; race.message = 'SEEKER HIT!'; race.messageT = 1.4; emit(race, 'hit'); }
      } else if (pr.target.shield > 0) pr.target.shield = 0;
      else { pr.target.spin = 1.6; emit(race, 'seekerHit', { name: pr.target.name }); }
    }
  }
  race.projectiles = race.projectiles.filter(pr => !pr.done);
  // --- AI rivals ---
  const playerProg = raceProgress(player, trackLen);
  for (const r of race.racers) {
    if (r.isPlayer) continue;
    if (r.spin > 0) r.spin -= dt;
    if (r.shrink > 0) r.shrink -= dt;
    if (r.frozen > 0) r.frozen -= dt;
    if (r.itemPopT > 0) r.itemPopT -= dt;
    if (r.starT > 0) r.starT -= dt;
    if (r.boostFxT > 0) r.boostFxT -= dt;
    if (r.popCooldown > 0) r.popCooldown -= dt;
    const rSeg = findSegment(track, ((r.z % trackLen) + trackLen) % trackLen);
    const gap = raceProgress(r, trackLen) - playerProg;
    let target = r.eliminated ? 0 : MAX_SPEED * (0.86 + r.skill * 0.1);
    target *= 1 - Math.min(0.34, Math.abs(rSeg.curve) * 0.045); // brake for corners
    if (gap > trackLen * 0.25) target *= 0.94;                  // rubber-band: leaders ease off
    if (gap < -trackLen * 0.25) target *= 1.05;                 // tail-enders push
    if (r.spin > 0) target *= 0.25;
    if (r.frozen > 0) target *= 0.45;
    if (r.shrink > 0) target *= 0.62;
    if (r.starT > 0) target *= 1.1;
    if (r.boostFxT > 0) target *= 1.07;
    r.speed += clamp(target - r.speed, -MAX_SPEED * dt, MAX_SPEED * 0.22 * dt);
    // Racing line: aim inside the curve, wander a little, avoid the player.
    r.wobble += dt * 0.7;
    let want = clamp(-rSeg.curve * 0.09, -0.72, 0.72) + Math.sin(r.wobble) * 0.18;
    const dz = ((r.z - race.position) % trackLen + trackLen) % trackLen;
    if (dz < SEG_LEN * 4 && Math.abs(r.offset - race.playerX) < 0.5) want += r.offset < race.playerX ? -0.55 : 0.55;
    r.offset += clamp(want - r.offset, -dt * 1.4, dt * 1.4);
    r.offset = clamp(r.offset, -0.92, 0.92);
    r.dist += r.speed * dt;
    r.z = ((r.dist % trackLen) + trackLen) % trackLen;
    const newZ = r.z;
    r.lap = Math.max(1, Math.floor(r.dist / trackLen) + 1);
    if (race.mode !== 'battle' && r.dist >= race.laps * trackLen && !r.finished) { r.finished = true; r.finishTime = race.time; }
    // Rival item use: occasional boosts / traps keep the field lively.
    r.itemTimer -= dt;
    if (r.itemTimer <= 0 && !r.eliminated) {
      r.itemTimer = race.mode === 'battle' ? 4 + Math.random() * 6 : 8 + Math.random() * 12;
      rivalUseItem(race, r);
    }
    // Rivals blunder into traps and oil slicks too (never their own).
    for (const trap of rSeg.traps) {
      if (trap.life > 0 && trap.owner !== r && overlap(r.offset, 0.5, trap.offset, 0.45, 1)) {
        trap.life = 0;
        if (r.starT > 0) { /* smashes through */ }
        else if (r.shield > 0) r.shield = 0;
        else {
          r.spin = Math.max(r.spin, trap.kind === 'oil' ? 1.9 : 1.5);
          if (race.mode === 'battle') popBalloon(race, r, trap.owner || null);
        }
      }
    }
    if (r.shield > 0) r.shield -= dt;
    // Collision with player.
    if (dz < SEG_LEN * 1.1 && overlap(race.playerX, 0.62, r.offset, 0.62, 1) && race.speed > r.speed * 0.7) {
      if (race.star > 0) { r.spin = 1.8; emit(race, 'starHit', { name: r.name }); if (race.mode === 'battle') popBalloon(race, r, player); }
      else if (r.starT > 0) { race.playerX += (race.playerX < r.offset ? -1 : 1) * dt * 3; race.speed *= 0.92; race.shake = Math.max(race.shake, 0.3); }
      else {
        const push = race.playerX < r.offset ? -1 : 1;
        race.playerX += push * dt * 2.2;
        if (k.weight < 7) race.speed = Math.min(race.speed, r.speed * 1.02 + MAX_SPEED * 0.05);
        race.shake = Math.max(race.shake, 0.25);
      }
    }
  }
  if (race.shake > 0) race.shake -= dt;
  return race;
}
export function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
