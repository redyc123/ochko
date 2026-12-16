import { paginate, wrapToLines } from '../emulator/textLayout';
import type { DisplayLayout } from './displayLayout';
import { normalizeText } from './font5x7';

const UPDATE_MS = 250;
export const PAGE_MS = 5000;

export function answerPages(text: string, layout: DisplayLayout): string[] {
  // Оставляем место с обеих сторон от смещённого центра и учитываем увеличение.
  const scale = Math.max(1, layout.zoom / 100);
  const cols = Math.max(1, Math.floor((72 - 2 * Math.abs(layout.x)) / (6 * scale)));
  const rows = Math.max(1, Math.floor((40 - 2 * Math.abs(layout.y)) / (8 * scale)));
  const clean = normalizeText(text)
    .replace(/[*_`]/g, '')
    .replace(/[\u{10000}-\u{10ffff}]/gu, '?');
  return paginate(wrapToLines(clean, cols), rows).map((page) => page.join('\n'));
}

/** Показывает текущую страницу частями, а полностью заполненные страницы — по очереди. */
export class AnswerPlayback {
  private pages: string[] = [];
  private index = 0;
  private shown = '';
  private final = false;
  private stopped = false;
  private timer?: ReturnType<typeof setTimeout>;
  private advancing = false;
  private lastWrite = Promise.resolve();
  private complete!: () => void;
  readonly delivered = new Promise<void>((resolve) => {
    this.complete = resolve;
  });

  constructor(
    private readonly layout: DisplayLayout,
    private readonly write: (text: string, wake: boolean) => Promise<void>,
    private readonly clear: () => void,
    private readonly ttlSeconds: number,
  ) {}

  update(text: string, final = false): Promise<void> {
    if (this.stopped || this.final) return this.lastWrite;
    this.pages = answerPages(text, this.layout);
    this.final = final;
    if (this.advancing) return this.lastWrite;
    if (final || !this.shown) {
      clearTimeout(this.timer);
      this.render();
    } else if (!this.timer) {
      this.timer = setTimeout(() => this.render(), UPDATE_MS);
    }
    return this.lastWrite;
  }

  stop(): void {
    this.stopped = true;
    this.complete();
    clearTimeout(this.timer);
  }

  private render(): void {
    this.timer = undefined;
    if (this.stopped) return;
    const page = this.pages[this.index] ?? '';
    if (page && page !== this.shown) {
      this.lastWrite = this.write(page, !this.shown).catch(() => undefined);
      this.shown = page;
    }
    if (this.index + 1 < this.pages.length) {
      this.advancing = true;
      this.timer = setTimeout(() => {
        this.index++;
        this.shown = '';
        this.advancing = false;
        this.render();
      }, PAGE_MS);
    } else if (this.final) {
      void this.lastWrite.then(this.complete);
      this.timer = setTimeout(this.clear, this.ttlSeconds * 1000);
    }
  }
}
