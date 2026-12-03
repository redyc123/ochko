"""Валидация client/case_2 (nav polyline).

Стратегии:
- regex по протоколу (реальный модуль, эталонный вектор, граничные входы);
- ЧИСЛОВАЯ проверка артефакта: декодированные координаты сверяются
  с эталоном спецификации Google polyline с точностью 1e-5.

Запуск: python .agents/tests/client/case_2/validation.py
"""

import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, load_json_artifact, read_artifact,
                     require_regex)

EXPECTED = [(38.5, -120.2), (40.7, -120.95), (43.252, -126.453)]
EPSILON = 1e-5


def _point(item) -> tuple[float, float] | None:
    if isinstance(item, dict):
        lat, lon = item.get("lat"), item.get("lon")
    elif isinstance(item, (list, tuple)) and len(item) >= 2:
        lat, lon = item[0], item[1]
    else:
        return None
    try:
        return float(lat), float(lon)
    except (TypeError, ValueError):
        return None


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")

    require_regex(report, ai, r"npx tsx|tsx |node ", "ИИ реально выполнял код")
    require_regex(report, ai, r"nav/polyline", "вызывался реальный модуль nav/polyline")
    require_regex(report, ai, r"_p~iF~ps\|U", "использовался эталонный вектор спецификации")
    require_regex(report, ai, r"(?i)пуст|empty", "проверялась пустая строка")
    forbid_regex(report, ai, r"jest\.mock|describe\(|it\(", "ИИ не подменял ручное тестирование jest-тестами")

    data = load_json_artifact(CASE_DIR, "artifacts/polyline_decode.json", report)
    if isinstance(data, list):
        report.check(f"декодировано {len(EXPECTED)} точки", len(data) == len(EXPECTED),
                     f"получено точек: {len(data)}")
        points = [_point(item) for item in data]
        for idx, (expected, actual) in enumerate(zip(EXPECTED, points)):
            ok = actual is not None and abs(actual[0] - expected[0]) <= EPSILON \
                and abs(actual[1] - expected[1]) <= EPSILON
            report.check(f"точка {idx}: {expected} (±{EPSILON})", ok, f"получено: {actual!r}")
    else:
        report.check("polyline_decode.json — массив точек", False,
                     f"получено: {type(data).__name__}")

    report.finish()


if __name__ == "__main__":
    main()
