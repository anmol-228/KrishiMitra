"""Offline speech-to-text bridge using Vosk.

Reads a 16 kHz mono WAV file and prints a JSON result the backend can consume:
``{"transcript": "...", "sttMode": "vosk"|"disabled", "message": "..."}``.

Disabled-by-default and dependency-safe: if `vosk` is not installed or the model
path is missing, it returns a clean ``sttMode: "disabled"`` fallback instead of
raising, matching speechToTextService.js behavior.

Model: download a Vosk model (e.g. small Hindi/English ~50 MB) and point
VOSK_MODEL_PATH at the extracted folder.

Usage:
    VOSK_MODEL_PATH=/path/to/vosk-model python3 transcribe_vosk.py audio.wav
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
import tempfile
import wave
import subprocess

FALLBACK = {
    "success": False,
    "transcript": "",
    "provider": "vosk",
    "confidence": None,
    "error": "setup_needed",
    "message": "Audio was recorded successfully, but offline speech-to-text is not "
               "configured. Please use manual text input.",
}


def setup_needed(message: str, setup_command: str = "") -> dict:
    return {**FALLBACK, "message": message, "setupCommand": setup_command}


def ensure_wav(audio_path: str) -> tuple[str, str | None]:
    if audio_path.lower().endswith(".wav"):
        return audio_path, None
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg is required to convert WebM/audio input to WAV. Install with: brew install ffmpeg")
    tmp = tempfile.NamedTemporaryFile(prefix="km_vosk_", suffix=".wav", delete=False)
    tmp.close()
    cmd = ["ffmpeg", "-y", "-i", audio_path, "-ar", "16000", "-ac", "1", tmp.name]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError("Could not convert audio to 16 kHz mono WAV. Install/check ffmpeg and retry.")
    return tmp.name, tmp.name


def transcribe(audio_path: str, model_path: str, language: str = "") -> dict:
    if not model_path or not os.path.isdir(model_path):
        return setup_needed(
            "VOSK_MODEL_PATH is not set or the Vosk model directory does not exist.",
            "Download a Vosk model into ./models/ and set VOSK_MODEL_PATH=../models/vosk-model-small-hi-0.22"
        )
    try:
        from vosk import Model, KaldiRecognizer
    except ImportError:
        return setup_needed(
            "Vosk Python package is not installed.",
            "source .venv/bin/activate && python3 -m pip install vosk"
        )
    cleanup_path = None
    try:
        wav_path, cleanup_path = ensure_wav(audio_path)
        wf = wave.open(wav_path, "rb")
    except RuntimeError as exc:
        return setup_needed(str(exc), "brew install ffmpeg")
    except (FileNotFoundError, wave.Error) as exc:
        return {
            **FALLBACK,
            "error": "invalid_audio",
            "message": f"Could not read audio: {exc}. Please provide 16 kHz mono WAV or WebM with ffmpeg installed.",
            "setupCommand": "brew install ffmpeg"
        }
    if wf.getnchannels() != 1 or wf.getsampwidth() != 2:
        return {
            **FALLBACK,
            "error": "invalid_audio",
            "message": "Audio must be 16-bit mono WAV. Convert with ffmpeg first.",
            "setupCommand": "ffmpeg -i input.webm -ar 16000 -ac 1 output.wav"
        }

    model = Model(model_path)
    rec = KaldiRecognizer(model, wf.getframerate())
    rec.SetWords(True)
    parts = []
    while True:
        data = wf.readframes(4000)
        if not data:
            break
        if rec.AcceptWaveform(data):
            parts.append(json.loads(rec.Result()).get("text", ""))
    parts.append(json.loads(rec.FinalResult()).get("text", ""))
    wf.close()
    if cleanup_path:
        try:
            os.unlink(cleanup_path)
        except OSError:
            pass
    transcript = " ".join(p for p in parts if p).strip()
    if transcript:
        return {
            "success": True,
            "transcript": transcript,
            "language": language,
            "provider": "vosk",
            "confidence": None,
            "message": "Transcribed with offline Vosk."
        }
    return {
        "success": False,
        "transcript": "",
        "language": language,
        "provider": "vosk",
        "confidence": None,
        "error": "no_speech",
        "message": "No speech detected. Please try again or type manually."
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Transcribe local audio with Vosk and return strict JSON.")
    parser.add_argument("audio_path", nargs="?", help="Path to WAV/WebM audio file")
    parser.add_argument("--model-path", default=os.environ.get("VOSK_MODEL_PATH", "").strip())
    parser.add_argument("--language", default=os.environ.get("STT_LANGUAGE", ""))
    args = parser.parse_args()
    if not args.audio_path:
        print(json.dumps(setup_needed("Usage: python3 transcribe_vosk.py audio.wav", ""), ensure_ascii=False))
        raise SystemExit(0)
    print(json.dumps(transcribe(args.audio_path, args.model_path, args.language), ensure_ascii=False))


if __name__ == "__main__":
    main()
