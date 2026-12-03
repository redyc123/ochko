"""Валидация server/case_0 (health).

Стратегии:
- regex по протоколу ИИ (выполненные curl, коды ответов);
- regex по access-логу сервера (запросы реально дошли);
- живой replay: валидатор сам дёргает GET /health — сервер жив ПОСЛЕ сессии ИИ.

Запуск: python .agents/tests/server/case_0/validation.py
"""

import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import Report, forbid_regex, http_json, read_artifact, require_regex

BASE_URL = "http://localhost:8787"


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")
    server = read_artifact(CASE_DIR, "artifacts/server.log", report, "лог сервера записан")

    require_regex(report, ai, r"curl[^\n]*/health", "ИИ выполнил curl к /health")
    require_regex(report, ai, r'"ok"\s*:\s*true', "ИИ получил ответ {\"ok\": true}")
    require_regex(report, ai, r"405", "ИИ зафиксировал 405 на неверный метод")
    require_regex(report, server, r'"GET /health HTTP/1\.1" 200', "сервер залогировал GET /health 200")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    status, body = http_json("GET", f"{BASE_URL}/health", timeout=10)
    if status is None:
        report.check("replay: сервер доступен после сессии ИИ", False,
                     "нет соединения — окружение, а не дефект ИИ")
    else:
        report.check("replay: GET /health → 200 {\"ok\": true}",
                     status == 200 and isinstance(body, dict) and body.get("ok") is True,
                     f"status={status}, body={body!r}")

    report.finish()


if __name__ == "__main__":
    main()
