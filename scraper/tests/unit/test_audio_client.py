import asyncio
from pathlib import Path

import pytest

from core.audio_client import AsyncAudioClient


@pytest.mark.unit
def test_audio_client_reuses_existing_non_empty_file(tmp_path: Path):
    client = AsyncAudioClient(max_concurrency=2)
    existing = tmp_path / "cached.mp3"
    existing.write_bytes(b"fake-mp3-bytes")

    result = asyncio.run(client.download_to_file(None, "https://example.com/a.mp3", existing))
    assert result == existing


@pytest.mark.unit
def test_download_to_file_retries_with_backoff_after_non_200(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    valid_bytes = b"ID3" + b"\x00" * 256
    responses = [(503, b""), (200, valid_bytes)]

    async def fake_get_bytes(client: object, url: str, *, max_bytes: int) -> tuple[int, bytes]:
        return responses.pop(0)

    delays: list[float] = []

    async def fake_sleep(delay: float) -> None:
        delays.append(delay)

    monkeypatch.setattr("core.audio_client.safe_get_bytes", fake_get_bytes)
    monkeypatch.setattr(asyncio, "sleep", fake_sleep)

    client = AsyncAudioClient(max_concurrency=2)
    dest = tmp_path / "retry.mp3"

    result = asyncio.run(
        client.download_to_file(None, "https://textbook.surayt.com/files/1001.mp3", dest)
    )

    assert result == dest
    assert dest.read_bytes() == valid_bytes
    assert delays == [0.5]


@pytest.mark.unit
def test_download_to_file_returns_none_after_exhausting_retries(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_get_bytes(client: object, url: str, *, max_bytes: int) -> tuple[int, bytes]:
        return 404, b""

    delays: list[float] = []

    async def fake_sleep(delay: float) -> None:
        delays.append(delay)

    monkeypatch.setattr("core.audio_client.safe_get_bytes", fake_get_bytes)
    monkeypatch.setattr(asyncio, "sleep", fake_sleep)

    client = AsyncAudioClient(max_concurrency=2, max_retries=2)
    dest = tmp_path / "missing.mp3"

    result = asyncio.run(
        client.download_to_file(None, "https://textbook.surayt.com/files/1001.mp3", dest)
    )

    assert result is None
    assert not dest.exists()
    assert delays == [0.5, 1.0]
