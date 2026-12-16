# Драйвер SSD1306 72x40 с теневым буфером и системными экранами.
# Инициализация по образцу U8g2 ssd1306_72x40_er.
import framebuf
import time
from machine import I2C, Pin

from . import packbits
from .protocol import (SCREEN_W, SCREEN_H, SCREEN_PAGES, ENC_RAW, ENC_PACKBITS, check_rect,
                       ST_OK, ST_BAD_LENGTH, ST_OUT_OF_BOUNDS, ST_DECODE_ERROR, ST_HW_ERROR)

_FRAME_HDR = 5

# Те же глифы 5×7, что в часах приложения.
_CLOCK_GLYPHS = {
    '0': bytes((62, 81, 73, 69, 62)),
    '1': bytes((0, 66, 127, 64, 0)),
    '2': bytes((66, 97, 81, 73, 70)),
    '3': bytes((33, 65, 69, 75, 49)),
    '4': bytes((24, 20, 18, 127, 16)),
    '5': bytes((39, 69, 69, 69, 57)),
    '6': bytes((60, 74, 73, 73, 48)),
    '7': bytes((1, 113, 9, 5, 3)),
    '8': bytes((54, 73, 73, 73, 54)),
    '9': bytes((6, 73, 73, 41, 30)),
    ':': bytes((0, 54, 54, 0, 0)),
    '.': bytes((0, 96, 96, 0, 0)),
    ' ': bytes((0, 0, 0, 0, 0)),
    'П': bytes((127, 1, 1, 1, 127)),
    'Н': bytes((127, 8, 8, 8, 127)),
    'В': bytes((127, 73, 73, 73, 54)),
    'Т': bytes((1, 1, 127, 1, 1)),
    'С': bytes((62, 65, 65, 65, 34)),
    'Р': bytes((127, 9, 9, 9, 6)),
    'Ч': bytes((7, 8, 8, 8, 127)),
    'Б': bytes((127, 73, 73, 73, 49)),
}
_CLOCK_MICRO = {
    '0': bytes((31, 17, 31)),
    '1': bytes((18, 31, 16)),
    '2': bytes((29, 21, 23)),
    '3': bytes((21, 21, 31)),
    '4': bytes((7, 4, 31)),
    '5': bytes((23, 21, 29)),
    '6': bytes((31, 21, 28)),
    '7': bytes((1, 29, 3)),
    '8': bytes((31, 21, 31)),
    '9': bytes((7, 21, 31)),
    ':': bytes((0, 10, 0)),
    '.': bytes((0, 16, 0)),
    ' ': bytes((0, 0, 0)),
    'П': bytes((31, 1, 31)),
    'Н': bytes((31, 4, 31)),
    'В': bytes((31, 21, 10)),
    'Т': bytes((1, 31, 1)),
    'С': bytes((14, 17, 17)),
    'Р': bytes((31, 5, 2)),
    'Ч': bytes((3, 6, 31)),
    'Б': bytes((31, 21, 9)),
}
_CLOCK_SMALL = {
    '0': bytes((30, 33, 33, 30)),
    '1': bytes((0, 34, 63, 32)),
    '2': bytes((49, 41, 41, 38)),
    '3': bytes((33, 37, 37, 26)),
    '4': bytes((15, 8, 8, 63)),
    '5': bytes((39, 37, 37, 25)),
    '6': bytes((30, 41, 41, 16)),
    '7': bytes((1, 49, 9, 7)),
    '8': bytes((26, 37, 37, 26)),
    '9': bytes((6, 41, 41, 30)),
    ':': bytes((0, 18, 0, 0)),
    '.': bytes((0, 32, 0, 0)),
    ' ': bytes((0, 0, 0, 0)),
    'П': bytes((63, 1, 1, 63)),
    'Н': bytes((63, 8, 8, 63)),
    'В': bytes((63, 37, 37, 26)),
    'Т': bytes((1, 63, 1, 1)),
    'С': bytes((30, 33, 33, 18)),
    'Р': bytes((63, 9, 9, 6)),
    'Ч': bytes((3, 4, 4, 63)),
    'Б': bytes((63, 37, 37, 25)),
}
_WEEKDAYS = ("ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС")


