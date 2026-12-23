const childProcess = require("node:child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { detectInputLanguage } = require("./languageService");
const { resolvePythonBin } = require("../utils/pythonRunner");

const DISABLED_MESSAGE =
  "Audio recording received, but speech-to-text provider is not configured. Please use manual text input.";

// Vosk has no dedicated Hinglish acoustic model, so "hinglish" speech mode
// uses the Hindi model (its Devanagari transcript is later reinterpreted as
// Hinglish by languageService.resolveResponseLanguage). "en" uses the English
// model. Any language without a matching *_EN/*_HI env var falls back to the
// single legacy VOSK_MODEL_PATH so existing single-model setups keep working.
function resolveVoskModelPath(language) {
  if (language === "en" && process.env.VOSK_MODEL_PATH_EN) return process.env.VOSK_MODEL_PATH_EN;
  if ((language === "hi" || language === "hinglish") && process.env.VOSK_MODEL_PATH_HI) return process.env.VOSK_MODEL_PATH_HI;
  return process.env.VOSK_MODEL_PATH || "";
}

function setupNeeded(message, setupCommand = "") {
  return {
    success: false,
    configured: false,
    transcript: "",
    language: "",
    provider: "vosk",
    error: "setup_needed",
    sttMode: "setup_needed",
    message,
    setupCommand
  };
}

// Optional offline STT via the local Vosk bridge (ml/transcribe_vosk.py).
// Fully guarded: any missing tool, model, or runtime error degrades to the
// disabled fallback so the request never crashes. Requires ffmpeg (to convert
// the recorded audio to 16 kHz mono WAV), python3, the `vosk` package, and
// VOSK_MODEL_PATH pointing at a downloaded model.
function transcribeWithVosk({ audioBase64, mimeType, language = "en" }) {
  const fallback = {
    success: false,
    configured: false,
    transcript: "",
    language: "",
    provider: "vosk",
    sttMode: "disabled",
    message: DISABLED_MESSAGE
  };
  let tmpInput;
  let tmpWav;
  try {
    if (!audioBase64) return fallback;
    const ext = (mimeType && mimeType.includes("wav")) ? "wav" : "webm";
    tmpInput = path.join(os.tmpdir(), `km_stt_${Date.now()}.${ext}`);
    tmpWav = path.join(os.tmpdir(), `km_stt_${Date.now()}.wav`);
    fs.writeFileSync(tmpInput, Buffer.from(audioBase64, "base64"));

    // Convert to 16 kHz mono WAV (Vosk requirement). Skip if already WAV.
    if (ext !== "wav") {
      const ff = childProcess.spawnSync("ffmpeg", ["-y", "-i", tmpInput, "-ar", "16000", "-ac", "1", tmpWav], {
        encoding: "utf-8"
      });
      if (ff.error?.code === "ENOENT") {
        return setupNeeded("ffmpeg is required for browser WebM audio conversion.", "Install FFmpeg and add it to PATH.");
      }
      if (ff.status !== 0) {
        return {
          ...fallback,
          error: "invalid_audio",
          sttMode: "error",
          message: "Could not convert audio to WAV. Install/check ffmpeg or send WAV audio.",
          setupCommand: "Install FFmpeg and add it to PATH."
        };
      }
    } else {
      tmpWav = tmpInput;
    }

    const bridge = path.resolve(__dirname, "..", "..", "ml", "transcribe_vosk.py");
    const pyBin = resolvePythonBin();
    const modelPath = resolveVoskModelPath(language);
    const args = [bridge, tmpWav];
    if (modelPath) args.push("--model-path", modelPath);
    if (process.env.STT_LANGUAGE) args.push("--language", process.env.STT_LANGUAGE);
    const py = childProcess.spawnSync(pyBin, args, { encoding: "utf-8", timeout: Number(process.env.STT_TIMEOUT_MS || 20000) });
    if (py.status !== 0 || !py.stdout) return fallback;
    const parsed = JSON.parse(py.stdout.trim());
    if (parsed.success && parsed.transcript) {
      return {
        success: true,
        configured: true,
        transcript: parsed.transcript,
        language: parsed.language || "",
        speechRecognitionLanguage: language,
        detectedInputLanguage: detectInputLanguage(parsed.transcript),
        provider: "vosk",
        sttMode: "vosk",
        message: parsed.message || "Transcribed with offline Vosk."
      };
    }
    return {
      ...fallback,
      error: parsed.error || "setup_needed",
      sttMode: parsed.error || "setup_needed",
      message: parsed.message || DISABLED_MESSAGE,
      setupCommand: parsed.setupCommand || ""
    };
  } catch (error) {
    return fallback;
  } finally {
    [tmpInput, tmpWav].forEach((file) => {
      try {
        if (file && fs.existsSync(file)) fs.unlinkSync(file);
      } catch (cleanupError) {
        /* ignore cleanup errors */
      }
    });
  }
}

async function transcribeAudio({ language = "en", mimeType = "", audioBase64 = "" }) {
  const enabled = process.env.ENABLE_SERVER_STT === "true";
  const provider = process.env.STT_PROVIDER || "none";
  const apiKey = process.env.STT_API_KEY || "";

  if (!audioBase64 && !mimeType) {
    const error = new Error("Audio payload is required.");
    error.status = 400;
    throw error;
  }

  // Default and explicitly-disabled path: unchanged behavior.
  if (!enabled || provider === "none") {
    return {
      configured: false,
      success: false,
      transcript: "",
      language,
      provider,
      message: DISABLED_MESSAGE
    };
  }

  // Offline, local provider: no API key required.
  if (provider === "vosk") {
    const result = transcribeWithVosk({ audioBase64, mimeType, language });
    return { ...result, language: result.language || language };
  }

  // Cloud providers would require an API key + a reviewed integration, which is
  // intentionally not implemented in this prototype.
  if (!apiKey) {
    return {
      configured: false,
      success: false,
      transcript: "",
      language,
      provider,
      message: DISABLED_MESSAGE
    };
  }
  return {
    configured: false,
    success: false,
    transcript: "",
    language,
    provider,
    message: "Speech-to-text provider integration is not implemented in this prototype. Please use manual text input."
  };
}

module.exports = { transcribeAudio };
