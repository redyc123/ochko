"""Валидация okko/case_1 (packbits).

Стратегии:
- regex по протоколу ИИ;
- БАЙТОВАЯ проверка артефакта: roundtrip (original == unpacked) и
  компактность сжатия считаются по реальным байтам из packbits_case.json.

Запуск: python .agents/tests/okko/case_1/validation.py
"""

import re
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, load_json_artifact, read_artifact,
                     require_regex)

BLACK_FRAME = bytes(360)  # чёрный кадр 72×40


def _parse_hex(value) -> bytes | None:
    if not isinstance(value, str):
        return None
    cleaned = re.sub(r"[^0-9a-fA-F]", "", value)
    if not cleaned or len(cleaned) % 2:
        return None
    try:
        return bytes.fromhex(cleaned)
    except ValueError:
        return None


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")

    require_regex(report, ai, r"python3|uv run python", "ИИ реально выполнял код")
    require_regex(report, ai, r"packbits", "вызывался реальный модуль packbits")
    require_regex(report, ai, r"12[78]|129", "проверялись граничные длины (127/128/129)")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    data = load_json_artifact(CASE_DIR, "artifacts/packbits_case.json", report)
    if isinstance(data, dict):
        original = _parse_hex(data.get("original_hex"))
        packed = _parse_hex(data.get("packed_hex"))
        unpacked = _parse_hex(data.get("unpacked_hex"))
        if report.check("артефакт: все три поля — валидный hex",
                        all(b is not None for b in (original, packed, unpacked))):
            report.check("артефакт: исходник — действительно 360 байт 0x00",
                         original == BLACK_FRAME, f"len={len(original)}")
            report.check("roundtrip: unpacked == original побайтово",
                         unpacked == original,
                         f"len {len(unpacked)} vs {len(original)}")
            report.check(f"сжатие: packed ({len(packed)} байт) сильно меньше 360",
                         0 < len(packed) < 60,
                         f"packed={len(packed)} байт")
    else:
        report.check("packbits_case.json — объект", False, f"получено: {type(data).__name__}")

    report.finish()


if __name__ == "__main__":
    main()
