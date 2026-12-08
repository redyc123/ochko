from __future__ import annotations

import asyncio
from threading import Lock

from dataclasses import dataclass


@dataclass
class Transcription:
    text: str
    confidence: float | None = None


class SpeechToText:
    """Базовый класс провайдера распознавания речи."""

    async def transcribe(self, pcm: bytes, sample_rate: int) -> Transcription:
        raise NotImplementedError


class UnconfiguredSpeechToText(SpeechToText):
    """Заглушка по умолчанию: ключи не заданы, распознавание недоступно."""

    def __init__(self, message: str = "STT не настроен: добавьте ключ провайдера распознавания.") -> None:
        self.message = message

    async def transcribe(self, pcm: bytes, sample_rate: int) -> Transcription:
        raise STTError(self.message)


class STTError(Exception):
    pass

class WhisperSpeechToText(SpeechToText):
    def __init__(self) -> None:
        self._model = None
        self._lock = Lock()

    async def transcribe(self, pcm: bytes, sample_rate: int) -> Transcription:
        return await asyncio.to_thread(self._transcribe, pcm)

    def _transcribe(self, pcm: bytes) -> Transcription:
        import numpy as np
        from faster_whisper import WhisperModel

        audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
        if not audio.any():
            return Transcription("")
        with self._lock:
            if self._model is None:
                self._model = WhisperModel("small", device="cpu", compute_type="int8")
            segments, _ = self._model.transcribe(
                audio, language="ru", vad_filter=True, condition_on_previous_text=False,
            )
            return Transcription(" ".join(segment.text.strip() for segment in segments).strip())
