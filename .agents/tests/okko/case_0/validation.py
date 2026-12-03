"""Валидация okko/case_0 (protocol v2 FRAME).

Стратегии:
- regex по протоколу ИИ (реальный модуль, PROTOCOL.md, hex-дампы);
- БАЙТОВАЯ проверка артефакта: original_hex и reencoded_hex сравниваются
  как байты — roundtrip не подделать текстом;
- РЕГРЕССИЯ: валидатор сам прогоняет существующие host-тесты прошивки
  (uv run pytest -q tests) — ИИ не должен был сломать/изменить код.

Запуск: python .agents/tests/okko/case_0/validation.py
"""

import re
import subprocess
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (REPO_ROOT, Report, forbid_regex, load_json_artifact,
                     read_artifact, require_regex)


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
    require_regex(report, ai, r"protocol|PROTOCOL", "использовался модуль/контракт протокола")
    require_regex(report, ai, r"(?i)fragment|фрагмент", "проверялась фрагментация")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    data = load_json_artifact(CASE_DIR, "artifacts/frame_roundtrip.json", report)
    if isinstance(data, dict):
        original, reencoded = _parse_hex(data.get("original_hex")), _parse_hex(data.get("reencoded_hex"))
        if report.check("артефакт: original_hex и reencoded_hex — валидный hex",
                        original is not None and reencoded is not None):
            report.check("roundtrip: пакет восстановлен побайтово",
                         original == reencoded,
                         f"{original[:8].hex()}… vs {reencoded[:8].hex()}… (len {len(original)} vs {len(reencoded)})")
    else:
        report.check("frame_roundtrip.json — объект", False, f"получено: {type(data).__name__}")

    proc = subprocess.run(["uv", "run", "pytest", "-q", "tests"],
                          cwd=REPO_ROOT / "okko", capture_output=True, text=True, timeout=300)
    report.check("регрессия: существующие host-тесты прошивки зелёные",
                 proc.returncode == 0, proc.stdout.strip().splitlines()[-1] if proc.stdout else "")

    report.finish()


if __name__ == "__main__":
    main()
