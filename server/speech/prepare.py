"""Разовая подготовка модели на хосте. Сетевой доступ нужен только без кэша."""

import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from faster_whisper.utils import download_model

from .stt import MODEL_DIR, MODEL_FILES, model_ready

REVISION = "536b0662742c02347bc0e980a01041f333bce120"


def prepare() -> None:
    if model_ready(MODEL_DIR):
        return
    try:
        source = Path(download_model("small", revision=REVISION, local_files_only=True))
    except FileNotFoundError:
        source = None
    if source is None or not model_ready(source):
        source = Path(download_model("small", revision=REVISION))
    if not model_ready(source):
        raise RuntimeError("Неполная модель Whisper в кэше.")
    MODEL_DIR.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=MODEL_DIR.parent) as temp:
        # В кэше HF симлинки. Контейнеру нужны сами файлы без доступа к кэшу хоста.
        for name in MODEL_FILES:
            shutil.copyfile(source / name, Path(temp) / name)
        MODEL_DIR.mkdir(exist_ok=True)
        for name in MODEL_FILES:
            (Path(temp) / name).replace(MODEL_DIR / name)


if __name__ == "__main__":
    prepare()
    print(f"Whisper small готова: {MODEL_DIR}")
