// Bilder till Pusslet. Varje bild ritas i en ruta på 300 × 300 och delas i 3 × 3 brickor.
// Motiven har tydliga former i alla nio rutor, så att det går att se var varje bricka hör hemma.

const star = (x, y, r) =>
  `<path d="M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z" fill="#fff6d8"/>`;

module.exports = [
  {
    id: 'solnedgang',
    name: 'Solnedgång',
    svg: `
      <defs>
        <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3b2a8f"/><stop offset=".55" stop-color="#e2557a"/><stop offset="1" stop-color="#ffb547"/>
        </linearGradient>
        <linearGradient id="sea1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1f6fa8"/><stop offset="1" stop-color="#123a6b"/>
        </linearGradient>
      </defs>
      <rect width="300" height="190" fill="url(#sky1)"/>
      <circle cx="150" cy="185" r="62" fill="#ffd36b"/>
      <circle cx="150" cy="185" r="78" fill="#ffd36b" opacity=".25"/>
      ${star(40, 30, 8)}${star(255, 45, 6)}${star(95, 60, 5)}
      <path d="M0 150 Q40 110 80 150 Q120 170 160 158 Q215 105 300 140 L300 190 L0 190Z" fill="#5b2a6e"/>
      <rect y="185" width="300" height="115" fill="url(#sea1)"/>
      <path d="M100 200 H200 M115 215 H185 M128 230 H172 M138 245 H162" stroke="#ffd36b" stroke-width="5" stroke-linecap="round" opacity=".8"/>
      <path d="M40 255 h40 l-8 14 h-26z" fill="#2b1d3c"/><path d="M60 255 V205 L85 250Z" fill="#f5f1ff"/><path d="M58 255 V215 L38 250Z" fill="#ffb547"/>
      <path d="M215 275 q12 -8 24 0 q12 8 24 0" stroke="#9fd0ff" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M240 90 l8 -6 l8 6 M262 76 l6 -4 l6 4" stroke="#2b1d3c" stroke-width="3" fill="none" stroke-linecap="round"/>
    `,
  },
  {
    id: 'ballong',
    name: 'Luftballong',
    svg: `
      <defs>
        <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#7ec8ff"/><stop offset="1" stop-color="#d9f1ff"/>
        </linearGradient>
      </defs>
      <rect width="300" height="300" fill="url(#sky2)"/>
      <circle cx="255" cy="45" r="28" fill="#ffe066"/>
      <g fill="#ffffff"><ellipse cx="55" cy="55" rx="38" ry="16"/><ellipse cx="80" cy="45" rx="24" ry="16"/><ellipse cx="225" cy="140" rx="34" ry="13"/><ellipse cx="245" cy="132" rx="20" ry="12"/></g>
      <path d="M150 40 C95 40 92 120 135 150 L165 150 C208 120 205 40 150 40Z" fill="#ff5d73"/>
      <path d="M150 40 C130 40 122 120 140 150 L160 150 C178 120 170 40 150 40Z" fill="#ffd166"/>
      <path d="M150 40 C145 40 143 120 147 150 L153 150 C157 120 155 40 150 40Z" fill="#5b8cff"/>
      <path d="M138 150 L142 172 M162 150 L158 172" stroke="#5a3d2b" stroke-width="2"/>
      <rect x="140" y="172" width="20" height="16" rx="3" fill="#8b5a3c"/>
      <path d="M0 230 Q75 190 150 230 T300 220 L300 300 L0 300Z" fill="#6cc46c"/>
      <path d="M0 260 Q90 225 180 262 T300 255 L300 300 L0 300Z" fill="#3e9a52"/>
      <g fill="#2f6b3a"><path d="M40 240 l12 -30 l12 30z"/><path d="M60 246 l10 -24 l10 24z"/><path d="M245 238 l12 -30 l12 30z"/></g>
      <rect x="185" y="250" width="34" height="26" fill="#f5f1ff"/><path d="M180 252 l22 -18 l22 18z" fill="#d94a4a"/><rect x="197" y="262" width="10" height="14" fill="#5a3d2b"/>
      <path d="M100 290 q20 -10 40 0" stroke="#ffe066" stroke-width="4" fill="none"/>
    `,
  },
  {
    id: 'fyr',
    name: 'Fyren',
    svg: `
      <defs>
        <linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#15122e"/><stop offset="1" stop-color="#3a3378"/>
        </linearGradient>
      </defs>
      <rect width="300" height="300" fill="url(#sky3)"/>
      ${star(30, 40, 7)}${star(80, 20, 5)}${star(250, 30, 8)}${star(270, 110, 5)}${star(40, 130, 5)}
      <circle cx="230" cy="70" r="24" fill="#f5f1ff"/><circle cx="240" cy="62" r="22" fill="#2a2560"/>
      <path d="M170 92 L20 60 L20 124 Z" fill="#ffd36b" opacity=".35"/>
      <path d="M130 225 L140 100 L160 100 L170 225Z" fill="#f5f1ff"/>
      <path d="M134 175 L166 175 L168 200 L132 200Z M137 130 L163 130 L164 150 L136 150Z" fill="#e2445c"/>
      <rect x="136" y="82" width="28" height="18" fill="#ffd36b"/>
      <path d="M132 82 L150 64 L168 82Z" fill="#e2445c"/>
      <path d="M0 230 Q60 200 120 222 L180 222 Q240 200 300 228 L300 300 L0 300Z" fill="#1e2a44"/>
      <path d="M0 262 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#5b8cff" stroke-width="5" fill="none"/>
      <path d="M0 282 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#4fe3b0" stroke-width="4" fill="none" opacity=".7"/>
      <path d="M230 245 h44 l-8 12 h-28z" fill="#ffb547"/><path d="M250 245 V215 L268 242Z" fill="#f5f1ff"/>
    `,
  },

  {
    id: 'stuga',
    name: 'Röd stuga',
    svg: `
      <defs>
        <linearGradient id="sky4" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fd3ff"/><stop offset="1" stop-color="#e8f7ff"/>
        </linearGradient>
      </defs>
      <rect width="300" height="300" fill="url(#sky4)"/>
      <circle cx="45" cy="45" r="24" fill="#ffd84d"/>
      <g fill="#fff"><ellipse cx="200" cy="40" rx="34" ry="13"/><ellipse cx="222" cy="31" rx="20" ry="12"/></g>
      <path d="M0 150 Q70 110 140 140 Q210 105 300 135 L300 200 L0 200Z" fill="#4f9e5a"/>
      <g fill="#2e6b3c"><path d="M232 150 l16 -50 l16 50z"/><path d="M258 155 l13 -40 l13 40z"/><path d="M20 160 l14 -44 l14 44z"/></g>
      <rect x="95" y="120" width="110" height="70" fill="#c0392b"/>
      <path d="M85 122 L150 78 L215 122Z" fill="#3b2f2f"/>
      <rect x="170" y="86" width="14" height="22" fill="#7a4a3a"/>
      <rect x="110" y="135" width="26" height="24" fill="#fff"/><rect x="114" y="139" width="18" height="16" fill="#8fd3ff"/>
      <rect x="164" y="135" width="26" height="24" fill="#fff"/><rect x="168" y="139" width="18" height="16" fill="#8fd3ff"/>
      <rect x="140" y="152" width="20" height="38" fill="#fff"/><rect x="143" y="155" width="14" height="35" fill="#5a3d2b"/>
      <path d="M0 200 H300 V300 H0Z" fill="#3a86c8"/>
      <path d="M95 205 h110 l-10 12 h-90z" fill="#c0392b" opacity=".45"/>
      <path d="M30 230 q15 -6 30 0 M200 250 q15 -6 30 0 M110 275 q15 -6 30 0" stroke="#bfe6ff" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M132 262 q18 -26 36 -4" stroke="#bfe6ff" stroke-width="3" fill="none"/><ellipse cx="150" cy="248" rx="13" ry="7" fill="#ff9f43" transform="rotate(-25 150 248)"/><path d="M137 256 l-9 2 l5 -10z" fill="#ff9f43"/>
      <path d="M215 270 h46 l-8 12 h-30z" fill="#ffd84d"/><path d="M236 270 V236 L256 266Z" fill="#fff"/>
      <rect x="20" y="186" width="60" height="6" fill="#8b5a3c"/><rect x="30" y="186" width="5" height="22" fill="#8b5a3c"/><rect x="70" y="186" width="5" height="22" fill="#8b5a3c"/>
    `,
  },
  {
    id: 'raket',
    name: 'Rymdraket',
    svg: `
      <defs>
        <linearGradient id="sky5" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0b0a24"/><stop offset="1" stop-color="#2b2266"/>
        </linearGradient>
      </defs>
      <rect width="300" height="300" fill="url(#sky5)"/>
      ${star(30, 30, 7)}${star(270, 50, 6)}${star(60, 150, 5)}${star(250, 180, 7)}${star(130, 25, 4)}${star(35, 250, 5)}
      <circle cx="245" cy="250" r="40" fill="#ff9f43"/><path d="M200 245 Q245 230 290 248" stroke="#ffd36b" stroke-width="10" fill="none"/>
      <path d="M15 175 L70 140" stroke="#9fd0ff" stroke-width="6" stroke-linecap="round" opacity=".6"/><circle cx="74" cy="138" r="9" fill="#e8f7ff"/>
      <circle cx="60" cy="245" r="26" fill="#ffe9a8"/><circle cx="72" cy="236" r="24" fill="#1f1950"/>
      <circle cx="60" cy="80" r="22" fill="#4fe3b0"/><circle cx="54" cy="74" r="5" fill="#2fb88a"/><circle cx="68" cy="88" r="4" fill="#2fb88a"/>
      <g transform="rotate(30 150 150)">
        <path d="M150 50 C175 75 180 120 175 185 L125 185 C120 120 125 75 150 50Z" fill="#f5f1ff"/>
        <path d="M150 50 C163 63 170 78 172 92 L128 92 C130 78 137 63 150 50Z" fill="#e2445c"/>
        <circle cx="150" cy="120" r="14" fill="#5b8cff" stroke="#2b2266" stroke-width="4"/>
        <path d="M125 150 L100 190 L125 182Z M175 150 L200 190 L175 182Z" fill="#e2445c"/>
        <path d="M135 185 L150 245 L165 185Z" fill="#ffb547"/><path d="M142 185 L150 220 L158 185Z" fill="#ffe066"/>
      </g>
    `,
  },
  {
    id: 'hav',
    name: 'Under havet',
    svg: `
      <defs>
        <linearGradient id="sea6" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#4fc3f7"/><stop offset="1" stop-color="#0d3b66"/>
        </linearGradient>
      </defs>
      <rect width="300" height="300" fill="url(#sea6)"/>
      <path d="M0 255 Q60 235 120 252 T300 248 L300 300 L0 300Z" fill="#e8c77a"/>
      <path d="M40 255 C30 220 55 200 45 170 M50 255 C65 225 45 205 60 180" stroke="#2fb88a" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M250 252 C240 215 265 195 255 160" stroke="#2fb88a" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M180 252 l10 -28 l8 18 l8 -24 l10 34z" fill="#ff6b8b"/>
      <ellipse cx="110" cy="100" rx="38" ry="22" fill="#ffb547"/><path d="M72 100 L48 82 L48 118Z" fill="#ffb547"/>
      <path d="M100 80 v40 M120 82 v36" stroke="#fff" stroke-width="6"/><circle cx="134" cy="94" r="5" fill="#1a1a2e"/>
      <ellipse cx="225" cy="70" rx="26" ry="14" fill="#c77dff"/><path d="M251 70 L270 58 L270 82Z" fill="#c77dff"/><circle cx="212" cy="66" r="4" fill="#1a1a2e"/>
      <path d="M200 160 c0 -22 40 -22 40 0 z" fill="#f78fb3"/><path d="M204 160 v22 M212 160 v28 M220 160 v24 M228 160 v28 M236 160 v20" stroke="#f78fb3" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="45" cy="70" rx="18" ry="10" fill="#7bd389"/><path d="M27 70 L14 61 L14 79Z" fill="#7bd389"/><circle cx="54" cy="67" r="3" fill="#1a1a2e"/>
      <circle cx="160" cy="40" r="6" fill="none" stroke="#e8f7ff" stroke-width="2"/><circle cx="170" cy="22" r="4" fill="none" stroke="#e8f7ff" stroke-width="2"/><circle cx="60" cy="40" r="5" fill="none" stroke="#e8f7ff" stroke-width="2"/>
      <path d="M95 240 a14 14 0 1 1 28 0z" fill="#ff8c42"/><path d="M100 240 l6 -10 M109 240 v-12 M118 240 l-5 -10" stroke="#c45a1a" stroke-width="2"/>
    `,
  },
];
