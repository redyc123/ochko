const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const { LuMap, LuMic, LuGlasses, LuBluetooth, LuServer, LuCpu, LuRoute, LuShieldCheck, LuGitBranch, LuFlaskConical, LuCheck, LuArrowRight, LuClock, LuBattery, LuNavigation, LuMessageSquare, LuRadio, LuLayers, LuSmartphone, LuSparkles, LuChevronRight, LuWifi, LuZap } = require('react-icons/lu');

const OUT = path.join(__dirname, 'assets');
fs.mkdirSync(OUT, { recursive: true });

const C = {
  bg: '#F4F1EA',
  surface: '#FFFFFF',
  ink: '#14171A',
  muted: '#6B7280',
  soft: '#9A9385',
  line: '#E7E1D5',
  accent: '#0F7B5F',
  accentSoft: '#DDF0E9',
  accent2: '#2F6BFF',
  sand: '#EAE3D5',
  danger: '#C0392B',
  display: '#07120E',
  displayText: '#9BE8C8',
};

function phoneShell(inner, w = 390, h = 844) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="screen"><rect x="0" y="0" width="${w}" height="${h}" rx="46"/></clipPath>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#14171A" flood-opacity="0.14"/>
    </filter>
    <filter id="tiny" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#14171A" flood-opacity="0.13"/>
    </filter>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F4F1EA" stop-opacity="0"/>
      <stop offset="1" stop-color="#F4F1EA" stop-opacity="0.95"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#screen)">${inner}</g>
  <rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="45.25" fill="none" stroke="#14171A" stroke-opacity="0.12" stroke-width="1.5"/>
