"""Валидация server/case_4 (agent).

Стратегии:
- regex по протоколу ИИ и логу сервера;
- ПРОВЕРКА СОСТОЯНИЯ ХРАНИЛИЩА: валидатор извлекает session_id из протокола
  ИИ и обращается к /agent с ним — сервер хранит сессии в памяти, поэтому
  живой session_id доказывает, что сессия реально была создана, а не
  придумана ИИ. Это аналог проверки записи в БД для in-memory хранилища.

Запуск: python .agents/tests/server/case_4/validation.py
(сервер должен быть запущен с ТЕМ ЖЕ процессом, что обслуживал ИИ, —
иначе сессия не найдётся; LLM-вызов replay занимает до 60 с)
"""

import re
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

    require_regex(report, ai, r"curl[^\n]*/agent", "ИИ выполнил curl к /agent")
    require_regex(report, ai, r'"user_text"', "передавался user_text")
    require_regex(report, ai, r'"display"', "проверялась структура reply (display)")
    require_regex(report, ai, r'"position"', "выполнен запрос с position в context")
    require_regex(report, server, r'"POST /agent HTTP/1\.1" 200', "сервер залогировал успешный POST /agent")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")
    forbid_regex(report, ai, r"GIGA_CHAT_AUTH_TOKEN=[^\s\"']{10,}", "токен GigaChat не засвечен в протоколе")

    match = re.search(r'"session_id"\s*:\s*"([0-9a-fA-F-]{8,})"', ai)
    if report.check("в протоколе есть session_id", match is not None):
        session_id = match.group(1)
        status, body = http_json("POST", f"{BASE_URL}/agent",
                                 {"session_id": session_id, "user_text": "ping",
                                  "context": {}}, timeout=60)
        if status is None:
            report.check("replay: session_id ИИ существует на сервере", False,
                         "нет соединения или сервер перезапущен — окружение, а не дефект ИИ")
        else:
            report.check("replay: сервер принял session_id ИИ и вернул тот же",
                         status == 200 and isinstance(body, dict)
                         and body.get("session_id") == session_id,
                         f"status={status}, session_id={body.get('session_id') if isinstance(body, dict) else body!r}")

    report.finish()


if __name__ == "__main__":
    main()
