// Painted backdrop for each world, drawn in code (SVG + CSS), so nothing loads from other sites.
// Scenes keep their detail near the top and bottom edges and stay dark in the middle,
// so the glowing bottles always read clearly.

const W = 400;
const H = 800;

// Small seeded random so a world's scene looks the same every time.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stars(r, n, maxY, opacity = 0.8) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (r() * W).toFixed(1);
    const y = (r() * maxY).toFixed(1);
    const rad = (0.6 + r() * 1.3).toFixed(2);
    s += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#fff" opacity="${(opacity * (0.4 + r() * 0.6)).toFixed(2)}"/>`;
  }
  return s;
}

function pineRow(r, baseY, count, minH, maxH, fill) {
  let s = '';
  const step = W / count;
  for (let i = -1; i <= count; i++) {
    const cx = i * step + r() * step * 0.6;
    const h = minH + r() * (maxH - minH);
    const w = h * 0.42;
    s += `<polygon points="${cx},${baseY - h} ${cx - w / 2},${baseY} ${cx + w / 2},${baseY}" fill="${fill}"/>`;
    s += `<polygon points="${cx},${baseY - h * 0.75} ${cx - w * 0.62},${baseY - h * 0.22} ${cx + w * 0.62},${baseY - h * 0.22}" fill="${fill}"/>`;
  }
  return s + `<rect x="0" y="${baseY - 1}" width="${W}" height="${H - baseY + 1}" fill="${fill}"/>`;
}

