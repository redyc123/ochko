import hashlib
import sys
from unittest.mock import patch, Mock

import pytest


class Frame:
    def __init__(self):
        self.data = bytearray(360)

    def fill(self, value):
        self.data[:] = bytes([value]) * 360

    def pixel(self, x, y, value=None):
        index = (y // 8) * 72 + x
        mask = 1 << (y % 8)
        if value is None:
            return self.data[index] & mask
        assert value == 1
        self.data[index] |= mask

    def fill_rect(self, x, y, w, h, value):
        for row in range(y, y + h):
            for col in range(x, x + w):
                self.pixel(col, row, value)


# Эталонные кадры renderScreen для ВС 25.10, 09:05 со смещением (-2, 1).
@pytest.mark.parametrize("zoom, expected", [
    (60, "a4bb91dee1e888547f31f8c9433a357f01da4e653a5036f72c1c9dec3c20ba7c"),
    (70, "c740ce0c7157c2dd1c659b60e3f67d64255293fe710ae2ff142bc0f1767d4aa5"),
    (80, "09d017bf0dc2ca1a401d48f5569143bbdb8d1fffc55d671c0ce6ae2a7db55a7e"),
    (90, "04cf1cadb649b88ec2b44efb76992e0bb9136bd4e90009919470e468bd47ca08"),
    (100, "dc013a046255cbad8b921966e7a7fc4b30f90b982451683fdf9129f13ac25e64"),
    (140, "96d47e4e47d4a581094c5151f897b0255d4a50582ce8cd55d36433aef1a28d93"),
])
def test_local_clock_matches_preview(zoom, expected):
    with patch.dict(sys.modules, {"machine": Mock(), "framebuf": Mock()}):
        from okko.display import Display
    display = Display.__new__(Display)
    display.available = False
    display.fb = Frame()
    display.buf = display.fb.data
    display._clock_fb = Frame()
    display._tmp = display._clock_fb.data
    display.show_clock((2026, 10, 25, 9, 5, 0, 6), (zoom, -2, 1))
    assert hashlib.sha256(display.buf).hexdigest() == expected
