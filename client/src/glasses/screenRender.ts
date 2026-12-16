import { NavState } from '../ble/protocol/display';
import { agentStateLabel, navStateLabel } from '../emulator/render';
import type { ActiveContent, NavLayer } from '../emulator/screenState';
import { wrapToLines } from '../emulator/textLayout';
import { ManeuverIcon } from '../nav/maneuverMap';
import { Bitmap, STANDARD, textWidth } from './bitmap';
import { MICRO, SMALL } from './compactFont';
import { applyDisplayLayout, DEFAULT_DISPLAY_LAYOUT, type DisplayLayout } from './displayLayout';
import { hasGlyph, normalizeText } from './font5x7';

const MAX_COLS = 12;
const WEEKDAYS = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];

/** Угол стрелки (0 = прямо, по часовой) для иконок, которые рисуются одной стрелкой. */
const ARROW_ANGLES: Readonly<Record<number, number>> = {
  [ManeuverIcon.STRAIGHT]: 0,
  [ManeuverIcon.SLIGHT_RIGHT]: 45,
  [ManeuverIcon.KEEP_RIGHT]: 30,
  [ManeuverIcon.RIGHT]: 90,
  [ManeuverIcon.SHARP_RIGHT]: 135,
  [ManeuverIcon.SLIGHT_LEFT]: -45,
  [ManeuverIcon.KEEP_LEFT]: -30,
  [ManeuverIcon.LEFT]: -90,
  [ManeuverIcon.SHARP_LEFT]: -135,
};

/** «120» + «М», «1.2» + «КМ»; null — расстояние неизвестно. */
export function formatDistance(distM: number | null): { value: string; unit: string } {
  if (distM === null) return { value: '--', unit: '' };
  if (distM < 1000) return { value: String(Math.round(distM)), unit: 'М' };
  if (distM < 10_000) return { value: (distM / 1000).toFixed(1), unit: 'КМ' };
  return { value: String(Math.round(distM / 1000)), unit: 'КМ' };
}

function drawArrowHead(
  b: Bitmap,
  tipX: number,
  tipY: number,
  angleRad: number,
  scale: number,
): void {
  for (const side of [-1, 1]) {
    const a = angleRad + Math.PI + side * 0.7;
    b.line(
      tipX,
      tipY,
      Math.round(tipX + 7 * scale * Math.sin(a)),
      Math.round(tipY - 7 * scale * Math.cos(a)),
      Math.round(2 * scale),
    );
  }
}

/** Иконка манёвра в квадрате 24×24 с левым верхним углом (ox, oy). */
export function drawManeuverIcon(
  b: Bitmap,
  icon: number,
  exitNo: number,
  ox = 0,
  oy = 0,
  scale = 1,
): void {
  const x = (n: number) => ox + Math.round(n * scale);
  const y = (n: number) => oy + Math.round(n * scale);
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    b.line(x1, y1, x2, y2, Math.round(2 * scale));
  const angle = ARROW_ANGLES[icon];
  if (angle !== undefined) {
    const rad = (angle * Math.PI) / 180;
    if (angle === 0) {
      line(x(11), y(22), x(11), y(2));
      drawArrowHead(b, x(11), y(2), 0, scale);
      return;
    }
    // Ствол снизу до центра, затем поворот в сторону манёвра
    line(x(11), y(22), x(11), y(12));
    const tipX = Math.round(x(11) + 9 * scale * Math.sin(rad));
    const tipY = Math.round(y(12) - 9 * scale * Math.cos(rad));
    line(x(11), y(12), tipX, tipY);
    drawArrowHead(b, tipX, tipY, rad, scale);
    return;
  }
  switch (icon) {
    case ManeuverIcon.UTURN:
      line(x(15), y(22), x(15), y(7));
      line(x(15), y(7), x(12), y(4));
      line(x(12), y(4), x(9), y(4));
      line(x(9), y(4), x(6), y(7));
      line(x(6), y(7), x(6), y(17));
      drawArrowHead(b, x(6), y(18), Math.PI, scale);
      return;
    case ManeuverIcon.ROUNDABOUT:
      b.circle(x(11), y(9), Math.round(8 * scale));
      line(x(11), y(23), x(11), y(18));
      if (exitNo > 0) b.text(String(exitNo % 10), x(9), y(6));
      return;
    case ManeuverIcon.ARRIVE:
      line(x(5), y(2), x(5), y(22));
      b.fillRect(x(7), y(2), Math.round(12 * scale), Math.round(9 * scale));
      return;
    case ManeuverIcon.START:
      b.circle(x(11), y(11), Math.round(6 * scale), true);
      return;
    default:
      b.circle(x(11), y(11), Math.round(3 * scale), true);
  }
}