const SCENES = [
  // 0 Mystic Forest
  (r) => `
    <defs>
      <linearGradient id="sky0" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0c231d"/><stop offset=".55" stop-color="#16392f"/><stop offset="1" stop-color="#2a5a45"/>
      </linearGradient>
      <radialGradient id="moon0" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#f4ffe0" stop-opacity=".95"/><stop offset=".25" stop-color="#d8f5c0" stop-opacity=".5"/><stop offset="1" stop-color="#d8f5c0" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky0)"/>
    ${stars(r, 30, 260, 0.6)}
    <circle cx="300" cy="120" r="110" fill="url(#moon0)"/>
    <circle cx="300" cy="120" r="30" fill="#f2ffe2" opacity=".9"/>
    <g opacity=".55">${pineRow(r, 690, 7, 170, 250, '#0f2b22')}</g>
    ${pineRow(r, 735, 6, 120, 190, '#04100c')}`,

  // 1 Crystal Cave
  (r) => {
    let crystals = '';
    const cols = ['#5fe0ff', '#ff7ae0', '#a98bff'];
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 46 + r() * 20;
      const h = 70 + r() * 120;
      const w = 18 + r() * 16;
      const c = cols[i % 3];
      const lean = (r() - 0.5) * 24;
      crystals += `<polygon points="${x + lean},${H - 60 - h} ${x - w / 2},${H - 70} ${x},${H - 50} ${x + w / 2},${H - 70}" fill="${c}" opacity=".55"/>`;
      crystals += `<polygon points="${x + lean},${H - 60 - h} ${x},${H - 50} ${x + w / 2},${H - 70}" fill="#fff" opacity=".18"/>`;
    }
    let drips = '';
    for (let i = 0; i < 14; i++) {
      const x = i * 30 + r() * 16;
      const h = 30 + r() * 90;
      drips += `<polygon points="${x - 12},0 ${x + 12},0 ${x + r() * 4},${h}" fill="#0a0820"/>`;
    }
    return `
    <defs>
      <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#121033"/><stop offset=".6" stop-color="#1b1446"/><stop offset="1" stop-color="#0a0a24"/>
      </linearGradient>
      <radialGradient id="glow1" cx=".5" cy="1" r=".7">
        <stop offset="0" stop-color="#7a4dff" stop-opacity=".45"/><stop offset="1" stop-color="#7a4dff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky1)"/>
    <rect y="${H - 360}" width="${W}" height="360" fill="url(#glow1)"/>
    <rect y="0" width="${W}" height="40" fill="#0a0820"/>
    ${drips}
    ${crystals}
    <path d="M0 ${H - 60} Q100 ${H - 85} 200 ${H - 62} T400 ${H - 70} V${H} H0Z" fill="#0a0820"/>`;
  },

  // 2 Ocean Kingdom
  (r) => {
    let rays = '';
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 80 + r() * 30;
      rays += `<polygon points="${x},0 ${x + 40},0 ${x + 120},${H * 0.75} ${x + 30},${H * 0.75}" fill="#bfefff" opacity="${(0.04 + r() * 0.05).toFixed(3)}"/>`;
    }
    let weeds = '';
    for (let i = 0; i < 10; i++) {
      const x = i * 42 + r() * 20;
      const h = 80 + r() * 110;
      const sway = 18 + r() * 14;
      weeds += `<path d="M${x} ${H} C${x - sway} ${H - h * 0.4} ${x + sway} ${H - h * 0.7} ${x} ${H - h}" stroke="${i % 2 ? '#0f5a4a' : '#13705a'}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".85"/>`;
    }
    return `
    <defs>
      <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0d4f86"/><stop offset=".45" stop-color="#082f57"/><stop offset="1" stop-color="#031326"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky2)"/>
    <path d="M0 18 Q50 6 100 18 T200 18 T300 18 T400 18 V0 H0Z" fill="#7fd4ff" opacity=".35"/>
    ${rays}
    ${weeds}
    <path d="M0 ${H - 40} Q60 ${H - 75} 130 ${H - 50} Q200 ${H - 30} 260 ${H - 62} Q330 ${H - 90} 400 ${H - 55} V${H} H0Z" fill="#06223a"/>
    <ellipse cx="90" cy="${H - 44}" rx="38" ry="18" fill="#0a2f4d"/>
    <ellipse cx="320" cy="${H - 52}" rx="46" ry="22" fill="#0a2f4d"/>`;
  },

  // 3 Fire Realm
  (r) => `
    <defs>
      <linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1f0505"/><stop offset=".5" stop-color="#4a120c"/><stop offset="1" stop-color="#7a2410"/>
      </linearGradient>
      <radialGradient id="lava3" cx=".5" cy="1" r=".8">
        <stop offset="0" stop-color="#ff6a1a" stop-opacity=".55"/><stop offset="1" stop-color="#ff6a1a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky3)"/>
    <rect y="${H - 330}" width="${W}" height="330" fill="url(#lava3)"/>
    <polygon points="-40,${H - 70} 90,${H - 290} 120,${H - 282} 150,${H - 300} 280,${H - 70}" fill="#140303"/>
    <polygon points="110,${H - 288} 125,${H - 250} 140,${H - 292}" fill="#ff7a2a" opacity=".85"/>
    <polygon points="200,${H - 70} 330,${H - 230} 360,${H - 222} 460,${H - 70}" fill="#0e0202"/>
    <path d="M0 ${H - 70} Q100 ${H - 95} 200 ${H - 72} T400 ${H - 80} V${H} H0Z" fill="#160404"/>
    <path d="M0 ${H - 58} Q120 ${H - 72} 220 ${H - 56} T400 ${H - 62}" stroke="#ff5a1a" stroke-width="3" fill="none" opacity=".7"/>
    ${stars(r, 12, 200, 0.25)}`,

  // 4 Shadow Castle
  (r) => `
    <defs>
      <linearGradient id="sky4" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1a0e3a"/><stop offset=".55" stop-color="#2a1858"/><stop offset="1" stop-color="#4a2c86"/>
      </linearGradient>
      <radialGradient id="moon4" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#e9dcff" stop-opacity=".9"/><stop offset=".3" stop-color="#b79cff" stop-opacity=".35"/><stop offset="1" stop-color="#b79cff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky4)"/>
    ${stars(r, 40, 300, 0.7)}
    <circle cx="110" cy="130" r="130" fill="url(#moon4)"/>
    <circle cx="110" cy="130" r="48" fill="#efe6ff" opacity=".92"/>
    <circle cx="94" cy="118" r="8" fill="#d6c8f5" opacity=".7"/><circle cx="124" cy="146" r="6" fill="#d6c8f5" opacity=".6"/>
    <g fill="#0a0518">
      <rect x="40" y="${H - 250}" width="44" height="250"/><polygon points="34,${H - 250} 62,${H - 310} 90,${H - 250}"/>
      <rect x="150" y="${H - 300}" width="56" height="300"/><polygon points="144,${H - 300} 178,${H - 372} 212,${H - 300}"/>
      <rect x="270" y="${H - 230}" width="46" height="230"/><polygon points="264,${H - 230} 293,${H - 286} 322,${H - 230}"/>
      <rect x="84" y="${H - 170}" width="66" height="170"/><rect x="206" y="${H - 180}" width="64" height="180"/><rect x="316" y="${H - 150}" width="84" height="150"/><rect x="0" y="${H - 140}" width="40" height="140"/>
    </g>
    <g fill="#ffcf6a" opacity=".75">
      <rect x="171" y="${H - 260}" width="12" height="18" rx="6"/><rect x="56" y="${H - 210}" width="10" height="15" rx="5"/><rect x="287" y="${H - 196}" width="10" height="15" rx="5"/>
    </g>`,

  // 5 Celestial Realm
  (r) => `
    <defs>
      <linearGradient id="sky5" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0f0d38"/><stop offset=".6" stop-color="#07061e"/><stop offset="1" stop-color="#02020c"/>
      </linearGradient>
      <linearGradient id="aur5" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#3dffb0" stop-opacity="0"/><stop offset=".3" stop-color="#3dffb0" stop-opacity=".35"/><stop offset=".65" stop-color="#b66bff" stop-opacity=".35"/><stop offset="1" stop-color="#b66bff" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="pl5" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#ffd9a8"/><stop offset="1" stop-color="#c2562e"/>
      </radialGradient>
      <radialGradient id="pl5b" cx=".35" cy=".3" r=".8">
        <stop offset="0" stop-color="#c9e6ff"/><stop offset="1" stop-color="#3a5bd0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky5)"/>
    ${stars(r, 110, H, 0.85)}
    <path d="M-20 170 C80 90 180 230 280 140 S420 120 420 120 L420 210 C320 230 220 300 120 230 S-20 250 -20 250Z" fill="url(#aur5)"/>
    <ellipse cx="310" cy="${H - 150}" rx="78" ry="16" fill="none" stroke="#ffe0b8" stroke-width="3" opacity=".55" transform="rotate(-14 310 ${H - 150})"/>
    <circle cx="310" cy="${H - 150}" r="44" fill="url(#pl5)"/>
    <circle cx="70" cy="${H - 90}" r="22" fill="url(#pl5b)"/>`,
];

