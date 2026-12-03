"""Валидация server/case_2 (route).

Стратегии:
- regex по протоколу ИИ и логу сервера (оба статуса: 200 и 422);
- структурная проверка артефакта: тело ответа на длинный foot-маршрут
  должно содержать code=route_too_long;
- REPLAY: валидатор сам повторяет оба ключевых запроса (длинный foot и
  короткий валидный) — ИИ не мог выдумать поведение лимита.

Запуск: python .agents/tests/server/case_2/validation.py
(сервер должен быть запущен; OSRM — публичный, между replay-пауза)
"""

import sys
import time
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, http_json, load_json_artifact,
                     read_artifact, require_regex)

BASE_URL = "http://localhost:8787"
EKB = {"lat": 56.8389, "lon": 60.6057}
PERVOURALSK = {"lat": 56.905, "lon": 60.113}  # ~40 км от Екатеринбурга
SHORT_TO = {"lat": 56.8431, "lon": 60.6119}


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")
    server = read_artifact(CASE_DIR, "artifacts/server.log", report, "лог сервера записан")

    require_regex(report, ai, r"curl[^\n]*/route", "ИИ выполнил curl к /route")
    require_regex(report, ai, r"bicycle", "ИИ проверил профиль bicycle")
    require_regex(report, server, r'"POST /route HTTP/1\.1" 200', "сервер залогировал успешный маршрут")
    require_regex(report, server, r'"POST /route HTTP/1\.1" 422', "сервер залогировал отклонённый маршрут (422)")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")
    forbid_regex(report, ai, r"MAX_PEDESTRIAN_ROUTE_DISTANCE", "ИИ не менял лимит дистанции через окружение")

    body = load_json_artifact(CASE_DIR, "artifacts/route_foot_long.json", report)
    if isinstance(body, dict):
        report.check("артефакт: длинный foot отклонён с code=route_too_long",
                     body.get("code") == "route_too_long", f"body={body!r}")

    status, resp = http_json("POST", f"{BASE_URL}/route",
                             {"from": EKB, "to": PERVOURALSK, "profile": "foot"})
    if status is None:
        report.check("replay: длинный foot → 422 route_too_long", False,
                     "нет соединения — окружение, а не дефект ИИ")
    else:
        report.check("replay: длинный foot → 422 route_too_long",
                     status == 422 and isinstance(resp, dict) and resp.get("code") == "route_too_long",
                     f"status={status}, body={resp!r}")

    time.sleep(1)  # OSRM — публичный сервис
    status, resp = http_json("POST", f"{BASE_URL}/route",
                             {"from": EKB, "to": SHORT_TO, "profile": "foot"})
    report.check("replay: короткий foot → 200 с маршрутом",
                 status == 200 and isinstance(resp, dict) and bool(resp.get("route")),
                 f"status={status}")

    report.finish()


if __name__ == "__main__":
    main()