// Для заголовка есть только одна строка. Убираем невидимые символы и
// неподдерживаемые украшения до переноса, чтобы они не вытеснили имя.
function notificationTitle(title: string): string {
  const clean = normalizeText(title.normalize('NFKC')).replace(
    /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe0e\ufe0f\ufeff]/g,
    '',
  );
  const readable = [...clean].map((ch) => (hasGlyph(ch) ? ch : ' ')).join('');
  return wrapToLines(readable.replace(/^\s*\?+(?:\s+|$)/, ''), MAX_COLS)[0] || 'СООБЩЕНИЕ';
}

function drawLines(b: Bitmap, lines: readonly string[]): void {
  const shown = lines.slice(0, 5);
  const step = b.font.height + 1;
  let y = Math.floor((40 - shown.length * step) / 2) + 1;
  for (const line of shown) {
    b.centeredText(line, y);
    y += step;
  }
}

function drawClock(b: Bitmap, now: Date, zoom: number): void {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  b.centeredText(`${hh}:${mm}`, 20 - Math.round((16 * zoom) / 100), 2);
  const dd = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  b.centeredText(`${WEEKDAYS[now.getDay()]} ${dd}.${mo}`, 20 + Math.round((6 * zoom) / 100));
}

function drawManeuver(
  b: Bitmap,
  maneuver: NonNullable<NavLayer['maneuver']>,
  distM: number | null,
  zoom: number,
): void {
  const scale = zoom / 100;
  const left = Math.floor(36 - Math.max(36 * scale, (MAX_COLS * b.font.advance) / 2));
  const step = b.font.height + 1;
  // Сохраняем просвет между строками даже при 60%.
  const first = 21 - Math.ceil((5 * step) / 2);
  const labelX = left + Math.round(26 * scale);
  drawManeuverIcon(
    b,
    maneuver.icon,
    maneuver.exitNo,
    left,
    first - 1,
    zoom === 100 ? 1 : Math.min(scale, (3 * step - 2) / 23),
  );
  const { value, unit } = formatDistance(distM);
  b.text(value, labelX, first, 2);
  b.text(unit, labelX, first + 2 * step);
  const street = wrapToLines(maneuver.street, MAX_COLS);
  street
    .slice(0, 2)
    .forEach((line, i) =>
      b.text(
        line,
        Math.min(left, Math.floor((72 - textWidth(line, 1, b.font)) / 2)),
        first + (3 + i) * step,
      ),
    );
}

function drawProgress(b: Bitmap, distM: number, totalM: number): void {
  const { value, unit } = formatDistance(distM);
  const step = b.font.height + 1;
  b.centeredText(value, 18 - 2 * step, 2);
  b.centeredText(unit, 18);
  const total = formatDistance(totalM);
  b.centeredText(`ВСЕГО ${total.value}${total.unit}`, 18 + Math.round(1.5 * step));
}

/**
 * Рисует то, что сейчас должно быть на экране очков. Когда показывать нечего
 * (нет маршрута, уведомлений и агента), на экране часы.
 */
export function renderScreen(
  content: ActiveContent,
  nav: NavLayer,
  now: Date,
  layout: DisplayLayout = DEFAULT_DISPLAY_LAYOUT,
): Bitmap {
  const zoom = Math.min(layout.zoom, 100);
  const b = new Bitmap(zoom < 80 ? MICRO : zoom < 100 ? SMALL : STANDARD);
  switch (content.kind) {
    case 'confirm':
    case 'agent_text':
      drawLines(
        b,
        content.text.split('\n').flatMap((line) => wrapToLines(line, MAX_COLS)),
      );
      break;
    case 'agent_state':
      drawLines(b, wrapToLines(agentStateLabel(content.state), MAX_COLS));
      break;
    case 'nav_maneuver':
      // NAV_PROGRESS приходит чаще манёвра и несёт свежее расстояние до него
      drawManeuver(b, content.maneuver, nav.progress?.distM ?? content.maneuver.distM, zoom);
      break;
    case 'notify':
      drawLines(b, [
        notificationTitle(content.notify.title),
        ...wrapToLines(content.notify.body, MAX_COLS).slice(0, 4),
      ]);
      break;
    case 'nav_progress':
      drawProgress(b, content.progress.distM, content.progress.totalM);
      break;
    case 'nav_state':
      if (content.state === NavState.OFF) drawClock(b, now, zoom);
      else drawLines(b, wrapToLines(navStateLabel(content.state), MAX_COLS));
      break;
    case 'idle':
      drawClock(b, now, zoom);
      break;
  }
  return applyDisplayLayout(b, layout.zoom < 100 ? { ...layout, zoom: 100 } : layout);
}
