import { createInitialScreenState } from '../../src/emulator/screenState';
import { renderScreen } from '../../src/glasses/screenRender';
import { ManeuverIcon } from '../../src/nav/maneuverMap';

const nav = createInitialScreenState().nav;
const now = new Date(2026, 9, 25, 9, 5);

describe.each([60, 70, 80, 90])('масштаб %i%%', (zoom) => {
  const layout = { zoom, x: 0, y: 0 };
  const height = zoom < 80 ? 5 : 6;
  const step = height + 1;
  const width = height - 2;

  it('сохраняет обе ножки П, пробелы между буквами и все пять строк', () => {
    const frame = renderScreen({ kind: 'agent_text', text: 'П'.repeat(60) }, nav, now, layout);
    const left = Math.floor((72 - (12 * (width + 1) - 1)) / 2);
    const top = Math.floor((40 - step * 5) / 2) + 1;
    for (let y = 0; y < 40; y++) {
      const row = (y - top) % step;
      const expected =
        y < top || y >= top + step * 5 || row === height
          ? ''
          : ((row === 0 ? '#'.repeat(width) : '#' + '.'.repeat(width - 2) + '#') + '.').repeat(12);
      const actual = Array.from({ length: 72 }, (_, x) => (frame.getPixel(x, y) ? '#' : '.')).join(
        '',
      );
      expect(actual).toBe(expected.padStart(left + expected.length, '.').padEnd(72, '.'));
    }
  });

  it('не обрезает широкие буквы улицы и оставляет промежуток под стрелкой', () => {
    const maneuver = {
      icon: ManeuverIcon.ROUNDABOUT,
      exitNo: 3,
      distM: 120,
      totalM: 900,
      etaMin: 3,
      street: 'Ш'.repeat(24),
    };
    const b = renderScreen({ kind: 'nav_maneuver', maneuver }, nav, now, layout);
    const first = Math.min(21 - Math.round(zoom / 5), 21 - Math.ceil((5 * step) / 2));
    const street = first + 3 * step;
    for (let x = 0; x < 72; x++) {
      expect(b.getPixel(x, street - 1)).toBe(false);
      expect(b.getPixel(x, street + step + height - 1)).toBe(x % 6 !== 5);
    }
    expect(b.data.slice(72, 72 + 26).some(Boolean)).toBe(true);
  });

  it('сдвигает готовый текст без повторного уменьшения и переноса за границу', () => {
    const content = { kind: 'agent_text' as const, text: 'ПРИВЕТ МИР' };
    const original = renderScreen(content, nav, now, layout);
    const shifted = renderScreen(content, nav, now, { zoom, x: 20, y: -4 });
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 72; x++) {
        if (shifted.getPixel(x, y) !== (x >= 20 && original.getPixel(x - 20, y + 4)))
          throw Error([x, y].join(','));
      }
  });
});