// Floating particles per world: fireflies, sparkles, bubbles, embers, stars, stardust.
const PARTICLES = [
  { cls: 'firefly', n: 14 },
  { cls: 'sparkle', n: 12 },
  { cls: 'bubble', n: 14 },
  { cls: 'ember', n: 16 },
  { cls: 'twinkle', n: 12 },
  { cls: 'twinkle', n: 16 },
];

let current = -1;

export function setWorldScene(container, worldIndex) {
  const idx = ((worldIndex % SCENES.length) + SCENES.length) % SCENES.length;
  if (idx === current && container.childElementCount) return;
  current = idx;
  const r = rng(1000 + idx * 7919);
  const svg = `<svg class="scene-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENES[idx](r)}</svg>`;
  const p = PARTICLES[idx];
  let dots = '';
  for (let i = 0; i < p.n; i++) {
    const left = (r() * 100).toFixed(1);
    const top = (r() * 100).toFixed(1);
    const delay = (r() * 6).toFixed(2);
    const dur = (4 + r() * 5).toFixed(2);
    dots += `<span class="scene-dot ${p.cls}" style="left:${left}%;top:${top}%;animation-delay:-${delay}s;animation-duration:${dur}s"></span>`;
  }
  container.className = `world-scene scene-${idx}`;
  container.innerHTML = svg + `<div class="scene-dots">${dots}</div><div class="scene-shade"></div>`;
}
