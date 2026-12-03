"""Валидация server/case_5 (stt).

Стратегии:
- regex по протоколу ИИ и логу сервера;
- БИНАРНЫЙ артефакт: ИИ обязан сохранить аудиофайл, который отправлял на
  /stt — валидатор парсит WAV-заголовок (RIFF/WAVE), а не ищет текст;
- живой replay: health-check после сессии.

Запуск: python .agents/tests/server/case_5/validation.py
"""

import struct
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, http_json, read_artifact,
                     require_regex)

BASE_URL = "http://localhost:8787"


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")
    server = read_artifact(CASE_DIR, "artifacts/server.log", report, "лог сервера записан")

    require_regex(report, ai, r"curl[^\n]*/stt", "ИИ выполнил curl к /stt")
    require_regex(report, ai, r"501", "ИИ зафиксировал 501 (провайдер не настроен)")
    require_regex(report, ai, r"X-Sample-Rate", "ИИ проверял заголовок X-Sample-Rate")
    require_regex(report, server, r'"POST /stt HTTP/1\.1" 501', "сервер залогировал POST /stt → 501")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    wav_path = CASE_DIR / "artifacts/test_audio.wav"
    if report.check("артефакт test_audio.wav существует и не пуст",
                    wav_path.is_file() and wav_path.stat().st_size > 44):
        header = wav_path.read_bytes()[:44]
        is_wav = header[:4] == b"RIFF" and header[8:12] == b"WAVE"
        report.check("артефакт — валидный WAV (RIFF/WAVE заголовок)", is_wav,
                     f"первые байты: {header[:12]!r}")
        if is_wav:
            sample_rate = struct.unpack("<I", header[24:28])[0]
            report.check("артефакт: разумная частота дискретизации (8–48 кГц)",
                         8000 <= sample_rate <= 48000, f"sample_rate={sample_rate}")

    status, body = http_json("GET", f"{BASE_URL}/health", timeout=10)
    report.check("replay: сервер жив после сессии ИИ (GET /health → ok)",
                 status == 200 and isinstance(body, dict) and body.get("ok") is True,
                 f"status={status}")

    report.finish()


if __name__ == "__main__":
    main()
