"""Инструменты валидации сессий тестирования, выполненных ИИ.

validation.py каждого кейса УНИКАЛЕН и сам решает, как проверять работу ИИ.
Этот модуль — только набор строительных блоков:

- Report — реестр проверок с выводом [PASS]/[FAIL] и exit code;
- read_artifact / load_json_artifact — файлы, которые ИИ обязан сохранить
  (секция "outputs" в case.json): можно проверять структурно, а не regex;
- require_regex / forbid_regex — regex-проверки по логам (протокол ИИ,
  лог сервера) — один из методов, а не единственный;
- http_json — живой replay: валидатор сам дёргает API и независимо
  подтверждает, что заявленное ИИ поведение реально (лимит маршрутов,
  существование сессии в памяти сервера и т.п.);
- sqlite_query — проверка записей в БД для сервисов с персистентным
  хранилищем (в текущих кейсах БД нет — сессии server в памяти, но для
  будущих кейсов метод доступен).

Типовые стратегии валидации (комбинируй в validation.py кейса):
1. regex по протоколу ИИ — следы действий (curl, hex-дампы, коды ответов);
2. regex по логу сервера — запросы реально дошли до сервиса;
3. структурная проверка артефактов — числа/JSON/бинарники из реальных
   ответов (точность, диапазоны, инварианты);
4. replay — валидатор повторяет ключевой запрос сам и сравнивает;
5. проверка состояния — БД, сессии, файлы, живость сервиса после сессии.
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]


class Report:
    """Реестр проверок: печатает [PASS]/[FAIL], finish() даёт итог и exit code."""

    def __init__(self) -> None:
        self.results: list[bool] = []

    def check(self, desc: str, ok: Any, detail: str = "") -> bool:
        ok = bool(ok)
        line = f"[{'PASS' if ok else 'FAIL'}] {desc}"
        if detail and not ok:
            line += f" — {detail}"
        print(line)
        self.results.append(ok)
        return ok

    def finish(self) -> None:
        print(f"\nИтог: {sum(self.results)}/{len(self.results)} проверок пройдено")
        sys.exit(0 if all(self.results) else 1)


def read_artifact(case_dir: Path, rel: str, report: Report, desc: str = "") -> str:
    """Читает обязательный артефакт кейса; отсутствие/пустота — FAIL."""
    path = case_dir / rel
    ok = path.is_file() and path.stat().st_size > 0
    report.check(desc or f"артефакт существует и не пуст: {rel}", ok)
    return path.read_text(encoding="utf-8", errors="replace") if ok else ""


def load_json_artifact(case_dir: Path, rel: str, report: Report) -> Any:
    """Читает JSON-артефакт; None, если файла нет или JSON битый."""
    text = read_artifact(case_dir, rel, report)
    if not text:
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError as err:
        report.check(f"артефакт {rel} — валидный JSON", False, str(err))
        return None
    report.check(f"артефакт {rel} — валидный JSON", True)
    return data


def require_regex(report: Report, text: str, pattern: str, desc: str) -> bool:
    ok = bool(text) and re.search(pattern, text, re.IGNORECASE) is not None
    return report.check(desc, ok, f"regex {pattern!r} не сработал")


def forbid_regex(report: Report, text: str, pattern: str, desc: str) -> bool:
    hit = re.search(pattern, text, re.IGNORECASE) if text else None
    return report.check(desc, hit is None, f"найдено: {hit.group(0)!r}" if hit else "")


def http_json(method: str, url: str, body: Any = None, timeout: int = 30,
              headers: dict[str, str] | None = None) -> tuple[int | None, Any]:
    """Replay-запрос к живому API. Возвращает (status, json) или (None, None)."""
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        url, data=data, method=method,
        headers={"Content-Type": "application/json", **(headers or {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, json.loads(resp.read() or b"null")
    except urllib.error.HTTPError as err:
        try:
            return err.code, json.loads(err.read() or b"null")
        except Exception:
            return err.code, None
    except OSError:
        return None, None


def sqlite_query(db_path: Path, sql: str, params: tuple = ()) -> list[tuple]:
    """Запрос к SQLite-БД сервиса (для кейсов с персистентным хранилищем)."""
    with sqlite3.connect(db_path) as conn:
        return conn.execute(sql, params).fetchall()
