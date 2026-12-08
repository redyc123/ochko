# Кнопка: прерывание по обоим фронтам будит задачу, опрос идёт только пока жест не завершён.
import asyncio
import time
from machine import Pin

from .gesture import Gesture


class Button:
    def __init__(self, cfg, on_event, on_press=None):
        self.cfg = cfg
        self.on_event = on_event
        self.on_press = on_press
        self.pin = Pin(cfg.button_pin, Pin.IN, Pin.PULL_UP)
        self.g = Gesture(cfg.debounce_ms, cfg.hold_ms, cfg.double_ms)
        self.flag = asyncio.ThreadSafeFlag()
        self.pin.irq(self._irq, Pin.IRQ_FALLING | Pin.IRQ_RISING)

    def _irq(self, _pin):
        self.flag.set()

    async def run(self):
        g = self.g
        pin = self.pin
        poll = self.cfg.button_poll_ms
        was_pressed = False
        while True:
            await self.flag.wait()
            while True:
                pressed = pin.value() == 0
                if pressed and not was_pressed and self.on_press:
                    self.on_press()
                was_pressed = pressed
                for ev in g.update(pressed, time.ticks_ms()):
                    self.on_event(ev)
                if not g.busy():
                    break
                await asyncio.sleep_ms(poll)
