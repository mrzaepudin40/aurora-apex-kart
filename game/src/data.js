// AURORA APEX KART — original data: 6 tracks, 6 player karts, 12 racers, 9 items, 4 cups, time-trial ghost.
export const TRACKS = [
  { id:'aurora', name:'Aurora Coast', cup:'Dawn Cup', laps:3, difficulty:'★☆☆☆',
    desc:'Sunset shoreline, lighthouse hairpin, aurora ribbons overhead.',
    sky:['#1b2a6b','#7b3f98','#ff7e5f','#feb47b'], sun:'#ffd97a', far:'#3a2a6e', mid:'#274060',
    groundA:'#1f9d74', groundB:'#178a64', road:'#3d4457', roadAlt:'#454d63', rumbleA:'#ff5d73', rumbleB:'#fff3e2',
    lane:'#ffe9a8', sprite:'pine', accent:'#35f0d0', fog:'rgba(255,150,110,0.16)',
    weather:'aurora', weatherLabel:'Aurora ribbons', landmark:'lighthouse', layout:[[60,0,0],[50,2,10],[40,4,20],[50,-3,10],[60,0,-15],[45,-5,0],[40,5,25],[55,0,0],[50,3,-20],[45,-4,5],[60,0,0],[40,6,15]] },
  { id:'canyon', name:'Neon Canyon', cup:'Dawn Cup', laps:3, difficulty:'★★☆☆',
    desc:'Twilight desert gorge lit by lanterns and neon arches.',
    sky:['#12082e','#3b1054','#8e2a6b','#ff8c42'], sun:'#ffb35c', far:'#4a1e4d', mid:'#6e2a3c',
    groundA:'#c97b3f', groundB:'#b96a33', road:'#4a3a4d', roadAlt:'#54425a', rumbleA:'#ffcf4d', rumbleB:'#3b1054',
    lane:'#7df9ff', sprite:'cactus', accent:'#ff4dd8', fog:'rgba(255,120,80,0.14)',
    weather:'dust', weatherLabel:'Neon dust storm', landmark:'mesa', layout:[[55,0,5],[45,-4,15],[40,-6,-10],[55,0,0],[45,5,20],[40,6,-15],[60,0,-5],[45,-5,10],[50,4,0],[40,-3,-20],[55,0,10],[45,3,0]] },
  { id:'sakura', name:'Sakura Summit', cup:'Blossom Cup', laps:3, difficulty:'★★★☆',
    desc:'Cherry-blossom mountain switchbacks above a sea of clouds.',
    sky:['#274b8f','#5f7fc9','#f2a7c3','#ffe3ec'], sun:'#fff3c4', far:'#5a6fae', mid:'#7d8fc4',
    groundA:'#7ec850', groundB:'#6db844', road:'#565d75', roadAlt:'#606880', rumbleA:'#ff8fb5', rumbleB:'#ffffff',
    lane:'#ffffff', sprite:'sakura', accent:'#ff6fa5', fog:'rgba(255,200,220,0.18)',
    weather:'petals', weatherLabel:'Petal fall', landmark:'pagoda', layout:[[50,0,20],[40,6,30],[35,-7,10],[50,0,-25],[40,-6,15],[35,7,25],[55,0,-10],[40,5,-20],[45,-5,20],[40,6,0],[50,0,-15],[40,-4,10]] },
  { id:'volcano', name:'Ember Volcano', cup:'Blossom Cup', laps:3, difficulty:'★★★★',
    desc:'Lava fields, ash drifts and a caldera rim finale at night.',
    sky:['#0d0518','#2a0a2e','#6e1423','#e85d26'], sun:'#ff7a3c', far:'#38122b', mid:'#4d1a1a',
    groundA:'#3a2a33', groundB:'#33242c', road:'#2e2a38', roadAlt:'#373244', rumbleA:'#ff7a3c', rumbleB:'#ffd97a',
    lane:'#ffb35c', sprite:'ember', accent:'#ff9a3c', fog:'rgba(255,90,40,0.15)',
    weather:'embers', weatherLabel:'Ember rain', landmark:'caldera', layout:[[55,0,0],[45,5,15],[40,-6,-15],[50,0,20],[40,7,-10],[45,-7,10],[55,0,-20],[40,-5,25],[50,6,0],[40,-4,-15],[55,0,10],[45,4,-5]] },
  { id:'glacier', name:'Frostfall Glacier', cup:'Tempest Cup', laps:3, difficulty:'★★★☆',
    desc:'Snow squalls over a frozen lake, icefall hairpins, aurora overhead.',
    sky:['#071a33','#14406b','#3f8ea6','#cfeef2'], sun:'#eafcff', far:'#1d3a5f', mid:'#2c5a7a',
    groundA:'#dceef5', groundB:'#c3dde9', road:'#3c4a63', roadAlt:'#46566f', rumbleA:'#35c8f0', rumbleB:'#ffffff',
    lane:'#bfefff', sprite:'frostpine', accent:'#7df9ff', fog:'rgba(190,235,255,0.20)',
    weather:'snow', weatherLabel:'Snow squall', landmark:'icefall',
    layout:[[55,0,10],[45,5,20],[40,-6,5],[50,0,-20],[40,6,25],[45,-5,-10],[55,0,15],[40,-7,-15],[50,4,20],[45,-4,-20],[60,0,5],[40,5,-5]] },
  { id:'harbor', name:'Tempest Harbor', cup:'Tempest Cup', laps:3, difficulty:'★★★★',
    desc:'Rain-slick docks, container canyons and a crane-lit harbour finale.',
    sky:['#0a1226','#1d2f52','#3a5a7d','#e88ca0'], sun:'#ffd9c4', far:'#16263f', mid:'#24405c',
    groundA:'#2a4a56', groundB:'#23404b', road:'#2e3548', roadAlt:'#37405a', rumbleA:'#ffd97a', rumbleB:'#ff5d73',
    lane:'#ffe9a8', sprite:'lamp', accent:'#ffd97a', fog:'rgba(140,180,220,0.18)',
    weather:'rain', weatherLabel:'Harbour rain', landmark:'harbor',
    layout:[[60,0,0],[45,-5,15],[40,6,-10],[50,0,20],[40,-6,-20],[45,7,10],[55,0,-15],[40,5,25],[50,-4,-5],[40,6,-20],[55,0,10],[45,-5,0]] },
];
export const CUPS = [
  { name:'Dawn Cup', tracks:['aurora','canyon'], blurb:'Two golden-hour sprints to learn the drift.' },
  { name:'Blossom Cup', tracks:['sakura','volcano'], blurb:'Mountain switchbacks, then the caldera rim.' },
  { name:'Tempest Cup', tracks:['glacier','harbor'], blurb:'Snow squall, then rain-slick harbour docks.' },
  { name:'Aurora Grand Prix', tracks:['aurora','canyon','sakura','volcano','glacier','harbor'], blurb:'All six tracks. One champion. No mercy.' },
];
export const KARTS = [
  { id:'comet', name:'Comet GT', color:'#ff5d73', trim:'#ffd97a', speed:8, accel:7, handling:7, weight:6, blurb:'Balanced all-rounder with a brave top end.' },
  { id:'zephyr', name:'Zephyr S', color:'#35c8f0', trim:'#ffffff', speed:7, accel:9, handling:9, weight:4, blurb:'Feather-light cornering machine.' },
  { id:'rhino', name:'Rhino X', color:'#ffb35c', trim:'#3b2a1a', speed:9, accel:5, handling:5, weight:10, blurb:'A battering ram. Rivals move, or bounce.' },
  { id:'viper', name:'Viper RS', color:'#7ee85a', trim:'#123d1a', speed:10, accel:6, handling:6, weight:5, blurb:'Fastest kart on the grid. Hold on tight.' },
  { id:'sakura', name:'Petal R', color:'#ff8fb5', trim:'#fff0f6', speed:6, accel:10, handling:10, weight:3, blurb:'Drift royalty. Boosts charge in a blink.' },
  { id:'onyx', name:'Onyx V12', color:'#8e7bff', trim:'#1b1430', speed:9, accel:8, handling:6, weight:8, blurb:'Midnight muscle with launch control.' },
];
export const RACERS = [
  { name:'YOU', color:'#ff5d73', skill:1.0 },
  { name:'Nova', color:'#35c8f0', skill:0.985 }, { name:'Kaito', color:'#7ee85a', skill:0.975 },
  { name:'Mira', color:'#ff8fb5', skill:0.965 }, { name:'Dario', color:'#ffb35c', skill:0.955 },
  { name:'Sable', color:'#8e7bff', skill:0.945 }, { name:'Pico', color:'#ffe14d', skill:0.935 },
  { name:'Runa', color:'#35f0d0', skill:0.925 }, { name:'Otto', color:'#f07f35', skill:0.915 },
  { name:'Ivy', color:'#4dd87a', skill:0.905 }, { name:'Bram', color:'#c94d4d', skill:0.895 },
  { name:'Lumi', color:'#e8e8ff', skill:0.885 },
];
export const ITEMS = [
  { id:'boost', name:'Solar Boost', icon:'☀', color:'#ffd97a', desc:'Instant turbo burst with flame trail.' },
  { id:'triple', name:'Triple Boost', icon:'☀☀☀', color:'#ffb35c', desc:'Three stored turbo bursts.' },
  { id:'shield', name:'Aegis Bubble', icon:'◉', color:'#7df9ff', desc:'Blocks one hit, shatters traps.' },
  { id:'thorn', name:'Thorn Trap', icon:'✿', color:'#ff6fa5', desc:'Drop a spinning trap behind you.' },
  { id:'seeker', name:'Seeker Orb', icon:'◎', color:'#8e7bff', desc:'Homes to the kart ahead and spins it.' },
  { id:'magnet', name:'Magnet Core', icon:'🧲', color:'#ff5d73', desc:'Yanks you toward the leader at speed.' },
  { id:'frost', name:'Frost Wave', icon:'❄', color:'#bfefff', desc:'Freezes every rival ahead briefly.' },
  { id:'star', name:'Aurora Star', icon:'★', color:'#35f0d0', desc:'Invincible, faster, rivals bounce off.' },
  { id:'bolt', name:'Storm Bolt', icon:'⚡', color:'#ffe14d', desc:'Lightning shrinks the whole field.' },
];
export const itemById = id => ITEMS.find(i => i.id === id);
export function rollItem(position, rng = Math.random) {
  // Rubber-band table: leaders get defence, tail-enders get fireworks.
  const table = position <= 2 ? ['thorn','shield','boost','thorn','shield']
    : position <= 5 ? ['boost','seeker','shield','thorn','triple','frost']
    : position <= 8 ? ['triple','seeker','magnet','frost','boost','star']
    : ['star','bolt','magnet','triple','seeker','frost'];
  return table[Math.floor(rng() * table.length)];
}