class Display:
    def __init__(self, cfg):
        self.cfg = cfg
        self.addr = cfg.oled_addr
        self.off = cfg.oled_col_offset
        self.pad = cfg.oled_pad
        self.buf = bytearray(SCREEN_W * SCREEN_PAGES)  # теневой буфер MONO_VLSB
        self.fb = framebuf.FrameBuffer(self.buf, SCREEN_W, SCREEN_H, framebuf.MONO_VLSB)
        self._tmp = bytearray(SCREEN_W * SCREEN_PAGES)  # распаковка PackBits
        self._tmv = memoryview(self._tmp)
        self._clock_fb = framebuf.FrameBuffer(self._tmp, SCREEN_W, SCREEN_H, framebuf.MONO_VLSB)
        self._cmd = bytearray(2)
        self._win = bytearray(7)
        self._ctl = b"\x40"
        self._vec = [self._ctl, None]
        self.on = False
        self.sleeping = False
        self.available = False  # экран ответил по I2C; без него BLE всё равно стартует
        self.contrast = cfg.oled_contrast
        self.i2c = I2C(cfg.i2c_id, sda=Pin(cfg.i2c_sda), scl=Pin(cfg.i2c_scl), freq=cfg.i2c_freq)
        # При подаче питания OLED просыпается позже ESP32: несколько попыток с паузой
        for _ in range(10):
            if self.try_init():
                break
            time.sleep_ms(100)
        else:
            print("[okko] display: no OLED at 0x%02X, will retry" % self.addr)

    def try_init(self):
        try:
            self.init()
            return True
        except OSError:
            self.available = False
            return False

    def _c(self, *cmds):
        c = self._cmd
        for b in cmds:
            c[1] = b
            self.i2c.writeto(self.addr, c)

    def init(self):
        m = self.cfg.mirror
        seg = 0xA0 if "h" in m else 0xA1
        com = 0xC0 if "v" in m else 0xC8
        self._c(0xAE, 0xD5, 0x80, 0xA8, 0x27, 0xD3, self.pad, 0x40, 0x8D, 0x14,
                0x20, 0x00, seg, com, 0xDA, 0x12, 0x81, self.contrast,
                0xD9, 0x22, 0xDB, 0x20, 0xAD, 0x30, 0x2E, 0xA4, 0xA6)
        self.flush()
        if not self.sleeping:
            self.power(True)
        self.available = True

    def _window(self, x, page, w, h):
        b = self._win
        b[0] = 0x00
        b[1] = 0x21
        b[2] = self.off + self.pad + x
        b[3] = self.off + self.pad + x + w - 1
        b[4] = 0x22
        b[5] = page
        b[6] = page + h - 1
        self.i2c.writeto(self.addr, b)

    def _send(self, x, page, w, h, data):
        self._window(x, page, w, h)
        self._vec[1] = data
        self.i2c.writevto(self.addr, self._vec)

    def flush(self):
        self._send(0, 0, SCREEN_W, SCREEN_PAGES, self.buf)

    def _check(self):
        # Экран не отвечает: в I2C не ходим, буфер сохраняется и выводится при восстановлении
        if not self.available:
            raise OSError(19)

    def set_brightness(self, level):
        if level:
            self.contrast = level
        if self.sleeping:
            return
        if level == 0:
            self._c(0xAE)
            self.on = False
        else:
            self._c(0x81, level, 0xAF)
            self.on = True

    def power(self, on):
        self._c(0xAF if on else 0xAE)
        self.on = on

    def sleep(self):
        self.sleeping = True
        if self.available and self.on:
            self.power(False)

    def wake(self):
        if not self.sleeping:
            return
        self.sleeping = False
        if self.available:
            self._c(0x81, self.contrast)
            self.flush()
            self.power(True)

    def _clock_line(self, text, y, scale, glyphs):
        advance = len(glyphs['0']) + 1
        x = (SCREEN_W - (len(text) * advance - 1) * scale) // 2
        for char in text:
            for column, bits in enumerate(glyphs[char]):
                for row in range(advance + 1):
                    if bits & (1 << row):
                        self._clock_fb.fill_rect(x + column * scale, y + row * scale, scale, scale, 1)
            x += advance * scale

    def show_clock(self, now, layout):
        zoom, dx, dy = layout
        # Как в screenRender.ts: маленькие глифы рисуем сразу в целых пикселях.
        glyphs = _CLOCK_MICRO if zoom < 80 else _CLOCK_SMALL if zoom < 100 else _CLOCK_GLYPHS
        size = min(zoom, 100)
        self._clock_fb.fill(0)
        self._clock_line("%02d:%02d" % (now[3], now[4]), 20 - (16 * size + 50) // 100, 2, glyphs)
        date = "%s %02d.%02d" % (_WEEKDAYS[now[6]], now[2], now[1])
        self._clock_line(date, 20 + (6 * size + 50) // 100, 1, glyphs)
        zoom = max(zoom, 100)
        if zoom == 100 and dx == 0 and dy == 0:
            self.buf[:] = self._tmp
        else:
            self.fb.fill(0)
            for y in range(SCREEN_H):
                sy = ((2*y - SCREEN_H + 1 - 2*dy)*100 + SCREEN_H*zoom) // (2*zoom)
                if 0 <= sy < SCREEN_H:
                    for x in range(SCREEN_W):
                        sx = ((2*x - SCREEN_W + 1 - 2*dx)*100 + SCREEN_W*zoom) // (2*zoom)
                        if 0 <= sx < SCREEN_W and self._clock_fb.pixel(sx, sy):
                            self.fb.pixel(x, y, 1)
        if self.available and self.on:
            self.flush()

    def clear(self):
        self.fb.fill(0)
        if self.sleeping:
            return
        self._check()
        self.flush()

    def frame(self, p):
        """Обработчик FRAME. p — payload (memoryview). Возвращает статус RESULT."""
        if len(p) < _FRAME_HDR:
            return ST_BAD_LENGTH
        x = p[0]
        page = p[1]
        w = p[2]
        h = p[3]
        enc = p[4]
        if not check_rect(x, page, w, h):
            return ST_OUT_OF_BOUNDS
        n = w * h
        data = p[_FRAME_HDR:]
        if enc == ENC_RAW:
            if len(data) != n:
                return ST_BAD_LENGTH
        elif enc == ENC_PACKBITS:
            if packbits.decode_into(data, self._tmp, n) != n:
                return ST_DECODE_ERROR
            data = self._tmv[:n]
        else:
            return ST_DECODE_ERROR
        buf = self.buf
        for r in range(h):
            o = (page + r) * SCREEN_W + x
            buf[o:o + w] = data[r * w:r * w + w]
        if self.sleeping:
            return ST_OK
        if not self.available:
            return ST_HW_ERROR
        self._send(x, page, w, h, data)
        return ST_OK

    # --- системные экраны (встроенный шрифт 8x8, 9 символов в строке) ---

    def _text(self, lines):
        try:
            self._draw_text(lines)
        except OSError:
            self.available = False

    def _draw_text(self, lines):
        fb = self.fb
        fb.fill(0)
        y = (SCREEN_H - 10 * len(lines)) // 2 + 1
        for s in lines:
            fb.text(s, max(0, (SCREEN_W - 8 * len(s)) // 2), y, 1)
            y += 10
        if self.sleeping:
            return
        self._check()
        if not self.on:
            self._c(0xAF)
            self.on = True
        self.flush()

    def show_passkey(self, code):
        print("[okko] passkey %06d" % code)
        self._text(("PAIR", "%06d" % code))

    def show_no_link(self):
        if self.cfg.show_no_link:
            self._text(("NO LINK",))
        else:
            self.fb.fill(0)
            try:
                self.power(False)
            except OSError:
                self.available = False

    def show_error(self, msg):
        self._text(("ERROR", msg[:9]))

    def test_pattern(self):
        """Рамка по краю и диагональ: проверка смещения столбцов, 40 строк и зеркала."""
        fb = self.fb
        fb.fill(0)
        fb.rect(0, 0, SCREEN_W, SCREEN_H, 1)
        fb.line(0, 0, 15, 15, 1)
        fb.text("R", SCREEN_W - 12, 4, 1)
        self.flush()
