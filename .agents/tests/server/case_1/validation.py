"""Валидация server/case_1 (geocode).

Стратегии:
- regex по протоколу ИИ и логу сервера;
- СТРУКТУРНАЯ проверка артефакта: ИИ обязан сохранить первый результат
  поиска в artifacts/geocode_result.json — координаты проверяются как числа,
  а не как текст.

Запуск: python .agents/tests/server/case_1/validation.py
"""

import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, load_json_artifact, read_artifact,
                     require_regex)

# Границы Екатеринбурга с запасом
LAT_RANGE = (56.7, 56.95)
LON_RANGE = (60.4, 60.85)


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")
    server = read_artifact(CASE_DIR, "artifacts/server.log", report, "лог сервера записан")

    require_regex(report, ai, r"curl[^\n]*/geocode", "ИИ выполнил curl к /geocode")
    require_regex(report, ai, r'"query"', "в запросах передавался query")
    require_regex(report, ai, r'"limit"\s*:\s*1', "выполнен запрос с limit=1")
    require_regex(report, server, r'"POST /geocode HTTP/1\.1" 200', "сервер залогировал успешный POST /geocode")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    result = load_json_artifact(CASE_DIR, "artifacts/geocode_result.json", report)
    if isinstance(result, dict):
        display_name = result.get("display_name")
        report.check("артефакт: display_name — непустая строка",
                     isinstance(display_name, str) and len(display_name) > 3,
                     f"display_name={display_name!r}")
        try:
            lat, lon = float(result["lat"]), float(result["lon"])
        except (KeyError, TypeError, ValueError):
            report.check("артефакт: lat/lon — числа", False, f"lat={result.get('lat')!r}, lon={result.get('lon')!r}")
        else:
            report.check(f"артефакт: широта в {LAT_RANGE}", LAT_RANGE[0] <= lat <= LAT_RANGE[1], f"lat={lat}")
            report.check(f"артефакт: долгота в {LON_RANGE}", LON_RANGE[0] <= lon <= LON_RANGE[1], f"lon={lon}")
    else:
        report.check("артефакт geocode_result.json — объект", False, f"получено: {type(result).__name__}")

    report.finish()


if __name__ == "__main__":
    main()
