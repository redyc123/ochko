import { NavState } from '@/ble/protocol/display';
import { createInitialScreenState } from '@/emulator/screenState';
import { answerPages, AnswerPlayback, PAGE_MS } from '@/glasses/answerPlayback';
import { GlassesApi } from '@/glasses/api';
import { DEFAULT_DISPLAY_LAYOUT as layout } from '@/glasses/displayLayout';
import { renderScreen } from '@/glasses/screenRender';

describe('Потоковый ответ на очках', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('показывает первую часть сразу и даёт прочитать все страницы, включая последнюю', async () => {
    const write = jest.fn(async (_text: string, _wake: boolean) => {});
    const clear = jest.fn();
    const playback = new AnswerPlayback(layout, write, clear, 15);
    await playback.update('Первый');
    expect(write).toHaveBeenLastCalledWith('ПЕРВЫЙ', true);
    const text =
      'Первый второй третий четвёртый пятый шестой седьмой восьмой девятый десятый одиннадцатый двенадцатый';
    await playback.update(text);
    await playback.update(text, true);
    const pages = answerPages(text, layout);
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.join(' ').replace(/\n/g, ' ')).toBe(text.toUpperCase());
    expect(write).toHaveBeenLastCalledWith(pages[0], false);
    for (const page of pages.slice(1)) {
      jest.advanceTimersByTime(PAGE_MS);
      expect(write).toHaveBeenLastCalledWith(page, true);
    }
    expect(clear).not.toHaveBeenCalled();
    jest.advanceTimersByTime(15000);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('при старте маршрута останавливает таймер и игнорирует запоздалые части', async () => {
    const writeDisplay = jest.fn(async () => {});
    const api = new GlassesApi({
      writeDisplay,
      writeControl: async () => {},
      onGlassesEvent: () => () => {},
    });
    const playback = api.beginAnswer(layout, 15, false);
    await playback.update('Слово '.repeat(40));
    await api.showNavState(NavState.READY);
    await playback.update('Слово '.repeat(50), true);
    jest.advanceTimersByTime(60000);
    expect(writeDisplay).toHaveBeenCalledTimes(2);
  });

  it('центрирует каждую строку по пикселям и блок по высоте', () => {
    const b = renderScreen(
      { kind: 'agent_text', text: 'ПППП\nПП' },
      createInitialScreenState().nav,
      new Date(),
    );
    const rows = Array.from({ length: 40 }, (_, y) =>
      Array.from({ length: 72 }, (_, x) => x).filter((x) => b.getPixel(x, y)),
    );
    const visible = rows.filter((row) => row.length > 0);
    expect(visible).toHaveLength(14);
    for (const row of visible) expect(Math.abs(row[0]! + row.at(-1)! - 71)).toBeLessThanOrEqual(1);
    expect(rows.findIndex((row) => row.length > 0)).toBe(13);
  });

  it('при увеличении и сдвиге оставляет место на экране', () => {
    const pages = answerPages('я'.repeat(100), { zoom: 140, x: 6, y: -2 });
    for (const page of pages) {
      expect(page.split('\n').length).toBeLessThanOrEqual(3);
      for (const line of page.split('\n')) expect(line.length).toBeLessThanOrEqual(7);
    }
    expect(pages.join('').replace(/\n/g, '')).toBe('Я'.repeat(100));
  });
});
