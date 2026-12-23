// AURORA APEX KART — game shell: menus, garage, cups, time trial, balloon battle, mirror mode,
// input (keyboard + mouse), race loop.
import { TRACKS, CUPS, KARTS, ITEMS, itemById } from './data.js';
import { buildTrack, makeRace, updateRace, useItem, standings, fmtTime, SEG_LEN, MAX_SPEED } from './engine.js';
import { renderRace, drawSky, drawKart, drawWeather, W, H } from './render.js';
import { KartAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const toastEl = document.getElementById('toast');
const audio = new KartAudio();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const S = {
  screen: 'title', kart: KARTS[0], cup: CUPS[4], cupIndex: 0, cupPoints: {},
  track: null, race: null, paused: false, skyOffset: 0, time: 0, steerVisual: 0,
  mode: 'race', ttTrack: TRACKS[4], battleTrack: TRACKS[6], mirror: false,
  keys: {}, mouseSteer: 0, mouseDown: false, lastCount: 9, resultsShown: false,
};
let toastTimer = null;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg; toastEl.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}
function el(html) { overlay.innerHTML = html; }
function clearOverlay() { overlay.innerHTML = ''; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---------- screens ----------
function showTitle() {
  S.screen = 'title'; S.race = null;
  el(`<div class="panel">
    <h1 class="title">AURORA APEX KART</h1>
    <div class="scale-banner">12 RACERS · 8 TRACKS · 12 ITEMS · 5 CUPS · BATTLE + GHOST</div>
    <p class="tagline">Drift sunset coasts, neon canyons, sakura switchbacks, a volcanic caldera, a snow-squall
    glacier, rain-slick harbour docks, a glowing <b>crystal cavern</b> and floating <b>sky islands</b>.
    Beat 11 rivals, pop their balloons in <b>Battle</b>, flip every circuit with <b>Mirror</b> — or chase your own <b>ghost</b>.</p>
    <div class="btnrow">
      <button class="big" id="b-race">🏁 GRAND PRIX</button>
      <button class="big" id="b-tt" style="background:linear-gradient(180deg,#7df9ff,#35a8f0);box-shadow:0 7px 0 #1d6ea8,0 14px 28px rgba(0,0,0,.4)">⏱ TIME TRIAL</button>
      <button class="big" id="b-battle" style="background:linear-gradient(180deg,#ffb7d5,#ff5d8f);box-shadow:0 7px 0 #b03a63,0 14px 28px rgba(0,0,0,.4)">🎈 BALLOON BATTLE</button>
      <button id="b-mirror">🪞 Mirror: ${S.mirror ? 'ON' : 'OFF'}</button>
      <button id="b-garage">🛠 Garage</button>
      <button id="b-tracks">🗺 Tracks &amp; Cups</button>
      <button id="b-how">❓ How to Play</button>
    </div>
    <p class="small">Your kart: <b>${esc(S.kart.name)}</b> · Cup: <b>${esc(S.cup.name)}</b> · Mirror: <b>${S.mirror ? 'ON 🪞' : 'off'}</b> · ↑/W drive · ←→ steer · SHIFT drift · SPACE item · T time trial · B battle · M mute</p>
  </div>`);
  document.getElementById('b-race').onclick = () => { audio.ensure(); audio.click(); startCup(); };
  document.getElementById('b-tt').onclick = () => { audio.ensure(); audio.click(); showTimeTrial(); };
  document.getElementById('b-battle').onclick = () => { audio.ensure(); audio.click(); showBattle(); };
  document.getElementById('b-mirror').onclick = () => { audio.ensure(); audio.click(); S.mirror = !S.mirror; toast(S.mirror ? '🪞 Mirror mode ON — every circuit flipped!' : '🪞 Mirror mode off'); showTitle(); };
  document.getElementById('b-garage').onclick = () => { audio.ensure(); audio.click(); showGarage(); };
  document.getElementById('b-tracks').onclick = () => { audio.ensure(); audio.click(); showTracks(); };
  document.getElementById('b-how').onclick = () => { audio.ensure(); audio.click(); showHow(); };
}
function statBar(label, v) {
  return `<div class="stat"><span style="width:64px">${label}</span><span class="bar"><span class="fill" style="display:block;width:${v * 10}%"></span></span><span>${v}</span></div>`;
}
function showGarage() {
  S.screen = 'garage';
  el(`<div class="panel" style="width:1060px">
    <h2 class="head">🛠 Choose Your Kart</h2>
    <p class="sub">Six original machines. Stats change real physics: top speed, launch, steering and shove weight.</p>
    <div class="cards">${KARTS.map(k => `
      <div class="card ${k.id === S.kart.id ? 'sel' : ''}" data-kart="${k.id}">
        <div class="swatch" style="background:linear-gradient(92deg, ${k.color}, ${k.trim})"></div>
        <h3>${esc(k.name)}</h3><p>${esc(k.blurb)}</p>
        ${statBar('SPEED', k.speed)}${statBar('ACCEL', k.accel)}${statBar('HANDLE', k.handling)}${statBar('WEIGHT', k.weight)}
      </div>`).join('')}
    </div>
    <div class="btnrow"><button class="big" id="b-go">🏁 Race with ${esc(S.kart.name)}</button>
    <button class="ghost" id="b-back">← Title</button></div>
  </div>`);
  overlay.querySelectorAll('[data-kart]').forEach(c => c.onclick = () => {
    S.kart = KARTS.find(k => k.id === c.dataset.kart); audio.click(); showGarage();
  });
  document.getElementById('b-go').onclick = () => { audio.click(); startCup(); };
  document.getElementById('b-back').onclick = () => { audio.click(); showTitle(); };
}
function showTracks() {
  S.screen = 'tracks';
  el(`<div class="panel" style="width:1120px">
    <h2 class="head">🗺 Tracks &amp; Cups</h2>
    <p class="sub">Pick a cup — points carry across its tracks (15/12/10/8/6/5/4/3/2/1…).</p>
    <div class="cards">${TRACKS.map(t => `
      <div class="card"><div class="swatch" style="background:linear-gradient(180deg, ${t.sky[1]}, ${t.sky[3]})"></div>
      <h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p><p><b>${t.laps} laps</b> · ${t.difficulty} · ${esc(t.weatherLabel)} · ${esc(t.cup)}</p></div>`).join('')}
    </div>
    <div class="cards">${CUPS.map((c, i) => `
      <div class="card ${c.name === S.cup.name ? 'sel' : ''}" data-cup="${i}">
      <h3>🏆 ${esc(c.name)}</h3><p>${esc(c.blurb)}</p><p><b>${c.tracks.length} races</b></p></div>`).join('')}
    </div>
    <div class="btnrow"><button class="big" id="b-go">🏁 Start ${esc(S.cup.name)}</button>
    <button class="ghost" id="b-back">← Title</button></div>
  </div>`);
  overlay.querySelectorAll('[data-cup]').forEach(c => c.onclick = () => { S.cup = CUPS[Number(c.dataset.cup)]; audio.click(); showTracks(); });
  document.getElementById('b-go').onclick = () => { audio.click(); startCup(); };
  document.getElementById('b-back').onclick = () => { audio.click(); showTitle(); };
}
function showTimeTrial() {
  S.screen = 'timetrial';
  el(`<div class="panel" style="width:1120px">
    <h2 class="head">⏱ Time Trial — Chase Your Ghost</h2>
    <p class="sub">Solo against the clock over 3 laps. Your best lap is recorded and replayed as a
    translucent <b>ghost kart</b> — the HUD shows your live delta. Item boxes hold boosts only.</p>
    <div class="cards">${TRACKS.map(t => `
      <div class="card ${t.id === S.ttTrack.id ? 'sel' : ''}" data-tt="${t.id}">
      <div class="swatch" style="background:linear-gradient(180deg, ${t.sky[1]}, ${t.sky[3]})"></div>
      <h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p>
      <p><b>${t.laps} laps</b> · ${t.difficulty} · ${esc(t.weatherLabel)}</p></div>`).join('')}
    </div>
    <div class="btnrow"><button class="big" id="b-go">⏱ Start — ${esc(S.ttTrack.name)}</button>
    <button class="ghost" id="b-back">← Title</button></div>
  </div>`);
  overlay.querySelectorAll('[data-tt]').forEach(c => c.onclick = () => {
    S.ttTrack = TRACKS.find(t => t.id === c.dataset.tt); audio.click(); showTimeTrial();
  });
  document.getElementById('b-go').onclick = () => { audio.click(); startTimeTrial(); };
  document.getElementById('b-back').onclick = () => { audio.click(); showTitle(); };
}
function showBattle() {
  S.screen = 'battle';
  el(`<div class="panel" style="width:1120px">
    <h2 class="head">🎈 Balloon Battle — Last Kart Floating</h2>
    <p class="sub">12 karts, 3 balloons each, 2 minutes on the clock. Seeker orbs, shockwaves, oil slicks,
    traps and star rams pop balloons — shield and star block the hit. Pick your arena circuit:</p>
    <div class="cards">${TRACKS.map(t => `
      <div class="card ${t.id === S.battleTrack.id ? 'sel' : ''}" data-battle="${t.id}">
      <div class="swatch" style="background:linear-gradient(180deg, ${t.sky[1]}, ${t.sky[3]})"></div>
      <h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p>
      <p>🎈🎈🎈 · ${t.difficulty} · ${esc(t.weatherLabel)}</p></div>`).join('')}
    </div>
    <div class="btnrow"><button class="big" id="b-go">🎈 Battle — ${esc(S.battleTrack.name)}${S.mirror ? ' 🪞' : ''}</button>
    <button class="ghost" id="b-back">← Title</button></div>
  </div>`);
  overlay.querySelectorAll('[data-battle]').forEach(c => c.onclick = () => {
    S.battleTrack = TRACKS.find(t => t.id === c.dataset.battle); audio.click(); showBattle();
  });
  document.getElementById('b-go').onclick = () => { audio.click(); startBattle(); };
  document.getElementById('b-back').onclick = () => { audio.click(); showTitle(); };
}
function showHow() {
  S.screen = 'how';
  el(`<div class="panel" style="width:860px">
    <h2 class="head">❓ How to Play</h2>
    <p class="sub">Finish first over 3 laps against 11 rivals across 8 tracks and 5 cups, pick <b>⏱ Time Trial</b> to race solo against
    the clock and your own best-lap ghost, or enter <b>🎈 Balloon Battle</b>: everyone carries 3 balloons, item hits pop them,
    last kart floating wins (2-minute clock). <b>🪞 Mirror</b> flips every circuit left-right. Item boxes hold 12 original items —
    leaders get defence, tail-enders get fireworks, and rivals fire theirs back: watch for the icon pop above their kart.</p>
    <div class="keys">
      <span><kbd>↑</kbd> <kbd>W</kbd></span><span>Accelerate (hold at countdown for a launch)</span>
      <span><kbd>←</kbd><kbd>→</kbd> <kbd>A</kbd><kbd>D</kbd> / mouse</span><span>Steer — move the mouse to lean, hold click to drive</span>
      <span><kbd>↓</kbd> <kbd>S</kbd></span><span>Brake / reverse</span>
      <span><kbd>SHIFT</kbd> + steer</span><span>Drift! Release for a mini-turbo (blue, then orange)</span>
      <span><kbd>SPACE</kbd> <kbd>E</kbd> / right-click</span><span>Use item</span>
      <span><kbd>P</kbd> pause · <kbd>M</kbd> mute · <kbd>R</kbd> restart</span><span></span>
    </div>
    <p class="tagline" style="margin-top:16px">${ITEMS.map(i => `<span style="color:${i.color}">${i.icon}</span> ${esc(i.name)}`).join(' · ')}</p>
    <div class="btnrow"><button class="big" id="b-go">🏁 Race!</button><button class="ghost" id="b-back">← Title</button></div>
  </div>`);
  document.getElementById('b-go').onclick = () => { audio.click(); startCup(); };
  document.getElementById('b-back').onclick = () => { audio.click(); showTitle(); };
}

// ---------- race flow ----------
function startCup() { S.mode = 'race'; S.cupIndex = 0; S.cupPoints = {}; startRace(); }
function startTimeTrial() { S.mode = 'timetrial'; startRace(); }
function startBattle() { S.mode = 'battle'; startRace(); }
function startRace() {
  const trackDef = S.mode === 'timetrial' ? S.ttTrack
    : S.mode === 'battle' ? S.battleTrack
    : TRACKS.find(t => t.id === S.cup.tracks[S.cupIndex]);
  S.track = buildTrack(trackDef, { mirror: S.mirror });
  S.race = makeRace(S.track, S.kart, trackDef.laps, { mode: S.mode });
  S.screen = 'race'; S.paused = false; S.resultsShown = false; S.lastCount = 9;
  clearOverlay();
  audio.ensure(); audio.startMusic();
  toast(S.mode === 'timetrial'
    ? `⏱ Time Trial — ${trackDef.name}${S.mirror ? ' 🪞' : ''} · ${trackDef.weatherLabel} · set a lap, then chase your ghost!`
    : S.mode === 'battle'
      ? `🎈 Balloon Battle — ${trackDef.name}${S.mirror ? ' 🪞' : ''} · 3 balloons each · pop them all!`
      : `🏁 ${S.cup.name} — Race ${S.cupIndex + 1}/${S.cup.tracks.length}: ${trackDef.name}${S.mirror ? ' 🪞 MIRROR' : ''} · ${trackDef.laps} laps`, 3400);
}
const POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0, 0];
function showResults() {
  S.resultsShown = true;
  const race = S.race;
  if (race.mode === 'timetrial') {
    el(`<div class="panel" style="width:820px">
      <h2 class="head">⏱ Time Trial Complete!</h2>
      <p class="sub">${esc(race.track.trackDef.name)} · ${esc(race.track.trackDef.weatherLabel)} · ${esc(S.kart.name)}</p>
      <div class="podium"><div class="step p1">👑<br>BEST LAP<br>${fmtTime(race.bestLap)}</div></div>
      <table class="results">
        <tr><td>Total time</td><td><b>${fmtTime(race.time)}</b></td></tr>
        <tr><td>Best lap 👻</td><td><b>${fmtTime(race.bestLap)}</b></td></tr>
        <tr><td>Last lap</td><td>${fmtTime(race.lastLap)}</td></tr>
      </table>
      <p class="tagline">Your ghost now holds ${fmtTime(race.ghost.bestTime)} — run it again and beat yourself.</p>
      <div class="btnrow">
        <button class="big" id="b-retry">↻ Chase the ghost again</button>
        <button id="b-tt">⏱ Other track</button>
        <button class="ghost" id="b-title">Title</button>
      </div>
    </div>`);
    audio.fanfare(); audio.stopMusic();
    document.getElementById('b-retry').onclick = () => { audio.click(); startTimeTrial(); };
    document.getElementById('b-tt').onclick = () => { audio.click(); showTimeTrial(); };
    document.getElementById('b-title').onclick = () => { audio.click(); showTitle(); };
    return;
  }
  if (race.mode === 'battle') {
    const board = standings(race);
    const pos = race.finalPos;
    const medal = pos === 1 ? '🎈 BATTLE CHAMPION — LAST KART FLOATING!' : pos <= 3 ? `🎈 Podium — ${pos}${pos === 2 ? 'nd' : 'rd'} place!` : `🎈 Battle over — ${pos}th of 12`;
    el(`<div class="panel" style="width:900px">
      <h2 class="head">${medal}</h2>
      <p class="sub">${esc(race.track.trackDef.name)}${race.mirror ? ' 🪞 MIRROR' : ''} · you popped ${race.player.hits} balloons · ${'🎈'.repeat(Math.max(0, race.player.balloons)) || '💥 none'} left</p>
      <div class="podium">
        <div class="step p2">🥈<br>${esc(board[1]?.name ?? '')}</div>
        <div class="step p1">👑<br>${esc(board[0]?.name ?? '')}</div>
        <div class="step p3">🥉<br>${esc(board[2]?.name ?? '')}</div>
      </div>
      <table class="results"><tr><th>#</th><th>Racer</th><th>Balloons</th><th>Pops</th></tr>
      ${board.map((r, i) => `<tr class="${r.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}${r.eliminated ? ' 💥' : ''}</td><td>${'🎈'.repeat(Math.max(0, r.balloons)) || '—'}</td><td>${r.hits}</td></tr>`).join('')}
      </table>
      <div class="btnrow">
        <button class="big" id="b-again">🎈 Battle again</button>
        <button id="b-arena">🗺 Other arena</button>
        <button class="ghost" id="b-title">Title</button>
      </div>
    </div>`);
    audio.fanfare(); audio.stopMusic();
    document.getElementById('b-again').onclick = () => { audio.click(); startBattle(); };
    document.getElementById('b-arena').onclick = () => { audio.click(); showBattle(); };
    document.getElementById('b-title').onclick = () => { audio.click(); showTitle(); };
    return;
  }
  const board = standings(race);
  board.forEach((r, i) => { S.cupPoints[r.name] = (S.cupPoints[r.name] || 0) + (POINTS[i] || 0); });
  const pos = race.finalPos;
  const cupBoard = Object.entries(S.cupPoints).sort((a, b) => b[1] - a[1]);
  const lastRace = S.cupIndex >= S.cup.tracks.length - 1;
  const medal = pos === 1 ? '🏆 VICTORY — YOU CROSSED FIRST!' : pos <= 3 ? `🥉 Podium finish — ${pos}${pos === 2 ? 'nd' : 'rd'} place!` : `🏁 Finished ${pos}th of 12`;
  const top3 = board.slice(0, 3);
  el(`<div class="panel" style="width:900px">
    <h2 class="head">${medal}</h2>
    <p class="sub">${esc(race.track.trackDef.name)} · time ${fmtTime(race.time)} · best lap ${fmtTime(race.bestLap)} · ${esc(S.kart.name)}</p>
    <div class="podium">
      <div class="step p2">🥈<br>${esc(top3[1]?.name ?? '')}</div>
      <div class="step p1">👑<br>${esc(top3[0]?.name ?? '')}</div>
      <div class="step p3">🥉<br>${esc(top3[2]?.name ?? '')}</div>
    </div>
    <table class="results"><tr><th>#</th><th>Racer</th><th>Pts</th><th>${esc(S.cup.name)} total</th></tr>
    ${board.map((r, i) => `<tr class="${r.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>+${POINTS[i] || 0}</td><td>${S.cupPoints[r.name] || 0}</td></tr>`).join('')}
    </table>
    ${lastRace ? `<p class="scale-banner">🏆 ${esc(S.cup.name)} champion: ${esc(cupBoard[0][0])} — ${cupBoard[0][1]} pts</p>` : ''}
    <div class="btnrow">
      ${lastRace ? '<button class="big" id="b-again">🏆 New Grand Prix</button>' : `<button class="big" id="b-next">▶ Next race (${S.cupIndex + 2}/${S.cup.tracks.length})</button>`}
      <button id="b-retry">↻ Retry track</button>
      <button class="ghost" id="b-title">Title</button>
    </div>
  </div>`);
  audio.fanfare(); audio.stopMusic();
  const next = document.getElementById('b-next');
  if (next) next.onclick = () => { S.cupIndex++; audio.click(); startRace(); };
  const again = document.getElementById('b-again');
  if (again) again.onclick = () => { audio.click(); startCup(); };
  document.getElementById('b-retry').onclick = () => {
    board.forEach((r, i) => { S.cupPoints[r.name] -= (POINTS[i] || 0); });
    audio.click(); startRace();
  };
  document.getElementById('b-title').onclick = () => { audio.click(); showTitle(); };
}
function showPause() {
  el(`<div class="panel"><h2 class="head">⏸ Paused</h2>
    <p class="sub">${esc(S.race.track.trackDef.name)} · LAP ${Math.min(S.race.lap, S.race.laps)}/${S.race.laps}</p>
    <div class="btnrow"><button class="big" id="b-resume">▶ Resume</button>
    <button id="b-restart">↻ Restart</button><button class="ghost" id="b-quit">Quit to title</button></div></div>`);
  document.getElementById('b-resume').onclick = () => { S.paused = false; clearOverlay(); };
  document.getElementById('b-restart').onclick = () => { S.paused = false; startRace(); };
  document.getElementById('b-quit').onclick = () => { S.paused = false; audio.stopMusic(); showTitle(); };
}

// ---------- input ----------
addEventListener('keydown', e => {
  S.keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  audio.ensure();
  if (e.code === 'KeyM') toast(audio.toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
  if (S.screen === 'race' && S.race) {
    if (e.code === 'Space' || e.code === 'KeyE') fireItem();
    if (e.code === 'KeyP' || e.code === 'Escape') { S.paused = !S.paused; S.paused ? showPause() : clearOverlay(); }
    if (e.code === 'KeyR' && !S.resultsShown) startRace();
  } else if (e.code === 'KeyT' && S.screen === 'title') { audio.click(); showTimeTrial(); }
  else if (e.code === 'KeyB' && S.screen === 'title') { audio.click(); showBattle(); }
  else if (e.code === 'Enter' || e.code === 'Space') {
    const b = overlay.querySelector('button.big'); if (b) b.click();
  }
});
addEventListener('keyup', e => { S.keys[e.code] = false; });
canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  const rel = (e.clientX - r.left) / r.width - 0.5;
  S.mouseSteer = Math.abs(rel) < 0.06 ? 0 : Math.max(-1, Math.min(1, rel * 2.4));
});
canvas.addEventListener('mousedown', e => {
  audio.ensure();
  if (e.button === 2) fireItem(); else S.mouseDown = true;
});
addEventListener('mouseup', () => { S.mouseDown = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
function fireItem() {
  if (!S.race) return;
  if (useItem(S.race)) { /* sound via events */ }
}
function readInput() {
  const k = S.keys;
  return {
    up: !!(k.ArrowUp || k.KeyW || S.mouseDown),
    down: !!(k.ArrowDown || k.KeyS),
    left: !!(k.ArrowLeft || k.KeyA),
    right: !!(k.ArrowRight || k.KeyD),
    drift: !!(k.ShiftLeft || k.ShiftRight),
    mouseSteer: (k.ArrowLeft || k.ArrowRight || k.KeyA || k.KeyD) ? 0 : S.mouseSteer * 0.85,
  };
}
function handleEvents(race) {
  for (const ev of race.events) {
    if (ev.type === 'go') audio.countBeep(true);
    else if (ev.type === 'pickup') { audio.pickup(); toast(`🎁 Item: ${itemById(ev.item).icon} ${itemById(ev.item).name} — SPACE to use`, 2200); }
    else if (ev.type === 'boost' || ev.type === 'driftBoost') { audio.boost(); if (ev.big) toast('🔥 ORANGE DRIFT BOOST!'); }
    else if (ev.type === 'shield') audio.shieldUp();
    else if (ev.type === 'bolt') { audio.bolt(); toast('⚡ STORM BOLT — field shrunk!'); }
    else if (ev.type === 'frost') toast('❄ FROST WAVE — rivals frozen!');
    else if (ev.type === 'hit' || ev.type === 'shieldBlock') audio.hit();
    else if (ev.type === 'seekerHit') toast(`◎ Seeker Orb spun ${ev.name}!`);
    else if (ev.type === 'starHit') toast(`★ You launched ${ev.name}!`);
    else if (ev.type === 'ghostSaved') toast(`👻 New best lap ${fmtTime(ev.time)} — ghost updated!`);
    else if (ev.type === 'rivalFrost') toast(`❄ ${ev.name} fired a Frost Wave!`);
    else if (ev.type === 'oil') toast('🛢 Oil Slick Trio dropped!');
    else if (ev.type === 'shock') { audio.hit(); toast('📯 SHOCKWAVE HORN!'); }
    else if (ev.type === 'warp') { audio.boost(); toast('🌀 WARP GATE!'); }
    else if (ev.type === 'rivalShock') toast(`📯 ${ev.name} blasted a Shockwave Horn!`);
    else if (ev.type === 'balloonPop') { audio.hit(); toast(ev.name === 'YOU' ? `🎈 Your balloon popped — ${ev.left} left!` : `🎈 ${ev.name}'s balloon popped — ${ev.left} left!`); }
    else if (ev.type === 'eliminated') toast(`💥 ${ev.name} is out of balloons!`);
    else if (ev.type === 'lap') audio.lap(false);
    else if (ev.type === 'finalLap') { audio.lap(true); toast('🏁 FINAL LAP!'); }
    else if (ev.type === 'finish') { audio.fanfare(); setTimeout(() => { if (S.race === race && !S.resultsShown) showResults(); }, 1600); }
  }
}

// ---------- screenshot staging (real game state, deterministic) ----------
function stageShot(name) {
  // Each shot stages a different track so weather + landmark read at a glance.
  const trackDef = name === 'grid' ? TRACKS[6] : name === 'ghost' ? TRACKS[2]
    : name === 'battle' ? TRACKS[6] : TRACKS[7]; // cover + finish = Sky Circuit, grid + battle = Crystal Cavern
  S.track = buildTrack(trackDef);
  S.mode = name === 'ghost' ? 'timetrial' : name === 'battle' ? 'battle' : 'race';
  S.race = makeRace(S.track, KARTS[0], 3, { mode: S.mode });
  const race = S.race, L = S.track.length;
  const place = (r, dist, offset, speedRatio = 0.9) => {
    r.dist = dist; r.z = ((dist % L) + L) % L; r.offset = offset;
    r.lap = Math.max(1, Math.floor(dist / L) + 1); r.speed = MAX_SPEED * speedRatio;
  };
  S.screen = 'race'; clearOverlay();
  if (name === 'grid') {
    race.state = 'countdown'; race.countdown = 2.6;
    race.message = ''; race.time = 0;
    // full 12-kart grid ahead of the player under the crystal-cavern gantry
    race.racers.forEach((r, i) => {
      if (r.isPlayer) { place(r, -SEG_LEN * 19.5, -0.45, 0); }
      else place(r, -SEG_LEN * (1 + i * 1.5), [-0.62, 0.55, -0.25, 0.7, -0.7, 0.2][i % 6], 0);
    });
    race.position = ((race.player.dist % L) + L) % L; race.playerX = -0.45; race.speed = 0; race.lap = 1;
  } else if (name === 'ghost') {
    // Time trial on Sakura Summit: petal fall, pagoda, translucent ghost kart ahead.
    race.state = 'racing'; race.time = 128.6; race.lap = 3; race.player.lap = 3;
    race.bestLap = 51.4; race.lastLap = 52.1; race.lapStart = race.time - 24.8;
    const base = 2 * L + Math.floor(S.track.segments.length * 0.62) * SEG_LEN - SEG_LEN * 15;
    place(race.player, base, -0.25); race.position = ((base % L) + L) % L;
    race.playerX = -0.25; race.speed = MAX_SPEED * 0.99; race.boostT = 0.8;
    race.item = 'boost'; race.itemCount = 1;
    const gDist = base + SEG_LEN * 7;
    race.ghost.bestTime = 51.4;
    race.ghost.bestSamples = [{ t: 0, d: 0, x: 0 }, { t: 60, d: L, x: 0 }];
    race.ghost.pos = { dist: gDist, z: ((gDist % L) + L) % L, offset: 0.22 };
    race.ghost.delta = -0.42;
    race.message = 'CHASE YOUR GHOST!'; race.messageT = 3;
  } else if (name === 'finish') {
    race.state = 'racing'; race.time = 168.4; race.lap = 3; race.player.lap = 3;
    race.bestLap = 54.2;
    const base = 2 * L - SEG_LEN * 4;
    place(race.player, base, -0.15); race.position = ((base % L) + L) % L;
    race.playerX = -0.15; race.speed = MAX_SPEED * 1.02; race.boostT = 1.4; race.confettiT = 3;
    race.item = 'star'; race.itemCount = 1; race.star = 4;
    const fspots = [[9, 0.42], [12, -0.62], [17, 0.25], [23, -0.35], [30, 0.65], [38, -0.55], [47, 0.4], [57, -0.3], [69, 0.55], [83, -0.6], [99, 0.3]];
    // The field is a lap down: visible ahead on the road, player genuinely first.
    race.racers.slice(1).forEach((r, i) => place(r, base - L + SEG_LEN * fspots[i][0], fspots[i][1]));
    race.racers[1].itemIcon = 'boost'; race.racers[1].itemPopT = 1.5; race.racers[1].boostFxT = 1.2;
    race.message = 'FINISH — YOU FIRST!'; race.messageT = 3;
  } else if (name === 'battle') {
    // Balloon battle in the Crystal Cavern: shockwave ring, balloons everywhere,
    // a seeker orb in flight and rivals down to their last balloon.
    race.state = 'racing'; race.time = 36.4; race.lap = 1; race.player.lap = 1;
    race.battle.timeLeft = 84;
    const base = SEG_LEN * 160; // clear of the banner arch, item row ahead
    place(race.player, base, -0.2); race.position = ((base % L) + L) % L;
    race.playerX = -0.2; race.speed = MAX_SPEED * 0.94;
    race.item = 'shock'; race.itemCount = 1; race.shockT = 0.42;
    race.player.hits = 5;
    const bspots = [[8, 0.38, 2], [13, -0.52, 3], [18, 0.15, 1], [24, -0.3, 2], [31, 0.62, 3], [39, -0.6, 2], [48, 0.35, 1], [58, -0.4, 3], [70, 0.55, 2], [84, -0.55, 3], [100, 0.3, 2]];
    race.racers.slice(1).forEach((r, i) => { place(r, base + SEG_LEN * bspots[i][0], bspots[i][1]); r.balloons = bspots[i][2]; r.hits = 11 - i; });
    const [nova, kaito, mira] = race.racers.slice(1);
    nova.itemIcon = 'seeker'; nova.itemPopT = 1.6;
    kaito.shield = 9; kaito.itemIcon = 'shield'; kaito.itemPopT = 1.5;
    mira.boostFxT = 1.3; mira.itemIcon = 'warp'; mira.itemPopT = 1.45;
    race.projectiles.push({ kind: 'seeker', from: nova, target: kaito, t: 0.4, dist: base + SEG_LEN * 3, offset: 0.3 });
    race.message = '🎈 POP THEIR BALLOONS!'; race.messageT = 3;
  } else { // cover: Sky Circuit drift through the whole 12-kart field, items flying
    race.state = 'racing'; race.time = 96.7; race.lap = 2; race.player.lap = 2;
    race.bestLap = 55.8;
    const boxSeg = Math.floor(S.track.segments.length * 0.62);
    const base = L + boxSeg * SEG_LEN - SEG_LEN * 15;
    place(race.player, base, -0.25); race.position = ((base % L) + L) % L;
    race.playerX = -0.25; race.speed = MAX_SPEED * 0.99;
    race.drift = 1; race.driftDir = 1; race.driftCharge = 1.9; race.boostT = 0.9;
    race.item = 'warp'; race.itemCount = 1;
    const spots = [[10, 0.42], [6, -0.58], [13, 0.1], [16, -0.3], [20, 0.6], [24, -0.5], [28, 0.3], [33, -0.38], [38, 0.55], [44, -0.5], [52, 0.3]];
    // Nova + Kaito genuinely lead; the rest are a lap down but visible ahead,
    // so all 12 karts are in frame with the player running 3rd.
    race.racers.slice(1).forEach((r, i) => place(r, base + SEG_LEN * spots[i][0] - (i < 2 ? 0 : L), spots[i][1]));
    // Rival item theatre: star + shield + boost flames + icon pops + a seeker orb.
    const [nova, kaito, mira, dario] = race.racers.slice(1);
    nova.starT = 5; nova.itemIcon = 'star'; nova.itemPopT = 1.6;
    kaito.shield = 9; kaito.itemIcon = 'shield'; kaito.itemPopT = 1.5;
    mira.boostFxT = 1.3; mira.itemIcon = 'shock'; mira.itemPopT = 1.45;
    dario.itemIcon = 'seeker'; dario.itemPopT = 1.55;
    race.projectiles.push({ kind: 'seeker', from: dario, target: nova, t: 0.4, dist: base + SEG_LEN * 3, offset: 0.25 });
    race.message = ''; race.messageT = 0;
  }
  S.skyOffset = name === 'ghost' ? 250 : name === 'grid' ? 350 : name === 'battle' ? 500 : 900; S.time = 12.5; S.steerVisual = name === 'cover' ? 0.7 : 0;
  renderRace(ctx, race, S);
  if (name === 'finish') drawConfetti();
  if (name === 'cover') drawCoverTitle();
}
function drawCoverTitle() {
  ctx.save(); ctx.textAlign = 'center';
  ctx.font = '900 50px system-ui, sans-serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,14,32,0.75)';
  ctx.strokeText('AURORA APEX KART', W / 2, 168);
  const g = ctx.createLinearGradient(W / 2 - 340, 0, W / 2 + 340, 0);
  g.addColorStop(0, '#35f0d0'); g.addColorStop(0.5, '#ff8fb5'); g.addColorStop(1, '#ffd97a');
  ctx.fillStyle = g; ctx.fillText('AURORA APEX KART', W / 2, 168);
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.strokeText('12 RACERS · 8 TRACKS · 12 ITEMS · 5 CUPS · BATTLE + GHOST', W / 2, 206);
  ctx.fillStyle = '#ffffff'; ctx.fillText('12 RACERS · 8 TRACKS · 12 ITEMS · 5 CUPS · BATTLE + GHOST', W / 2, 206);
  ctx.restore();
}
function drawConfetti() {
  const cols = ['#ff5d73', '#ffd97a', '#35f0d0', '#8e7bff', '#7ee85a', '#ff8fb5'];
  for (let i = 0; i < 220; i++) {
    ctx.save();
    ctx.translate((i * 197 + 60) % W, (i * 131 + 30) % (H * 0.72));
    ctx.rotate(i * 1.37); ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-6, -3, 12, 6); ctx.restore();
  }
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time += dt;
  if (SHOT) return; // staged still frame for screenshots
  if (S.screen === 'race' && S.race) {
    if (!S.paused) {
      const input = readInput();
      S.steerVisual += (((input.right ? 1 : 0) - (input.left ? 1 : 0) + input.mouseSteer) - S.steerVisual) * Math.min(1, dt * 8);
      const before = Math.ceil(S.race.countdown);
      updateRace(S.race, input, dt);
      const after = Math.ceil(S.race.countdown);
      if (S.race.state === 'countdown' && after !== before && after >= 1 && after <= 3) audio.countBeep(false);
      handleEvents(S.race);
      S.skyOffset += S.race.speed * dt * 0.004 * (1 + Math.abs(S.race.playerX));
      audio.setEngine(S.race.speed / MAX_SPEED, !!S.race.drift, S.race.state === 'racing');
    }
    renderRace(ctx, S.race, S);
  } else {
    // Animated title backdrop: sunset coast with a hero kart.
    S.skyOffset += dt * 26;
    drawSky(ctx, TRACKS[0], S.skyOffset, S.time);
    ctx.fillStyle = TRACKS[0].groundA; ctx.fillRect(0, H * 0.6, W, H * 0.4);
    ctx.fillStyle = TRACKS[0].road;
    ctx.beginPath(); ctx.moveTo(W * 0.38, H * 0.6); ctx.lineTo(W * 0.62, H * 0.6); ctx.lineTo(W * 0.94, H); ctx.lineTo(W * 0.06, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 6; i++) { const y = H * 0.63 + i * i * 9; ctx.fillRect(W / 2 - 3 - i * 2, y, 6 + i * 4, 12 + i * 5); }
    drawKart(ctx, W * 0.5, H - 34 + Math.sin(S.time * 3) * 4, 1.5, S.kart.color, S.kart.trim, { number: 1, boost: true });
    drawKart(ctx, W * 0.24, H - 120, 0.95, '#35c8f0', '#ffffff', { number: 2, name: 'Nova' });
    drawKart(ctx, W * 0.76, H - 120, 0.95, '#7ee85a', '#123d1a', { number: 3, name: 'Kaito' });
    drawWeather(ctx, TRACKS[0], S.time, 0.4);
  }
}
if (SHOT) stageShot(SHOT); else showTitle();
requestAnimationFrame(frame);
