# Тестирование ИИ-агентом: шаблон, кейсы, валидация

Механика: ИИ получает промпт (из `template.jinja` + `case.json`) и **сам тестирует** сервис — выполняет curl-запросы / запускает код через shell, ведёт протокол и сохраняет обязательные артефакты. Затем уникальный `validation.py` кейса проверяет результат. `case.json` нужен только для заполнения промпта — вся логика проверки живёт в `validation.py`.

## Стратегии валидации (комбинируются в каждом кейсе)

1. **Regex по протоколу ИИ** — следы действий: команды curl, коды ответов, hex-дампы.
2. **Regex по логу сервера** — запросы реально дошли до сервиса (access-log uvicorn).
3. **Структурная проверка артефактов** — ИИ обязан сохранить файлы из реальных ответов (секция `outputs` в case.json): JSON с числами сверяется с эталонами, бинарники парсятся (WAV-заголовок), hex сравнивается побайтово. Текстом не подделать.
4. **Replay** — валидатор сам повторяет ключевой запрос к живому API и независимо подтверждает поведение (лимит 20 км → 422, контракт /chat).
5. **Проверка состояния** — session_id из протокола ИИ предъявляется серверу (in-memory «БД» сессий); для сервисов с персистентным хранилищем в `_common.py` есть `sqlite_query`.
6. **Регрессия** — валидатор прогоняет существующие тесты проекта, чтобы убедиться, что ИИ ничего не сломал.
7. **Анти-жульничество (forbid-regex)** — ИИ не писал автотесты вместо ручной работы, не читал `.env`, не засветил токен, не менял лимиты через env.

`_common.py` — набор строительных блоков (`Report`, `read_artifact`, `load_json_artifact`, `require_regex`, `forbid_regex`, `http_json`, `sqlite_query`); выбор и комбинация стратегий — в `validation.py` каждого кейса.

## Структура

```
template.jinja       jinja-шаблон промпта для ИИ-тестировщика
render_prompt.py     рендерит промпт из case.json (подставляет и case_dir)
_common.py           инструменты валидации
<service>/case_N/
  case.json          ТОЛЬКО данные промпта: сценарий, требования, обязательные артефакты (outputs)
  validation.py      УНИКАЛЬНАЯ логика проверки этого кейса
  artifacts/
    ai_transcript.log  протокол ИИ: каждая команда ($ ...) и её полный вывод
    server.log         лог сервера за время сессии (только server-кейсы)
    ...                обязательные артефакты из outputs (JSON, hex, wav)
```

## Кейсы и их методы валидации

### server (curl; сервер: `cd server && uv run main.py`)

| Кейс | Тестирует | Методы валидации |
|---|---|---|
| case_0 | GET /health | regex (протокол+сервер), replay GET /health |
| case_1 | POST /geocode | regex, числовая проверка координат из geocode_result.json |
| case_2 | POST /route | regex, артефакт route_foot_long.json (code=route_too_long), replay 422 и 200 |
| case_3 | POST /reverse-geocode | regex, артефакт ocean_result.json (result is None) |
| case_4 | POST /agent | regex, replay: session_id ИИ предъявляется серверу (in-memory сессии) |
| case_5 | POST /stt | regex, парсинг WAV-заголовка test_audio.wav, replay /health |
| case_6 | POST /chat | regex, forbid (токен/.env), replay валидного chat/completions |

### client (ИИ выполняет код через npx tsx, скрипты в /tmp)

| Кейс | Модуль | Методы валидации |
|---|---|---|
| case_0 | src/nav/geo.ts | regex, числовые эталоны geo_results.json (111 км/°, симметрия, NaN) |
| case_1 | src/ble/protocol/frame.ts | regex, побайтовое сравнение hex-дампов, сверка с hex-примерами PROTOCOL.md |
| case_2 | src/nav/polyline.ts | regex, координаты polyline_decode.json vs эталон спецификации (±1e-5) |

### okko (ИИ выполняет код через python3/uv, скрипты в /tmp)

| Кейс | Модуль | Методы валидации |
|---|---|---|
| case_0 | okko/protocol.py | regex, побайтовый roundtrip frame_roundtrip.json, регрессия `pytest tests` |
| case_1 | okko/packbits.py | regex, байтовый roundtrip и компактность из packbits_case.json |
| case_2 | okko/adpcm.py | regex, числовые инварианты adpcm_metrics.json (4:1, ошибка, тишина) |

## Прогон кейса

1. (только server) Поднять сервер с записью лога в артефакт кейса:

```bash
cd server && uv run main.py 2>&1 | tee ../.agents/tests/server/case_0/artifacts/server.log
```

2. Сгенерировать промпт и отдать его ИИ-тестировщику:

```bash
uv run --with jinja2 python .agents/tests/render_prompt.py .agents/tests/server/case_0
```

3. ИИ работает: выполняет команды, ведёт `artifacts/ai_transcript.log`, сохраняет артефакты из `outputs`.

4. Валидировать:

```bash
python .agents/tests/server/case_0/validation.py
```

Exit code 0 — все проверки прошли.

## Новый кейс

Скопируй папку `case_N`: в `case.json` опиши сценарий и `outputs` (что ИИ обязан сохранить), в `validation.py` напиши проверки — комбинируй стратегии из `_common.py` под природу кейса (regex, числа, байты, replay, БД, регрессия).
