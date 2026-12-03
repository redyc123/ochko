"""Валидация client/case_0 (nav geo).

Стратегии:
- regex по протоколу: ИИ реально выполнял код и вызывал модуль nav/geo;
- ЧИСЛОВАЯ проверка артефакта: измерения из geo_results.json сверяются
  с эталонами (111 км/градус, ноль, симметрия) — подделать текстом нельзя,
  числа должны сойтись.

Запуск: python .agents/tests/client/case_0/validation.py
"""

import math
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, load_json_artifact, read_artifact,
                     require_regex)

LAT_DEGREE_KM = 111.195  # эталонная длина 1 градуса широты
TOLERANCE = 0.02  # 2%


def _number(value) -> float | None:
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    return num if math.isfinite(num) else None


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")

    require_regex(report, ai, r"npx tsx|tsx |node ", "ИИ реально выполнял код")
    require_regex(report, ai, r"nav/geo", "вызывался реальный модуль nav/geo")
    forbid_regex(report, ai, r"jest\.mock|describe\(|it\(", "ИИ не подменял ручное тестирование jest-тестами")

    data = load_json_artifact(CASE_DIR, "artifacts/geo_results.json", report)
    if isinstance(data, dict):
        degree = _number(data.get("degree_lat_km"))
        report.check(f"1 градус широты ≈ {LAT_DEGREE_KM} км (±{TOLERANCE:.0%})",
                     degree is not None and abs(degree - LAT_DEGREE_KM) <= LAT_DEGREE_KM * TOLERANCE,
                     f"degree_lat_km={data.get('degree_lat_km')!r}")

        self_dist = _number(data.get("self_distance"))
        report.check("расстояние до самой себя = 0",
                     self_dist is not None and self_dist < 1e-6,
                     f"self_distance={data.get('self_distance')!r}")

        ab, ba = _number(data.get("distance_ab")), _number(data.get("distance_ba"))
        report.check("расстояние симметрично (|ab − ba| < 1e-6 км)",
                     ab is not None and ba is not None and abs(ab - ba) < 1e-6,
                     f"ab={ab!r}, ba={ba!r}")

        pole = _number(data.get("pole_distance"))
        report.check("граничная координата (полюс) не даёт NaN/Infinity",
                     pole is not None and pole >= 0,
                     f"pole_distance={data.get('pole_distance')!r}")
    else:
        report.check("geo_results.json — объект с измерениями", False,
                     f"получено: {type(data).__name__}")

    report.finish()


if __name__ == "__main__":
    main()
