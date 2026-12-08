import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../ble/protocol/frame';
import { Bitmap } from './bitmap';

export interface DisplayLayout {
  zoom: number;
  x: number;
  y: number;
}

export const DEFAULT_DISPLAY_LAYOUT: DisplayLayout = { zoom: 100, x: 0, y: 0 };
export const DISPLAY_LAYOUT_LIMITS = { zoom: [60, 140], x: [-20, 20], y: [-12, 12] } as const;

export function normalizeDisplayLayout(value: unknown): DisplayLayout {
  const input = (value ?? {}) as Partial<DisplayLayout>;
  const clamp = (key: keyof DisplayLayout): number => {
    const number = input[key];
    const [min, max] = DISPLAY_LAYOUT_LIMITS[key];
    return typeof number === 'number' && Number.isFinite(number)
      ? Math.min(max, Math.max(min, Math.round(number)))
      : DEFAULT_DISPLAY_LAYOUT[key];
  };
  return { zoom: clamp('zoom'), x: clamp('x'), y: clamp('y') };
}

/** Масштабирует вокруг центра, затем смещает. За границей OLED пиксели обрезаются. */
export function applyDisplayLayout(source: Bitmap, layout: DisplayLayout): Bitmap {
  if (layout.zoom === 100 && layout.x === 0 && layout.y === 0) return source;
  const target = new Bitmap();
  const scale = layout.zoom / 100;
  const centerX = (SCREEN_WIDTH - 1) / 2;
  const centerY = (SCREEN_HEIGHT - 1) / 2;
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    const sourceY = Math.round((y - centerY - layout.y) / scale + centerY);
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      const sourceX = Math.round((x - centerX - layout.x) / scale + centerX);
      if (source.getPixel(sourceX, sourceY)) target.setPixel(x, y);
    }
  }
  return target;
}