</svg>`;
}

function statusBar(dark = false) {
  const c = dark ? '#FFFFFF' : C.ink;
  return `<g font-family="Arial, sans-serif" font-size="12" font-weight="600" fill="${c}">
    <text x="34" y="34">9:41</text>
    <g transform="translate(296 24)">
      <rect x="0" y="3" width="3" height="6" rx="1" fill="${c}"/>
      <rect x="5" y="1" width="3" height="8" rx="1" fill="${c}"/>
      <rect x="10" y="-1" width="3" height="10" rx="1" fill="${c}"/>
      <path d="M18 2 a12 12 0 0 1 14 0" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M21 6 a7 7 0 0 1 8 0" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="25" cy="10" r="1.6" fill="${c}"/>
      <rect x="38" y="0" width="22" height="11" rx="3" fill="none" stroke="${c}" stroke-width="1.6"/>
      <rect x="40" y="2" width="15" height="7" rx="1.5" fill="${c}"/>
      <rect x="61" y="3.5" width="2" height="4" rx="1" fill="${c}"/>
    </g>
  </g>`;
}

function tabBar(active) {
  const items = [
    { key: 'map', label: 'Карта', x: 65, icon: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z"/><path d="M9 4v13.5M15 6.5V20"/>' },
    { key: 'assistant', label: 'Ассистент', x: 195, icon: '<path d="M12 3a8 8 0 0 0-8 8v4a2 2 0 0 0 2 2h1v-6H5"/><path d="M20 17a2 2 0 0 0 2-2v-4a8 8 0 0 0-16 0"/><path d="M19 11h-1v6h1a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2Z"/>' },
    { key: 'glasses', label: 'Очки', x: 325, icon: '<circle cx="6" cy="14" r="3.5"/><circle cx="18" cy="14" r="3.5"/><path d="M9.5 14h5M2.5 11 5 7h3M21.5 11 19 7h-3"/>' },
  ];
  return `<g>
    <rect x="0" y="768" width="390" height="76" fill="#FFFFFF"/>
    <line x1="0" y1="768" x2="390" y2="768" stroke="${C.line}" stroke-width="1"/>
    ${items.map((it) => {
      const on = it.key === active;
      const col = on ? C.accent : C.soft;
      return `<g transform="translate(${it.x} 786)" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        ${on ? `<rect x="-24" y="-9" width="48" height="27" rx="13.5" fill="${C.accentSoft}" stroke="none"/>` : ''}
        <g transform="translate(-11 -4)">${it.icon}</g>
        <text x="0" y="32" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" font-weight="600" fill="${col}" stroke="none">${it.label}</text>
      </g>`;
    }).join('')}
  </g>`;
}

function navScreen() {
  return phoneShell(`
    <rect width="390" height="844" fill="${C.bg}"/>
    <g>
      <rect width="390" height="844" fill="${C.sand}"/>
      <path d="M-20 120 H410" stroke="#FFFFFF" stroke-width="18"/>
      <path d="M-20 300 H410" stroke="#FFFFFF" stroke-width="12"/>
      <path d="M-20 520 H410" stroke="#FFFFFF" stroke-width="16"/>
      <path d="M-20 690 H410" stroke="#FFFFFF" stroke-width="11"/>
      <path d="M80 -20 V864" stroke="#FFFFFF" stroke-width="16"/>
      <path d="M210 -20 V864" stroke="#FFFFFF" stroke-width="11"/>
      <path d="M320 -20 V864" stroke="#FFFFFF" stroke-width="18"/>
      <rect x="30" y="130" width="72" height="110" rx="8" fill="#F8F5EE"/>
      <rect x="120" y="130" width="66" height="110" rx="8" fill="#F8F5EE"/>
      <rect x="230" y="130" width="70" height="110" rx="8" fill="#F8F5EE"/>
      <rect x="330" y="130" width="60" height="110" rx="8" fill="#F8F5EE"/>
      <rect x="30" y="315" width="72" height="150" rx="8" fill="#F8F5EE"/>
      <rect x="120" y="315" width="66" height="150" rx="8" fill="#DDF0E9"/>
      <rect x="230" y="315" width="70" height="150" rx="8" fill="#F8F5EE"/>
      <rect x="330" y="315" width="60" height="150" rx="8" fill="#F8F5EE"/>
      <rect x="30" y="540" width="72" height="110" rx="8" fill="#F8F5EE"/>
      <rect x="120" y="540" width="66" height="110" rx="8" fill="#F8F5EE"/>
      <rect x="230" y="540" width="70" height="110" rx="8" fill="#F8F5EE"/>
      <path d="M330 540 h60 v110 h-60z" fill="#DCEAF7"/>
      <path d="M-20 840 C70 760 120 760 210 840" fill="none" stroke="#DCEAF7" stroke-width="28"/>
    </g>
    ${statusBar(false)}

    <!-- route -->
    <path d="M74 648 L108 566 L100 486 L166 432 L176 342 L252 310 L278 228" fill="none" stroke="#FFFFFF" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M74 648 L108 566 L100 486 L166 432 L176 342 L252 310 L278 228" fill="none" stroke="${C.accent}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="74" cy="648" r="12" fill="#FFFFFF"/>
    <circle cx="74" cy="648" r="6.5" fill="${C.accent}"/>
    <g transform="translate(278 228)">
      <path d="M0 0 C-13 -17 -18 -24 -18 -33 A18 18 0 1 1 18 -33 C18 -24 13 -17 0 0Z" fill="${C.ink}"/>
      <circle cx="0" cy="-33" r="6.5" fill="#FFFFFF"/>
    </g>

    <!-- search -->
    <g filter="url(#soft)">
      <rect x="20" y="56" width="350" height="58" rx="29" fill="#FFFFFF"/>
    </g>
    <g transform="translate(42 75)" fill="none" stroke="${C.ink}" stroke-width="2" stroke-linecap="round">
      <circle cx="7" cy="7" r="6"/><path d="m12 12 4.5 4.5"/>
    </g>
    <text x="66" y="92" font-family="Arial, sans-serif" font-size="15" font-weight="600" fill="${C.ink}">Куда идём?</text>
    <circle cx="334" cy="85" r="18" fill="${C.accentSoft}"/>
    <g transform="translate(326 77)" fill="none" stroke="${C.accent}" stroke-width="2" stroke-linecap="round">
      <rect x="4" y="1" width="8" height="13" rx="4"/><path d="M1 8a7 7 0 0 0 14 0M8 15v3"/>
    </g>

    <!-- chips -->
    <g filter="url(#tiny)">
      <rect x="20" y="128" width="106" height="34" rx="17" fill="#FFFFFF"/>
      <rect x="134" y="128" width="74" height="34" rx="17" fill="#FFFFFF"/>
    </g>
    <circle cx="37" cy="145" r="5" fill="${C.accent}"/>
    <text x="48" y="149" font-family="Arial, sans-serif" font-size="11.5" font-weight="600" fill="${C.ink}">GPS · точно</text>
    <circle cx="151" cy="145" r="5" fill="${C.accent2}"/>
    <text x="162" y="149" font-family="Arial, sans-serif" font-size="11.5" font-weight="600" fill="${C.ink}">Очки</text>

    <!-- glasses preview -->
    <g filter="url(#soft)">
      <rect x="236" y="356" width="134" height="106" rx="16" fill="${C.display}"/>
    </g>
    <text x="250" y="376" font-family="Arial, sans-serif" font-size="7.5" font-weight="700" fill="${C.displayText}" letter-spacing="0.8">ЭКРАН ОЧКОВ · LIVE</text>
    <path d="M282 415 L268 415 L274 409 M268 415 L274 421" fill="none" stroke="${C.displayText}" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter"/>
    <text x="292" y="428" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="${C.displayText}">850</text>
    <text x="340" y="428" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${C.displayText}">м</text>
    <text x="250" y="447" font-family="Arial, sans-serif" font-size="8" fill="${C.displayText}" opacity="0.8">налево на Тверскую</text>

    <!-- bottom sheet -->
    <g filter="url(#soft)">
      <path d="M0 556 H390 V844 H0 Z" fill="#FFFFFF"/>
      <path d="M0 584 Q0 556 28 556 H362 Q390 556 390 584 V844 H0 Z" fill="#FFFFFF"/>
    </g>
    <rect x="171" y="570" width="48" height="4" rx="2" fill="${C.line}"/>
    <text x="24" y="616" font-family="Arial, sans-serif" font-size="42" font-weight="700" fill="${C.ink}" letter-spacing="-1.5">850 м</text>
    <text x="26" y="640" font-family="Arial, sans-serif" font-size="14" fill="${C.muted}">налево на Тверскую</text>

    <g>
      <rect x="24" y="654" width="164" height="46" rx="14" fill="${C.bg}"/>
      <g transform="translate(38 665)" fill="none" stroke="${C.accent}" stroke-width="1.7" stroke-linecap="round">
        <circle cx="8" cy="8" r="7"/><path d="M8 4v4l3 2"/>
      </g>
      <text x="62" y="671" font-family="Arial, sans-serif" font-size="10" fill="${C.muted}">12 мин</text>
      <text x="62" y="688" font-family="Arial, sans-serif" font-size="11" font-weight="600" fill="${C.ink}">в пути</text>

      <rect x="202" y="654" width="164" height="46" rx="14" fill="${C.bg}"/>
      <g transform="translate(216 665)" fill="none" stroke="${C.accent}" stroke-width="1.7" stroke-linecap="round">
        <path d="M2 14 8 9l4 3 6-7"/><path d="M14 5h4v4"/>
      </g>
      <text x="240" y="671" font-family="Arial, sans-serif" font-size="10" fill="${C.muted}">1,4 км</text>
      <text x="240" y="688" font-family="Arial, sans-serif" font-size="11" font-weight="600" fill="${C.ink}">осталось</text>
    </g>

    <rect x="24" y="712" width="342" height="46" rx="14" fill="${C.ink}"/>
    <text x="195" y="741" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="600" fill="#FFFFFF">Начать</text>
    ${tabBar('map')}
  `);
}

function assistantScreen() {
  return phoneShell(`
    <rect width="390" height="844" fill="${C.bg}"/>
    ${statusBar(false)}
    <text x="24" y="96" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="${C.ink}" letter-spacing="-0.8">Ассистент</text>
    <text x="24" y="120" font-family="Arial, sans-serif" font-size="14" fill="${C.muted}">Чем помочь?</text>
    <g transform="translate(318 62)">
      <rect x="0" y="0" width="48" height="34" rx="11" fill="${C.surface}" stroke="${C.line}"/>
      <circle cx="13" cy="17" r="4.5" fill="${C.accent}"/>
      <circle cx="35" cy="17" r="4.5" fill="${C.accent}"/>
      <path d="M18 17h13" stroke="${C.accent}" stroke-width="2"/>
    </g>

    <text x="24" y="162" font-family="Arial, sans-serif" font-size="9" font-weight="700" fill="${C.soft}" letter-spacing="1">СЕГОДНЯ</text>

    <g filter="url(#tiny)">
      <rect x="150" y="180" width="216" height="56" rx="18" fill="${C.sand}"/>
    </g>
    <text x="166" y="204" font-family="Arial, sans-serif" font-size="13" fill="${C.ink}">Отведи меня</text>
    <text x="166" y="222" font-family="Arial, sans-serif" font-size="13" fill="${C.ink}">на Тверскую, 1</text>

    <g filter="url(#tiny)">
      <rect x="24" y="252" width="252" height="40" rx="16" fill="#FFFFFF"/>
    </g>
    <text x="40" y="277" font-family="Arial, sans-serif" font-size="13" fill="${C.ink}">Готово. 18 минут пешком.</text>

    <g filter="url(#soft)">
      <rect x="24" y="308" width="342" height="104" rx="18" fill="#FFFFFF"/>
    </g>
    <rect x="40" y="324" width="40" height="40" rx="12" fill="${C.accentSoft}"/>
    <g transform="translate(48 331)" fill="none" stroke="${C.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 18 20 8v13H4z" opacity="0"/><path d="M4 18c4-7 7-9 12-10"/><circle cx="4" cy="18" r="2" fill="${C.accent}"/><path d="M16 8l4-2-1 4"/>
    </g>
    <text x="94" y="344" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="${C.ink}">Тверская, 1</text>
    <text x="94" y="363" font-family="Arial, sans-serif" font-size="11.5" fill="${C.muted}">1,4 км · 18 мин · пешком</text>
    <rect x="276" y="324" width="74" height="40" rx="12" fill="${C.ink}"/>
    <text x="313" y="349" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="600" fill="#FFFFFF">Начать</text>

    <g filter="url(#tiny)">
      <rect x="24" y="432" width="222" height="40" rx="16" fill="#FFFFFF"/>
    </g>
    <text x="40" y="457" font-family="Arial, sans-serif" font-size="12.5" fill="${C.ink}">Включить ведение по маршруту?</text>

    <g filter="url(#tiny)">
      <rect x="24" y="514" width="74" height="32" rx="16" fill="#FFFFFF" stroke="${C.line}"/>
      <rect x="106" y="514" width="104" height="32" rx="16" fill="#FFFFFF" stroke="${C.line}"/>
      <rect x="218" y="514" width="104" height="32" rx="16" fill="#FFFFFF" stroke="${C.line}"/>
    </g>
    <text x="61" y="535" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" fill="${C.ink}">Домой</text>
    <text x="158" y="535" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" fill="${C.ink}">Кафе рядом</text>
    <text x="270" y="535" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" fill="${C.ink}">Позвонить</text>

    <circle cx="195" cy="596" r="42" fill="${C.accentSoft}"/>
    <circle cx="195" cy="596" r="34" fill="${C.accent}"/>
    <g transform="translate(181 582)" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round">
      <rect x="7" y="0" width="14" height="21" rx="7"/><path d="M0 14a14 14 0 0 0 28 0M14 28v7"/>
    </g>
    <text x="195" y="662" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="${C.soft}">Нажмите и говорите</text>

    <rect x="24" y="694" width="342" height="52" rx="26" fill="#FFFFFF" stroke="${C.line}"/>
    <text x="44" y="726" font-family="Arial, sans-serif" font-size="12.5" fill="${C.soft}">Спросите что-нибудь</text>
    <circle cx="337" cy="720" r="18" fill="${C.accent}"/>
    <g transform="translate(330 713)" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round">
      <path d="M0 7h14M9 2l5 5-5 5"/>
    </g>
    ${tabBar('assistant')}
  `);
}

function oledFrame() {
  const W = 720, H = 400, S = 10; // 72x40 at 10x
  const grid = [];
  for (let x = 0; x <= W; x += S) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#9BE8C8" stroke-opacity="0.055" stroke-width="1"/>`);
  for (let y = 0; y <= H; y += S) grid.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#9BE8C8" stroke-opacity="0.055" stroke-width="1"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height="1" fill="#000000" opacity="0.35"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="#07120E"/>
  <g>${grid.join('')}</g>
  <g filter="url(#glow)" fill="#9BE8C8" font-family="Arial, sans-serif">
    <text x="26" y="34" font-size="18" font-weight="700" letter-spacing="2">12:44</text>
    <g transform="translate(626 14)" fill="none" stroke="#9BE8C8" stroke-width="3">
      <rect x="0" y="0" width="56" height="24" rx="5"/><rect x="4" y="4" width="36" height="16" rx="2" fill="#9BE8C8" stroke="none"/><rect x="59" y="7" width="4" height="10" rx="2" fill="#9BE8C8" stroke="none"/>
    </g>
    <text x="694" y="34" font-size="18" font-weight="700">80</text>
    <path d="M152 210 L42 210 L76 176 M42 210 L76 244" fill="none" stroke="#9BE8C8" stroke-width="18" stroke-linecap="square" stroke-linejoin="miter"/>
    <text x="196" y="244" font-size="150" font-weight="700" letter-spacing="-2">850</text>
    <text x="552" y="244" font-size="76" font-weight="700">м</text>
    <text x="42" y="356" font-size="38" font-weight="700" letter-spacing="0.5">ТВЕРСКАЯ, 1</text>
    <text x="598" y="356" font-size="26" font-weight="700" opacity="0.85">18 МИН</text>
  </g>
  <rect width="${W}" height="${H}" fill="url(#scan)" opacity="0.5"/>
