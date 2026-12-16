from unittest.mock import Mock

import pytest

from speech import prepare, stt


def test_prepare_uses_cache_and_copies_files_once(tmp_path, monkeypatch):
    cache = tmp_path / "cache"
    cache.mkdir()
    target = tmp_path / "local"
    for name in stt.MODEL_FILES:
        (cache / name).write_bytes(b"test")
    download = Mock(return_value=str(cache))
    monkeypatch.setattr(prepare, "download_model", download)
    monkeypatch.setattr(prepare, "MODEL_DIR", target)
    prepare.prepare()
    prepare.prepare()
    download.assert_called_once_with("small", revision=prepare.REVISION, local_files_only=True)
    assert stt.model_ready(target)
    assert all(not path.is_symlink() for path in target.iterdir())


def test_load_offline_and_reuse(tmp_path, monkeypatch):
    constructor = Mock()
    monkeypatch.setattr("faster_whisper.WhisperModel", constructor)
    monkeypatch.setattr(stt, "MODEL_DIR", tmp_path)
    model = stt.WhisperSpeechToText()
    for name in stt.MODEL_FILES:
        if name != "tokenizer.json":
            (tmp_path / name).write_bytes(b"test")
    with pytest.raises(stt.STTError):
        model.load()
    constructor.assert_not_called()
    (tmp_path / "tokenizer.json").write_bytes(b"test")
    assert model.load() is model.load()
    constructor.assert_called_once_with(str(tmp_path), device="cpu", compute_type="int8", local_files_only=True)
