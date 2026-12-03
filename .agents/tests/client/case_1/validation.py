"""Валидация client/case_1 (ble frame protocol).

Стратегии:
- regex по протоколу (реальный encodeFrame, сверка с PROTOCOL.md);
- БАЙТОВАЯ проверка артефактов: два hex-дампа чёрного кадра сравниваются
  как байты (детерминизм) и по размеру (PackBits должен сжимать);
- кросс-проверка с контрактом: первые байты кадра сверяются с hex-примером
  из okko/docs/PROTOCOL.md, если его удаётся извлечь.

Запуск: python .agents/tests/client/case_1/validation.py
"""

import re
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (REPO_ROOT, Report, forbid_regex, read_artifact,
                     require_regex)

RAW_FRAME_BYTES = 72 * 40 // 8  # 360 байт несжатого битмапа


def _parse_hex(text: str) -> bytes | None:
    cleaned = re.sub(r"[^0-9a-fA-F]", "", text)
    if not cleaned or len(cleaned) % 2:
        return None
    try:
        return bytes.fromhex(cleaned)
    except ValueError:
        return None


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")

    require_regex(report, ai, r"npx tsx|tsx |node ", "ИИ реально выполнял код")
    require_regex(report, ai, r"protocol/frame|encodeFrame", "вызывался реальный encodeFrame")
    require_regex(report, ai, r"PROTOCOL\.md", "ИИ сверялся с контрактом PROTOCOL.md")
    forbid_regex(report, ai, r"jest\.mock|describe\(|it\(", "ИИ не подменял ручное тестирование jest-тестами")

    hex1 = read_artifact(CASE_DIR, "artifacts/black_frame_1.hex", report)
    hex2 = read_artifact(CASE_DIR, "artifacts/black_frame_2.hex", report)
    frame1, frame2 = _parse_hex(hex1), _parse_hex(hex2)

    if report.check("оба hex-артефакта — валидный hex", frame1 is not None and frame2 is not None):
        report.check("детерминизм: два кодирования чёрного кадра совпадают побайтово",
                     frame1 == frame2,
                     f"len {len(frame1)} vs {len(frame2)}")
        report.check(f"чёрный кадр сжат: {len(frame1)} байт < {RAW_FRAME_BYTES} сырых",
                     0 < len(frame1) < RAW_FRAME_BYTES,
                     f"len={len(frame1)}")
    else:
        frame1 = None

    # Кросс-проверка с контрактом: ищем в PROTOCOL.md hex-пример чёрного кадра.
    proto_md = (REPO_ROOT / "okko/docs/PROTOCOL.md").read_text(encoding="utf-8")
    examples = [bytes.fromhex(m.group(1).replace(" ", "").replace("\n", ""))
                for m in re.finditer(r"```(?:hex)?\s*\n((?:[0-9a-fA-F]{2}[ \n]?)+)```", proto_md)]
    if frame1 and examples:
        matched = any(frame1 == ex or frame1.startswith(ex[:4]) for ex in examples if len(ex) >= 4)
        report.check("кадр совпадает с одним из hex-примеров PROTOCOL.md", matched,
                     f"примеров в доке: {len(examples)}, кадр: {frame1[:8].hex()}…")
    else:
        print("[SKIP] кросс-проверка с PROTOCOL.md: hex-примеры не извлечены или нет артефакта")

    report.finish()


if __name__ == "__main__":
    main()
