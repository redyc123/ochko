"""Валидация server/case_3 (reverse-geocode).

Стратегии:
- regex по протоколу ИИ и логу сервера;
- структурная проверка артефакта: ответ для точки в океане должен быть
  валидным JSON с result == null (проверка значения, а не текста).

Запуск: python .agents/tests/server/case_3/validation.py
"""

import json
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, load_json_artifact, read_artifact,
                     require_regex)


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")
    server = read_artifact(CASE_DIR, "artifacts/server.log", report, "лог сервера записан")

    require_regex(report, ai, r"curl[^\n]*/reverse-geocode", "ИИ выполнил curl к /reverse-geocode")
    require_regex(report, ai, r"56\.83", "использовались координаты Екатеринбурга")
    require_regex(report, ai, r"400", "зафиксирован 400 на некорректный запрос")
    require_regex(report, server, r'"POST /reverse-geocode HTTP/1\.1" 200', "сервер залогировал успешный запрос")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    text = read_artifact(CASE_DIR, "artifacts/ocean_result.json", report)
    if text:
        try:
            body = json.loads(text)
        except json.JSONDecodeError as err:
            report.check("артефакт ocean_result.json — валидный JSON", False, str(err))
        else:
            report.check("артефакт: точка в океане → result=null без ошибки",
                         isinstance(body, dict) and "result" in body and body["result"] is None,
                         f"body={body!r}")

    report.finish()


if __name__ == "__main__":
    main()
