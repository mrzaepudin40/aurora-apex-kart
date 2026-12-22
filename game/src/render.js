// Canvas renderer: gradient sky, aurora, landmark silhouettes, per-track weather,
// parallax mountains, pseudo-3D road, karts, rival item effects, ghost kart, HUD.
import { SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, MAX_SPEED, clamp, lerp, findSegment, standings, fmtTime } from './engine.js';
import { itemById } from './data.js';

export const W = 1280, H = 720, DRAW_DIST = 110;
function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function project(p, camX, camY, camZ, camDepth) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = camDepth / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}
function ridge(ctx, baseY, amp, color, offset, seed) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 32) {
    const t = (x + offset) * 0.004 + seed;
    const y = baseY - amp * (0.45 + 0.55 * Math.abs(Math.sin(t) * 0.7 + Math.sin(t * 2.7 + seed) * 0.3));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY); ctx.closePath(); ctx.fill();
  // snow / light caps
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let x = 16; x < W; x += 128) {
    const t = (x + offset) * 0.004 + seed;
    const y = baseY - amp * (0.45 + 0.55 * Math.abs(Math.sin(t) * 0.7 + Math.sin(t * 2.7 + seed) * 0.3));
    ctx.beginPath(); ctx.moveTo(x - 18, y + 16); ctx.lineTo(x, y); ctx.lineTo(x + 18, y + 16); ctx.closePath(); ctx.fill();
  }
}
export function drawSky(ctx, track, skyOffset, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  track.sky.forEach((c, i) => g.addColorStop(i / (track.sky.length - 1), c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173 + 41) % W), y = ((i * 97 + 13) % 240);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.3 + i));
    ctx.fillRect(x, y, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
  }
  ctx.globalAlpha = 1;
  // aurora ribbons
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = 52 + band * 34 + Math.sin(x * 0.006 + time * 0.7 + band * 1.7) * 26 + Math.sin(x * 0.017 - time) * 8;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 24) {
      const y = 96 + band * 34 + Math.sin(x * 0.006 + time * 0.7 + band * 1.7) * 26;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = band === 1 ? 'rgba(255,111,181,0.13)' : 'rgba(53,240,208,0.16)';
    ctx.fill();
  }
  // sun / moon with glow
  const sunX = W * 0.76 - (skyOffset % 400) * 0.12, sunY = 168;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)'); glow.addColorStop(0.25, 'rgba(255,200,120,0.45)'); glow.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = track.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(sunX - 13, sunY - 13, 30, 0, 7); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 - skyOffset * (0.25 + i * 0.05)) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 70 + (i * 53) % 170;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
    }
  }
  ridge(ctx, H * 0.56, 190, track.far, skyOffset * 0.35, 2.1);
  ridge(ctx, H * 0.60, 120, track.mid, skyOffset * 0.8, 5.7);
  drawLandmark(ctx, track, skyOffset, time);
}

