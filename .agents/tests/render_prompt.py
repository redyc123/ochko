"""Рендерит template.jinja с case.json выбранного кейса.

Запуск из корня репозитория:
    uv run --with jinja2 python .agents/tests/render_prompt.py .agents/tests/case_0
    uv run --with jinja2 python .agents/tests/render_prompt.py .agents/tests/case_0 -o prompt.md
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, StrictUndefined

HERE = Path(__file__).resolve().parent


def render(case_dir: Path) -> str:
    case_file = case_dir / "case.json"
    if not case_file.is_file():
        sys.exit(f"Нет case.json в {case_dir}")
    case = json.loads(case_file.read_text(encoding="utf-8"))
    case.setdefault("case_dir", str(case_dir))
    env = Environment(
        loader=FileSystemLoader(HERE),
        undefined=StrictUndefined,
        trim_blocks=True,
        lstrip_blocks=True,
        keep_trailing_newline=True,
    )
    template = env.get_template("template.jinja")
    return template.render(**case)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case_dir", type=Path, help="Папка кейса с case.json")
    parser.add_argument("-o", "--output", type=Path, help="Куда записать промпт (по умолчанию stdout)")
    args = parser.parse_args()
    prompt = render(args.case_dir)
    if args.output:
        args.output.write_text(prompt, encoding="utf-8")
        print(f"Промпт записан в {args.output}")
    else:
        print(prompt)


if __name__ == "__main__":
    main()