</svg>`;
}

async function writeSvg(name, svg, width) {
  const out = path.join(OUT, name);
  await sharp(Buffer.from(svg)).resize({ width }).png().toFile(out);
  console.log('wrote', name);
}

const icons = {
  map: LuMap, mic: LuMic, glasses: LuGlasses, bluetooth: LuBluetooth, server: LuServer,
  cpu: LuCpu, route: LuRoute, shield: LuShieldCheck, git: LuGitBranch, flask: LuFlaskConical,
  check: LuCheck, arrow: LuArrowRight, clock: LuClock, battery: LuBattery,
  navigation: LuNavigation, message: LuMessageSquare, radio: LuRadio, layers: LuLayers,
  smartphone: LuSmartphone, sparkles: LuSparkles, chevron: LuChevronRight, wifi: LuWifi, zap: LuZap,
};

async function main() {
  await writeSvg('phone-nav.png', navScreen(), 1170);
  await writeSvg('phone-assistant.png', assistantScreen(), 1170);
  await writeSvg('oled.png', oledFrame(), 1440);

  for (const [name, Icon] of Object.entries(icons)) {
    for (const [suffix, color] of Object.entries({ green: C.accent, ink: C.ink, white: '#FFFFFF', soft: C.soft })) {
      const svg = ReactDOMServer.renderToStaticMarkup(
        React.createElement(Icon, { size: 256, color, strokeWidth: 1.7 })
      );
      await sharp(Buffer.from(svg)).png().toFile(path.join(OUT, `icon-${name}-${suffix}.png`));
    }
  }
  console.log('icons done');
}

main().catch((e) => { console.error(e); process.exit(1); });
