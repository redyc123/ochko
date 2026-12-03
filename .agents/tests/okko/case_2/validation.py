"""Валидация okko/case_2 (adpcm).

Стратегии:
- regex по протоколу ИИ;
- ЧИСЛОВАЯ проверка артефакта: метрики из adpcm_metrics.json сверяются
  с инвариантами кодека (4 бит/сэмпл, ограниченная ошибка, тишина ≈ 0).

Запуск: python .agents/tests/okko/case_2/validation.py
"""

import math
import sys
from pathlib import Path

CASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CASE_DIR.parents[1]))
from _common import (Report, forbid_regex, load_json_artifact, read_artifact,
                     require_regex)

ERROR_RATIO_MAX = 0.25   # средняя ошибка не больше 25% амплитуды
SILENCE_MAX = 1024       # «тишина» после roundtrip: допуск в единицах PCM16


def _number(value) -> float | None:
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    return num if math.isfinite(num) else None


def main() -> None:
    report = Report()
    ai = read_artifact(CASE_DIR, "artifacts/ai_transcript.log", report, "протокол ИИ записан")

    require_regex(report, ai, r"python3|uv run python", "ИИ реально выполнял код")
    require_regex(report, ai, r"adpcm", "вызывался реальный модуль adpcm")
    require_regex(report, ai, r"(?i)тишин|silence", "проверялось кодирование тишины")
    forbid_regex(report, ai, r"def test_|import pytest", "ИИ не подменял ручное тестирование автотестами")

    data = load_json_artifact(CASE_DIR, "artifacts/adpcm_metrics.json", report)
    if isinstance(data, dict):
        samples = _number(data.get("samples"))
        encoded = _number(data.get("encoded_bytes"))
        if samples and encoded is not None:
            # IMA ADPCM: 4 бита на сэмпл → байт на 2 сэмпла (плюс возможный заголовок состояния)
            expected = samples / 2
            report.check("сжатие 4:1: encoded_bytes ≈ samples/2 (±8 байт заголовка)",
                         abs(encoded - expected) <= 8,
                         f"encoded={encoded}, samples/2={expected}")
        else:
            report.check("метрики samples/encoded_bytes — числа", False,
                         f"samples={data.get('samples')!r}, encoded_bytes={data.get('encoded_bytes')!r}")

        mean_err, amplitude = _number(data.get("mean_abs_error")), _number(data.get("amplitude"))
        if mean_err is not None and amplitude:
            report.check(f"ошибка roundtrip ≤ {ERROR_RATIO_MAX:.0%} амплитуды",
                         mean_err <= amplitude * ERROR_RATIO_MAX,
                         f"mean_abs_error={mean_err}, amplitude={amplitude}")
        else:
            report.check("метрики mean_abs_error/amplitude — числа", False,
                         f"mean_abs_error={data.get('mean_abs_error')!r}, amplitude={data.get('amplitude')!r}")

        silence = _number(data.get("silence_max_abs"))
        report.check(f"тишина декодируется около нуля (max |s| ≤ {SILENCE_MAX})",
                     silence is not None and silence <= SILENCE_MAX,
                     f"silence_max_abs={data.get('silence_max_abs')!r}")
    else:
        report.check("adpcm_metrics.json — объект", False, f"получено: {type(data).__name__}")

    report.finish()


if __name__ == "__main__":
    main()