// One unmistakable horizon silhouette per track, parallax-shifted by skyOffset.
function drawLandmark(ctx, track, skyOffset, time) {
  const base = H * 0.605, shift = -((skyOffset * 0.12) % 160);
  ctx.save();
  if (track.landmark === 'lighthouse') {
    const x = W * 0.13 + shift;
    ctx.fillStyle = 'rgba(20,26,48,0.92)';
    ctx.beginPath(); ctx.moveTo(x - 90, base); ctx.lineTo(x - 30, base - 46); ctx.lineTo(x + 70, base - 30); ctx.lineTo(x + 110, base); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#ff5d73' : '#fff3e2'; const wdt = 44 - i * 4; ctx.fillRect(x - wdt / 2, base - 52 - i * 38, wdt, 38); }
    ctx.fillStyle = '#20263a'; ctx.fillRect(x - 24, base - 268, 48, 26);
    ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(x, base - 255, 11, 0, 7); ctx.fill();
    const beam = ctx.createLinearGradient(x, base - 255, x + 420, base - 330);
    beam.addColorStop(0, 'rgba(255,217,122,0.5)'); beam.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(x, base - 255);
    ctx.lineTo(x + 430, base - 350 + Math.sin(time * 0.7) * 26); ctx.lineTo(x + 430, base - 250 + Math.sin(time * 0.7) * 26); ctx.closePath(); ctx.fill();
  } else if (track.landmark === 'mesa') {
    ctx.fillStyle = 'rgba(58,22,54,0.95)';
    for (const [x, wdt, hgt] of [[W * 0.08, 300, 150], [W * 0.86, 360, 190], [W * 0.62, 190, 104]]) {
      const xx = x + shift * 0.6;
      ctx.beginPath(); ctx.moveTo(xx - wdt / 2, base); ctx.lineTo(xx - wdt * 0.34, base - hgt);
      ctx.lineTo(xx + wdt * 0.34, base - hgt); ctx.lineTo(xx + wdt / 2, base); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,77,216,0.85)'; ctx.fillRect(xx - wdt * 0.34, base - hgt, wdt * 0.68, 6);
      ctx.fillStyle = 'rgba(58,22,54,0.95)';
    }
    ctx.strokeStyle = 'rgba(125,249,255,0.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(W * 0.5 + shift * 0.4, base, 120, Math.PI, 0); ctx.stroke();
  } else if (track.landmark === 'pagoda') {
    const x = W * 0.82 + shift;
    ctx.fillStyle = 'rgba(38,44,82,0.94)';
    ctx.beginPath(); ctx.moveTo(x - 130, base); ctx.lineTo(x, base - 70); ctx.lineTo(x + 130, base); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const wdt = 150 - i * 26, y = base - 66 - i * 52;
      ctx.fillStyle = '#3a2a4d'; ctx.fillRect(x - wdt * 0.32, y - 34, wdt * 0.64, 36);
      ctx.fillStyle = '#ff6fa5'; ctx.beginPath();
      ctx.moveTo(x - wdt / 2, y - 30); ctx.quadraticCurveTo(x, y - 66, x + wdt / 2, y - 30);
      ctx.quadraticCurveTo(x, y - 44, x - wdt / 2, y - 30); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x - 9, y - 26, 18, 20);
    }
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, base - 282); ctx.lineTo(x, base - 318); ctx.stroke();
    ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(x, base - 324, 7, 0, 7); ctx.fill();
  } else if (track.landmark === 'caldera') {
    const x = W * 0.4 + shift * 0.5;
    ctx.fillStyle = 'rgba(110,42,60,0.97)';
    ctx.beginPath(); ctx.moveTo(x - 260, base); ctx.lineTo(x - 62, base - 238); ctx.lineTo(x + 62, base - 238);
    ctx.lineTo(x + 260, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a3c'; ctx.beginPath(); ctx.ellipse(x, base - 238, 62, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.ellipse(x, base - 240, 34, 7, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,60,0.95)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 18, base - 232);
    ctx.quadraticCurveTo(x + 66, base - 150, x + 44, base - 60); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 30, base - 230);
    ctx.quadraticCurveTo(x - 84, base - 140, x - 58, base - 40); ctx.stroke();
    ctx.fillStyle = 'rgba(255,180,120,0.35)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(time + i * 2) * 26, base - 268 - i * 26 - (time * 14 + i * 17) % 30, 20 + i * 7, 0, 7); ctx.fill(); }
  } else if (track.landmark === 'icefall') {
    const x = W * 0.84 + shift * 0.5;
    ctx.fillStyle = 'rgba(190,230,245,0.92)';
    ctx.beginPath(); ctx.moveTo(x - 280, base); ctx.lineTo(x - 190, base - 150); ctx.lineTo(x - 120, base - 96);
    ctx.lineTo(x - 40, base - 230); ctx.lineTo(x + 40, base - 120); ctx.lineTo(x + 120, base - 196);
    ctx.lineTo(x + 210, base - 84); ctx.lineTo(x + 280, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(125,249,255,0.55)';
    ctx.beginPath(); ctx.moveTo(x - 40, base - 230); ctx.lineTo(x + 6, base - 120); ctx.lineTo(x - 18, base); ctx.lineTo(x - 74, base); ctx.closePath(); ctx.fill();
    const fall = ctx.createLinearGradient(0, base - 190, 0, base);
    fall.addColorStop(0, 'rgba(255,255,255,0.95)'); fall.addColorStop(1, 'rgba(125,249,255,0.25)');
    ctx.fillStyle = fall; ctx.fillRect(x + 96, base - 188, 20, 188);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(x + 106, base - 4, 58, 11, 0, 0, 7); ctx.fill();
  } else if (track.landmark === 'harbor') {
    ctx.fillStyle = 'rgba(14,24,42,0.95)';
    // container ship
    const sx = W * 0.2 + shift * 0.4;
    ctx.beginPath(); ctx.moveTo(sx - 190, base - 26); ctx.lineTo(sx + 220, base - 26); ctx.lineTo(sx + 168, base); ctx.lineTo(sx - 130, base); ctx.closePath(); ctx.fill();
    const cols = ['#ff5d73', '#35c8f0', '#ffb35c', '#7ee85a', '#8e7bff'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
      ctx.fillStyle = cols[(i + r * 2) % cols.length];
      ctx.fillRect(sx - 150 + i * 58, base - 58 - r * 30, 52, 26);
    }
    ctx.fillStyle = '#e8eefc'; ctx.fillRect(sx + 176, base - 118, 34, 92);
    ctx.fillStyle = '#ffd97a'; for (let i = 0; i < 4; i++) ctx.fillRect(sx + 184, base - 106 + i * 20, 18, 9);
    // dock cranes
    ctx.strokeStyle = 'rgba(255,217,122,0.95)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const cx of [W * 0.7 + shift * 0.5, W * 0.88 + shift * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(cx - 34, base); ctx.lineTo(cx - 20, base - 196);
      ctx.moveTo(cx + 34, base); ctx.lineTo(cx + 20, base - 196);
      ctx.moveTo(cx - 27, base - 98); ctx.lineTo(cx + 27, base - 98);
      ctx.moveTo(cx + 20, base - 196); ctx.lineTo(cx - 168, base - 196);
      ctx.moveTo(cx - 20, base - 196); ctx.lineTo(cx + 58, base - 196);
      ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 128, base - 196); ctx.lineTo(cx - 128, base - 122); ctx.stroke();
      ctx.fillStyle = '#ff5d73'; ctx.fillRect(cx - 156, base - 122, 56, 30);
      ctx.fillStyle = 'rgba(255,217,122,0.95)'; ctx.beginPath(); ctx.arc(cx, base - 210, 8, 0, 7); ctx.fill();
      ctx.lineWidth = 8;
    }
  }
  ctx.restore();
}
// Per-track weather over the whole frame (deterministic: stable screenshots).
export function drawWeather(ctx, track, time, speedPct = 0) {
  const kind = track.weather; if (!kind) return;
  ctx.save();
  if (kind === 'snow' || kind === 'petals') {
    for (let i = 0; i < 130; i++) {
      const fall = kind === 'snow' ? 62 : 44;
      const x = ((i * 173 + time * (26 + speedPct * 130) + Math.sin(time * 1.7 + i) * 30) % (W + 60) + W + 60) % (W + 60) - 30;
      const y = ((i * 97 + time * fall * (0.6 + (i % 5) * 0.16)) % (H + 30) + H + 30) % (H + 30) - 15;
      if (kind === 'snow') {
        ctx.fillStyle = `rgba(255,255,255,${0.45 + (i % 4) * 0.14})`;
        ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 4), 0, 7); ctx.fill();
      } else {
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * 2 + i);
        ctx.fillStyle = i % 3 ? 'rgba(255,160,200,0.85)' : 'rgba(255,205,226,0.9)';
        ctx.beginPath(); ctx.ellipse(0, 0, 7, 4, 0, 0, 7); ctx.fill(); ctx.restore();
      }
    }
  } else if (kind === 'rain') {
    ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = ((i * 149 - time * 260) % (W + 120) + W + 120) % (W + 120) - 60;
      const y = ((i * 89 + time * 880) % (H + 60) + H + 60) % (H + 60) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 7 - speedPct * 9, y + 26);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(160,200,240,0.10)'; ctx.fillRect(0, H * 0.62, W, H * 0.38);
  } else if (kind === 'embers' || kind === 'dust') {
    for (let i = 0; i < 110; i++) {
      const rise = kind === 'embers' ? -1 : 0.25;
      const x = ((i * 191 + time * (90 + speedPct * 220)) % (W + 60) + W + 60) % (W + 60) - 30;
      const y = ((i * 113 + time * 70 * rise + Math.sin(time * 3 + i) * 16) % (H + 30) + H + 30) % (H + 30) - 15;
      ctx.fillStyle = kind === 'embers'
        ? (i % 3 ? 'rgba(255,154,60,0.9)' : 'rgba(255,217,122,0.95)')
        : 'rgba(255,180,120,0.4)';
      ctx.beginPath(); ctx.arc(x, y, kind === 'embers' ? 1.8 + (i % 3) : 2.4 + (i % 4), 0, 7); ctx.fill();
    }
  } else if (kind === 'aurora') {
    for (let i = 0; i < 70; i++) {
      const x = ((i * 211 + time * (18 + speedPct * 90)) % (W + 40) + W + 40) % (W + 40) - 20;
      const y = (i * 67) % 330 + Math.sin(time * 1.4 + i) * 12;
      ctx.fillStyle = i % 4 ? 'rgba(53,240,208,0.55)' : 'rgba(255,143,181,0.6)';
      ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
function drawSprite(ctx, kind, x, y, scale, track, time) {
  const s = scale;
  if (s <= 0.02) return;
  ctx.save(); ctx.translate(x, y);
  if (kind === 'pine' || kind === 'sakura' || kind === 'ember') {
    const hgt = 260 * s;
    ctx.fillStyle = '#5a3a24'; ctx.fillRect(-7 * s, -hgt * 0.32, 14 * s, hgt * 0.32);
    const cols = kind === 'pine' ? ['#14624a', '#1a7d5c', '#22a06f']
      : kind === 'sakura' ? ['#e87aa8', '#f49ac0', '#ffc2d9'] : ['#2e222b', '#453040', '#ff7a3c'];
    for (let i = 0; i < 3; i++) {
      const wdt = (150 - i * 36) * s, yy = -hgt * (0.28 + i * 0.24);
      ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.moveTo(-wdt / 2, yy); ctx.lineTo(0, yy - hgt * 0.34); ctx.lineTo(wdt / 2, yy); ctx.closePath(); ctx.fill();
    }
    if (kind === 'sakura') { ctx.fillStyle = 'rgba(255,220,235,0.9)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(Math.sin(i * 2.4 + time) * 55 * s, -hgt * (0.5 + (i % 3) * 0.16), 7 * s, 0, 7); ctx.fill(); } }
    if (kind === 'ember') { ctx.fillStyle = '#ffb35c'; ctx.beginPath(); ctx.arc(0, -hgt * 0.96, 9 * s, 0, 7); ctx.fill(); }
  } else if (kind === 'cactus') {
    const hgt = 220 * s;
    ctx.fillStyle = '#1e8a5a';
    ctx.beginPath(); ctx.roundRect(-16 * s, -hgt, 32 * s, hgt, 16 * s); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-58 * s, -hgt * 0.72, 20 * s, hgt * 0.4, 10 * s); ctx.fill();
    ctx.beginPath(); ctx.roundRect(38 * s, -hgt * 0.85, 20 * s, hgt * 0.46, 10 * s); ctx.fill();
    ctx.fillStyle = '#ff6fa5'; ctx.beginPath(); ctx.arc(0, -hgt - 4 * s, 11 * s, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(125,249,255,0.85)'; ctx.fillRect(-16 * s, -hgt * 0.55, 32 * s, 5 * s);
  } else if (kind === 'frostpine') {
    const hgt = 280 * s;
    ctx.fillStyle = '#3d2c22'; ctx.fillRect(-7 * s, -hgt * 0.3, 14 * s, hgt * 0.3);
    const cols = ['#175d6e', '#1f7d8c', '#eafcff'];
    for (let i = 0; i < 3; i++) {
      const wdt = (156 - i * 38) * s, yy = -hgt * (0.26 + i * 0.24);
      ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.moveTo(-wdt / 2, yy); ctx.lineTo(0, yy - hgt * 0.34); ctx.lineTo(wdt / 2, yy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(Math.sin(i * 2.9) * 58 * s, -hgt * (0.4 + (i % 4) * 0.15), 6 * s, 0, 7); ctx.fill(); }
  } else if (kind === 'lamp') {
    const hgt = 300 * s;
    ctx.fillStyle = '#1c2438'; ctx.fillRect(-6 * s, -hgt, 12 * s, hgt);
    ctx.fillRect(-6 * s, -hgt, 74 * s, 10 * s);
    const glow = ctx.createRadialGradient(66 * s, -hgt + 16 * s, 2, 66 * s, -hgt + 16 * s, 74 * s);
    glow.addColorStop(0, 'rgba(255,233,168,0.95)'); glow.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(66 * s, -hgt + 16 * s, 74 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(66 * s, -hgt + 16 * s, 13 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5d73'; ctx.fillRect(-34 * s, -64 * s, 68 * s, 64 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `900 ${Math.max(8, 30 * s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('⚓', 0, -22 * s);
  } else if (kind === 'banner' || kind === 'arch') {
    const wdt = 1150 * s, hgt = 330 * s;
    ctx.fillStyle = '#20263a';
    ctx.fillRect(-wdt / 2, -hgt, 16 * s, hgt); ctx.fillRect(wdt / 2 - 16 * s, -hgt, 16 * s, hgt);
    const grad = ctx.createLinearGradient(-wdt / 2, 0, wdt / 2, 0);
    grad.addColorStop(0, track.accent); grad.addColorStop(0.5, '#ff5d73'); grad.addColorStop(1, '#ffd97a');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.roundRect(-wdt / 2, -hgt - 62 * s, wdt, 66 * s, 12 * s); ctx.fill();
    ctx.fillStyle = '#141a2e'; ctx.font = `900 ${Math.max(9, 40 * s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(kind === 'arch' ? '★ AURORA APEX ★' : track.name.toUpperCase(), 0, -hgt - 28 * s);
    // pennant flags
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = ['#ff5d73', '#ffd97a', '#35f0d0', '#8e7bff'][i % 4];
      const fx = -wdt / 2 + (i + 0.5) * wdt / 9;
      ctx.beginPath(); ctx.moveTo(fx - 16 * s, -hgt + 4 * s); ctx.lineTo(fx + 16 * s, -hgt + 4 * s); ctx.lineTo(fx, -hgt + 42 * s); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'stand') {
    const wdt = 560 * s, hgt = 250 * s;
    ctx.fillStyle = '#2a3350'; ctx.fillRect(-wdt / 2, -hgt, wdt, hgt);
    ctx.fillStyle = track.accent; ctx.fillRect(-wdt / 2, -hgt - 26 * s, wdt, 28 * s);
    for (let row = 0; row < 5; row++) for (let i = 0; i < 22; i++) {
      ctx.fillStyle = ['#ffd97a', '#ff8fb5', '#7df9ff', '#ffffff', '#ffb35c'][(i + row * 3) % 5];
      const bob = Math.sin(time * 6 + i * 1.7 + row) * 3 * s;
      ctx.beginPath(); ctx.arc(-wdt / 2 + (i + 0.5) * wdt / 22, -hgt + 34 * s + row * 42 * s + bob, 9 * s, 0, 7); ctx.fill();
    }
  } else if (kind === 'balloon') {
    const bob = Math.sin(time * 1.4 + x * 0.01) * 14 * s, hgt = 430 * s + bob;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -hgt + 90 * s); ctx.stroke();
    const cols = ['#ff5d73', '#ffd97a', '#35f0d0'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.ellipse(0, -hgt, (74 - i * 24) * s, 92 * s, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#5a3a24'; ctx.fillRect(-20 * s, -hgt + 96 * s, 40 * s, 28 * s);
  }
  ctx.restore();
}
export function drawKart(ctx, x, y, scale, color, trim, opts = {}) {
  const s = scale, w = 190 * s, h = 150 * s;
  ctx.save(); ctx.translate(x, y);
  if (opts.ghost) { ctx.globalAlpha = 0.48; ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 26 * s; }
  if (opts.spin) ctx.rotate(Math.sin(opts.spin * 14) * 0.5);
  if (opts.drift) ctx.rotate(opts.drift * 0.16);
  const squash = opts.shrink ? 0.62 : 1; ctx.scale(1, squash);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2 * s, w * 0.58, 16 * s, 0, 0, 7); ctx.fill();
  // exhaust flames
  if (opts.boost) {
    for (const ex of [-0.3, 0.3]) {
      const fl = (46 + Math.random() * 40) * s;
      const fg = ctx.createLinearGradient(0, -26 * s, 0, -26 * s + fl);
      fg.addColorStop(0, '#fff3c4'); fg.addColorStop(0.4, '#ffb35c'); fg.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = fg; ctx.beginPath();
      ctx.moveTo(ex * w - 13 * s, -24 * s); ctx.lineTo(ex * w + 13 * s, -24 * s); ctx.lineTo(ex * w, -24 * s + fl); ctx.closePath(); ctx.fill();
    }
  }
  // wheels
  for (const [wx, wy, wr] of [[-0.52, -30, 34], [0.52, -30, 34], [-0.44, -72, 24], [0.44, -72, 24]]) {
    ctx.fillStyle = '#171a24'; ctx.beginPath(); ctx.arc(wx * w, wy * s, wr * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#39415c'; ctx.beginPath(); ctx.arc(wx * w, wy * s, wr * 0.55 * s, 0, 7); ctx.fill();
    ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(wx * w, wy * s, wr * 0.24 * s, 0, 7); ctx.fill();
  }
  // body
  const bg = ctx.createLinearGradient(0, -h, 0, 0);
  bg.addColorStop(0, color); bg.addColorStop(1, shade(color, -45));
  ctx.fillStyle = bg; ctx.beginPath();
  ctx.moveTo(-w * 0.5, -18 * s); ctx.quadraticCurveTo(-w * 0.52, -78 * s, -w * 0.3, -92 * s);
  ctx.lineTo(w * 0.3, -92 * s); ctx.quadraticCurveTo(w * 0.52, -78 * s, w * 0.5, -18 * s);
  ctx.quadraticCurveTo(0, 2 * s, -w * 0.5, -18 * s); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath();
  ctx.ellipse(-w * 0.22, -80 * s, w * 0.2, 11 * s, -0.25, 0, 7); ctx.fill();
  // rear wing
  ctx.fillStyle = shade(color, -30); ctx.beginPath(); ctx.roundRect(-w * 0.56, -128 * s, w * 1.12, 20 * s, 8 * s); ctx.fill();
  ctx.fillStyle = trim; ctx.beginPath(); ctx.roundRect(-w * 0.56, -128 * s, w * 1.12, 7 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#20263a'; ctx.fillRect(-w * 0.34, -112 * s, 10 * s, 26 * s); ctx.fillRect(w * 0.34 - 10 * s, -112 * s, 10 * s, 26 * s);
  // seat + driver
  ctx.fillStyle = '#20263a'; ctx.beginPath(); ctx.roundRect(-w * 0.24, -104 * s, w * 0.48, 44 * s, 14 * s); ctx.fill();
  ctx.fillStyle = trim; ctx.beginPath(); ctx.roundRect(-w * 0.2, -108 * s, w * 0.4, 34 * s, 12 * s); ctx.fill(); // suit
  // helmet
  const hg = ctx.createRadialGradient(-12 * s, -142 * s, 6 * s, 0, -128 * s, 46 * s);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.35, color); hg.addColorStop(1, shade(color, -50));
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -128 * s, 40 * s, 0, 7); ctx.fill();
  ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(0, -128 * s, 40 * s, Math.PI * 1.08, Math.PI * 1.42); ctx.lineTo(0, -128 * s); ctx.fill();
  ctx.fillStyle = '#141a2e'; ctx.beginPath(); ctx.roundRect(-30 * s, -140 * s, 60 * s, 17 * s, 8 * s); ctx.fill(); // visor
  ctx.fillStyle = 'rgba(160,230,255,0.85)'; ctx.beginPath(); ctx.roundRect(-26 * s, -138 * s, 24 * s, 6 * s, 3 * s); ctx.fill();
  // number plate + tail lights
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(-24 * s, -62 * s, 48 * s, 34 * s, 7 * s); ctx.fill();
  ctx.fillStyle = '#141a2e'; ctx.font = `900 ${Math.max(8, 26 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(opts.number ?? 1), 0, -44 * s);
  ctx.fillStyle = '#ff3b57';
  ctx.beginPath(); ctx.roundRect(-w * 0.46, -58 * s, 30 * s, 11 * s, 5 * s); ctx.fill();
  ctx.beginPath(); ctx.roundRect(w * 0.46 - 30 * s, -58 * s, 30 * s, 11 * s, 5 * s); ctx.fill();
  if (opts.star) {
    ctx.strokeStyle = 'rgba(53,240,208,0.9)'; ctx.lineWidth = Math.max(2, 5 * s);
    ctx.beginPath(); ctx.arc(0, -78 * s, w * 0.66, 0, 7); ctx.stroke();
  }
  if (opts.shield) {
    ctx.fillStyle = 'rgba(125,249,255,0.20)'; ctx.strokeStyle = 'rgba(125,249,255,0.85)';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.beginPath(); ctx.arc(0, -78 * s, w * 0.64, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (opts.frozen) {
    ctx.fillStyle = 'rgba(190,240,255,0.55)'; ctx.beginPath(); ctx.roundRect(-w * 0.58, -168 * s, w * 1.16, 168 * s, 18 * s); ctx.fill();
  }
  ctx.restore();
  if (opts.name && scale > 0.32) {
    ctx.save(); ctx.font = `800 ${Math.max(11, 17 * Math.min(1.4, scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.name).width + 18;
    ctx.fillStyle = 'rgba(10,14,30,0.72)'; ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 205 * s, tw, 26, 13); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(opts.name, x, y - 205 * s + 14);
    ctx.restore();
  }
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
function drawItemBox(ctx, x, y, scale, time, taken) {
  if (taken > 0 || scale < 0.05) return;
  const s = 74 * scale, bob = Math.sin(time * 3.2 + x * 0.02) * 10 * scale;
  ctx.save(); ctx.translate(x, y - 74 * scale + bob); ctx.rotate(Math.sin(time * 2 + x) * 0.12);
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(125,249,255,0.95)'); g.addColorStop(0.5, 'rgba(142,123,255,0.9)'); g.addColorStop(1, 'rgba(255,111,181,0.95)');
  ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 26 * scale;
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, 14 * scale); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1.5, 4 * scale); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 ${Math.max(10, 46 * scale)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 3 * scale);
  ctx.restore();
}
function drawTrap(ctx, x, y, scale, time) {
  if (scale < 0.05) return;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 44 * scale, 9 * scale, 0, 0, 7); ctx.fill();
  ctx.rotate(time * 2.4);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 ? '#ff6fa5' : '#e84d8a';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13 * scale, -16 * scale); ctx.lineTo(52 * scale, 0); ctx.lineTo(13 * scale, 16 * scale); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(0, 0, 17 * scale, 0, 7); ctx.fill();
  ctx.restore();
}

export function renderRace(ctx, race, view) {
  const { track } = race, td = track.trackDef, segs = track.segments, N = segs.length;
  const baseSeg = findSegment(track, race.position);
  const basePct = (race.position % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(track, race.position + CAM_H * CAM_DEPTH);
  const playerPct = ((race.position + CAM_H * CAM_DEPTH) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  const shakeX = race.shake > 0 ? (Math.random() - 0.5) * 14 * race.shake : 0;
  const shakeY = race.shake > 0 ? (Math.random() - 0.5) * 10 * race.shake : 0;
  ctx.save(); ctx.translate(shakeX, shakeY);
  drawSky(ctx, td, view.skyOffset, view.time);
  let maxY = H, x = 0, dx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segs[(baseSeg.index + n) % N];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2);
    seg.clip = maxY;
    const camZ = race.position - (seg.looped ? track.length : 0);
    project(seg.p1, race.playerX * ROAD_W - x, playerY + CAM_H, camZ, CAM_DEPTH);
    project(seg.p2, race.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, CAM_DEPTH);
    x += dx; dx += seg.curve;
    seg.p1.world.x = 0; seg.p2.world.x = 0;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawn.push(seg);
    const c = seg.color;
    const r1 = seg.p1.screen.w / 7, r2 = seg.p2.screen.w / 7;
    const l1 = seg.p1.screen.w / 28, l2 = seg.p2.screen.w / 28;
    // ground with checker mowing stripes
    ctx.fillStyle = c ? td.groundA : td.groundB;
    ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    poly(ctx, seg.p1.screen.x - seg.p1.screen.w - r1, seg.p1.screen.y, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y,
      seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w - r2, seg.p2.screen.y, c ? td.rumbleA : td.rumbleB);
    poly(ctx, seg.p1.screen.x + seg.p1.screen.w + r1, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
      seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x + seg.p2.screen.w + r2, seg.p2.screen.y, c ? td.rumbleA : td.rumbleB);
    poly(ctx, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
      seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, c ? td.road : td.roadAlt);
    if (c) {
      for (const laneX of [-0.34, 0.34]) {
        poly(ctx, seg.p1.screen.x + laneX * seg.p1.screen.w - l1 / 2, seg.p1.screen.y,
          seg.p1.screen.x + laneX * seg.p1.screen.w + l1 / 2, seg.p1.screen.y,
          seg.p2.screen.x + laneX * seg.p2.screen.w + l2 / 2, seg.p2.screen.y,
          seg.p2.screen.x + laneX * seg.p2.screen.w - l2 / 2, seg.p2.screen.y, td.lane);
      }
      // glowing edge lines
      poly(ctx, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y, seg.p1.screen.x - seg.p1.screen.w + l1, seg.p1.screen.y,
        seg.p2.screen.x - seg.p2.screen.w + l2, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, td.accent);
      poly(ctx, seg.p1.screen.x + seg.p1.screen.w - l1, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
        seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x + seg.p2.screen.w - l2, seg.p2.screen.y, td.accent);
    }
    if (seg.finish) {
      // checkered finish band across the road
      const cols = 10;
      for (let i = 0; i < cols; i++) for (let r = 0; r < 2; r++) {
        ctx.fillStyle = (i + r) % 2 ? '#141a2e' : '#ffffff';
        const fx1 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w) * i / cols;
        const fx2 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w) * i / cols;
        const fw1 = 2 * seg.p1.screen.w / cols, fw2 = 2 * seg.p2.screen.w / cols;
        const fy1 = lerp(seg.p1.screen.y, seg.p2.screen.y, r / 2), fy2 = lerp(seg.p1.screen.y, seg.p2.screen.y, (r + 1) / 2);
        poly(ctx, lerp(fx1, fx2, r / 2), fy1, lerp(fx1, fx2, r / 2) + lerp(fw1, fw2, r / 2), fy1,
          lerp(fx1, fx2, (r + 1) / 2) + lerp(fw1, fw2, (r + 1) / 2), fy2, lerp(fx1, fx2, (r + 1) / 2), fy2, ctx.fillStyle);
      }
    }
    maxY = seg.p1.screen.y;
  }
  // Sprites, boxes, traps, rival karts — far to near.
  const kartBySeg = new Map();
  for (const r of race.racers) {
    if (r.isPlayer) continue;
    const rz = ((r.z % track.length) + track.length) % track.length;
    const idx = Math.floor(rz / SEG_LEN) % N;
    if (!kartBySeg.has(idx)) kartBySeg.set(idx, []);
    kartBySeg.get(idx).push(r);
  }
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    for (const sp of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const sx = seg.p1.screen.x + scale * sp.offset * ROAD_W * W / 2;
      drawSprite(ctx, sp.kind, sx, seg.p1.screen.y, scale * 850 * sp.scale, td, view.time);
    }
    for (const box of seg.boxes) {
      const scale = seg.p1.screen.scale;
      drawItemBox(ctx, seg.p1.screen.x + scale * box.offset * ROAD_W * W / 2, seg.p1.screen.y, scale * 2700, view.time, box.taken);
    }
    for (const trap of seg.traps) {
      if (trap.life <= 0) continue;
      const scale = seg.p1.screen.scale;
      drawTrap(ctx, seg.p1.screen.x + scale * trap.offset * ROAD_W * W / 2, seg.p1.screen.y, scale * 2000, view.time);
    }
    const rivals = kartBySeg.get(seg.index) || [];
    for (const r of rivals) {
      const pct = (((r.z % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
      const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
      const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + scale * r.offset * ROAD_W * W / 2;
      const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
      if (sy > seg.clip + 4 && scale < 0.004) continue;
      drawKart(ctx, sx, sy, scale * 1250, r.color, '#ffffff', {
        number: r.grid + 1, name: r.name, spin: r.spin > 0 ? r.spin : 0,
        shrink: r.shrink > 0, frozen: r.frozen > 0, shield: r.shield > 0, star: r.starT > 0,
        boost: r.boostFxT > 0 || r.speed > MAX_SPEED * 0.98,
      });
      if (r.itemIcon && r.itemPopT > 0 && scale * 1250 > 0.16) {
        const item = itemById(r.itemIcon), ks = scale * 1250;
        const pop = 1 + Math.max(0, r.itemPopT - 1.35) * 1.1;
        const bx = sx + 74 * ks, by = sy - 236 * ks;
        ctx.save(); ctx.globalAlpha = Math.min(1, r.itemPopT * 1.6);
        ctx.fillStyle = 'rgba(10,14,32,0.88)'; ctx.strokeStyle = item.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bx, by, 27 * pop, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx - 12, by + 22 * pop); ctx.lineTo(sx + 26 * ks, sy - 178 * ks); ctx.lineTo(bx + 8, by + 24 * pop); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = `900 ${Math.round(30 * pop)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, bx, by + 2);
        ctx.restore();
      }
    }
    if (race.mode === 'timetrial' && race.ghost.pos) {
      const gz = race.ghost.pos.z, gIdx = Math.floor(gz / SEG_LEN) % N;
      if (gIdx === seg.index) {
        const pct = (((gz % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
        const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
        const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + scale * race.ghost.pos.offset * ROAD_W * W / 2;
        const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
        if (scale * 1250 > 0.05) drawKart(ctx, sx, sy, scale * 1250, '#7df9ff', '#ffffff', { number: 'G', name: '👻 GHOST', ghost: true, boost: true });
      }
    }
    if (seg.fog > 0.02) {
      ctx.fillStyle = td.fog; ctx.globalAlpha = seg.fog * 0.85;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
      ctx.globalAlpha = 1;
    }
  }
  // Rival seeker orbs in flight, with trails.
  for (const pr of race.projectiles || []) {
    const dz = pr.dist - race.player.dist;
    if (dz < -SEG_LEN * 2 || dz > SEG_LEN * 90) continue;
    const scale = CAM_DEPTH / Math.max(1, Math.abs(dz) + SEG_LEN * 4) * 900;
    const sx = W / 2 + (pr.offset - race.playerX) * scale * 2.2, sy = H * 0.62 - Math.max(0, dz) * 0.012;
    ctx.save(); ctx.strokeStyle = 'rgba(142,123,255,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy + 44); ctx.quadraticCurveTo(sx + 16, sy + 22, sx, sy); ctx.stroke();
    ctx.fillStyle = '#8e7bff'; ctx.shadowColor = '#8e7bff'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(7, scale * 0.055), 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('◎', sx, sy);
    ctx.restore();
  }
  // Player seeker orb in flight.
  if (race.seeker) {
    const s = race.seeker, dz = ((s.z - race.position) % track.length + track.length) % track.length;
    const scale = CAM_DEPTH / Math.max(1, dz) * 900;
    const sx = W / 2 + (s.offset - race.playerX) * scale * 2.2, sy = H * 0.62 - dz * 0.012;
    ctx.fillStyle = '#8e7bff'; ctx.shadowColor = '#8e7bff'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(6, scale * 0.05), 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  // Player kart, big and centre-frame, bouncing with speed.
  const bounce = Math.sin(view.time * 22) * (race.speed / MAX_SPEED) * 3;
  const px = W / 2 + (view.steerVisual || 0) * 26, py = H - 26 + bounce;
  drawKart(ctx, px, py, 1.28, race.kartDef.color, race.kartDef.trim, {
    number: 1, boost: race.boostT > 0, drift: race.drift ? race.driftDir : 0,
    star: race.star > 0, shield: race.shield > 0,
  });
  // Drift sparks / speed lines.
  if (race.drift) {
    const cols = race.driftCharge > 1.6 ? '#ff9a3c' : race.driftCharge > 0.7 ? '#35c8f0' : '#ffffff';
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = cols; ctx.globalAlpha = 0.5 + Math.random() * 0.5;
      const sx = px + (Math.random() - 0.5) * 240, sy = py - Math.random() * 30;
      ctx.fillRect(sx, sy, 4 + Math.random() * 8, 3);
    }
    ctx.globalAlpha = 1;
  }
  if (race.boostT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r1 = 320 + Math.random() * 220;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.6);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 90), H / 2 + Math.sin(a) * (r1 + 90) * 0.6);
      ctx.stroke();
    }
  }
  drawWeather(ctx, td, view.time, race.speed / MAX_SPEED);
  ctx.restore();
  drawHUD(ctx, race, view);
}
function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(10,14,32,0.68)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
}
export function drawHUD(ctx, race, view) {
  const pos = standings(race).findIndex(r => r.isPlayer) + 1;
  const td = race.track.trackDef;
  ctx.save(); ctx.textBaseline = 'middle';
  // Top-left: LAP + track name.
  panel(ctx, 22, 20, 340, 104);
  ctx.fillStyle = td.accent; ctx.font = '900 30px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(race.lap, race.laps)}/${race.laps}`, 42, 52);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(race.mode === 'timetrial' ? `⏱ ${td.name}` : td.name, 42, 88);
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(td.weatherLabel || '', 42, 108);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`TIME ${fmtTime(race.time)}`, 344, 52);
  ctx.fillText(`BEST ${fmtTime(race.bestLap)}`, 344, 88);
  ctx.textAlign = 'left';
  // Top-right: position huge — or, in time trial, the live ghost delta.
  panel(ctx, W - 252, 20, 230, 110);
  ctx.textAlign = 'center';
  if (race.mode === 'timetrial') {
    const d = race.ghost.delta;
    ctx.fillStyle = d == null ? '#ffffff' : d >= 0 ? '#7ee85a' : '#ff8fa3';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText(d == null ? '👻 --' : `${d >= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`, W - 137, 62);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(race.ghost.bestTime ? `vs ghost · best ${fmtTime(race.ghost.bestTime)}` : 'set a lap to summon your ghost', W - 137, 102);
  } else {
    ctx.fillStyle = pos === 1 ? '#ffd97a' : '#ffffff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(`${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, W - 137, 66);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('of 12 racers', W - 137, 108);
  }
  // Item slot, top-centre.
  panel(ctx, W / 2 - 118, 20, 236, 96);
  ctx.textAlign = 'center';
  if (race.item) {
    const item = itemById(race.item);
    const shown = race.roulette > 0 ? ['☀', '★', '⚡', '◉', '❄'][Math.floor(view.time * 14) % 5] : item.icon;
    ctx.fillStyle = item.color; ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(shown, W / 2, 56);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(race.roulette > 0 ? 'ITEM…' : `${item.name}${race.itemCount > 1 ? ` ×${race.itemCount}` : ''}`, W / 2, 94);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText('?', W / 2, 56);
    ctx.font = '700 17px system-ui, sans-serif'; ctx.fillText('grab an item box!', W / 2, 94);
  }
  // Speedometer bottom-right.
  const kmh = Math.round(race.speed / MAX_SPEED * 198);
  panel(ctx, W - 262, H - 132, 240, 110);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px system-ui, sans-serif'; ctx.fillText(String(kmh), W - 162, H - 88);
  ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = td.accent;
  ctx.fillText('km/h', W - 78, H - 74);
  // boost / drift meter
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.roundRect(W - 242, H - 48, 200, 14, 7); ctx.fill();
  const meter = race.boostT > 0 ? 1 : clamp(race.driftCharge / 1.6, 0, 1);
  ctx.fillStyle = race.boostT > 0 ? '#ffb35c' : race.driftCharge > 0.7 ? '#35c8f0' : '#ffffff';
  if (meter > 0) { ctx.beginPath(); ctx.roundRect(W - 242, H - 48, 200 * meter, 14, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(race.boostT > 0 ? 'TURBO!' : race.drift ? 'DRIFT BOOST CHARGING…' : 'hold SHIFT in corners to drift', W - 142, H - 62 + 44);
  // Minimap bottom-left: track outline from segment curves.
  panel(ctx, 22, H - 212, 220, 190);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('TRACK MAP', 40, H - 188);
  const pts = minimapPoints(race.track);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => { const mx = 42 + x * 180, my = H - 168 + y * 128; i === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my); });
  ctx.closePath(); ctx.stroke();
  for (const r of race.racers) {
    const f = (((r.z % race.track.length) + race.track.length) % race.track.length) / race.track.length;
    const [x, y] = pts[Math.floor(f * pts.length) % pts.length];
    ctx.fillStyle = r.isPlayer ? '#ffffff' : r.color;
    ctx.beginPath(); ctx.arc(42 + x * 180, H - 168 + y * 128, r.isPlayer ? 7 : 4.5, 0, 7); ctx.fill();
    if (r.isPlayer) { ctx.strokeStyle = '#ff5d73'; ctx.lineWidth = 3; ctx.stroke(); }
  }
  // Leader ticker under lap panel — or lap-by-lap times in time trial.
  if (race.mode === 'timetrial') {
    panel(ctx, 22, 136, 340, 128);
    ctx.font = '800 20px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillStyle = '#7df9ff'; ctx.fillText('⏱ TIME TRIAL — SOLO vs CLOCK', 42, 164);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`LAST LAP   ${fmtTime(race.lastLap)}`, 42, 198);
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(`BEST LAP   ${fmtTime(race.bestLap)}`, 42, 230);
  }
  const board = race.mode === 'timetrial' ? [] : standings(race).slice(0, 4);
  if (board.length) panel(ctx, 22, 136, 340, 34 + board.length * 30);
  ctx.font = '700 19px system-ui, sans-serif'; ctx.textAlign = 'left';
  board.forEach((r, i) => {
    ctx.fillStyle = r.isPlayer ? '#ffd97a' : '#ffffff';
    ctx.fillText(`${i + 1}. ${r.name}${r.finished ? ' 🏁' : ''}`, 42, 166 + i * 30);
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(330, 166 + i * 30, 8, 0, 7); ctx.fill();
  });
  // Centre message / countdown.
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,32,0.45)'; ctx.beginPath(); ctx.arc(W / 2, H * 0.4, 96, 0, 7); ctx.fill();
    ctx.strokeStyle = td.accent; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 110px system-ui, sans-serif';
    ctx.fillText(n >= 4 ? 'READY' : String(n), W / 2, H * 0.4 + 4);
    if (n >= 4) { ctx.font = '900 44px system-ui, sans-serif'; }
    ctx.font = '800 26px system-ui, sans-serif'; ctx.fillStyle = '#ffd97a';
    ctx.fillText('Hold ↑ / W to launch!', W / 2, H * 0.4 + 138);
  } else if (race.messageT > 0 && race.message) {
    ctx.textAlign = 'center';
    ctx.font = '900 62px system-ui, sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,14,32,0.8)';
    ctx.strokeText(race.message, W / 2, H * 0.3);
    ctx.fillStyle = race.message === 'GO!' ? '#7ee85a' : '#ffd97a';
    ctx.fillText(race.message, W / 2, H * 0.3);
  }
  if (race.star > 0) banner(ctx, '★ AURORA STAR — INVINCIBLE ★', '#35f0d0');
  else if (race.shield > 0) banner(ctx, '◉ AEGIS BUBBLE ACTIVE', '#7df9ff');
  ctx.restore();
}
function banner(ctx, text, color) {
  ctx.textAlign = 'center'; ctx.font = '900 26px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 44;
  ctx.fillStyle = 'rgba(10,14,32,0.7)'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 132, w, 44, 22); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, W / 2, 155);
}
const minimapCache = new WeakMap();
function minimapPoints(track) {
  if (minimapCache.has(track)) return minimapCache.get(track);
  let x = 0, y = 0, angle = -Math.PI / 2; const raw = [];
  for (const seg of track.segments) {
    angle += seg.curve * 0.00155;
    x += Math.cos(angle); y += Math.sin(angle);
    raw.push([x, y]);
  }
  const endX = raw.at(-1)[0], endY = raw.at(-1)[1];
  raw.forEach((p, i) => { p[0] -= endX * i / raw.length; p[1] -= endY * i / raw.length; });
  const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pts = raw.map(([px, py]) => [(px - minX) / Math.max(1, maxX - minX), (py - minY) / Math.max(1, maxY - minY)]);
  minimapCache.set(track, pts);
  return pts;
}
