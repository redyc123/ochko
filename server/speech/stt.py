from __future__ import annotations

import asyncio
from dataclasses import dataclass
from pathlib import Path
from threading import Lock

MODEL_DIR = Path(__file__).resolve().parents[1] / ".models" / "whisper-small"
MODEL_FILES = ("config.json", "tokenizer.json", "vocabulary.txt", "model.bin")


def model_ready(directory: Path) -> bool:
    return all((directory / name).is_file() and (directory / name).stat().st_size > 0
               for name in MODEL_FILES)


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

    def load(self):
        with self._lock:
            if self._model is None:
                if not model_ready(MODEL_DIR):
                    raise STTError("Модель Whisper не установлена. В server выполните uv run python -m speech.prepare")
                from faster_whisper import WhisperModel

                self._model = WhisperModel(
                    str(MODEL_DIR), device="cpu", compute_type="int8", local_files_only=True,
                )
            return self._model

    async def transcribe(self, pcm: bytes, sample_rate: int) -> Transcription:
        return await asyncio.to_thread(self._transcribe, pcm)

    def _transcribe(self, pcm: bytes) -> Transcription:
        import numpy as np

        audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
        if not audio.any():
            return Transcription("")
        model = self.load()
        with self._lock:
            segments, _ = model.transcribe(
                audio, language="ru", vad_filter=True, condition_on_previous_text=False,
            )
            return Transcription(" ".join(segment.text.strip() for segment in segments).strip())
