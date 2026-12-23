import { Mic, Square, Loader2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { transcribeAudio } from "../services/api";

// Custom audio recorder. Records via MediaRecorder, sends base64 audio to the
// backend /api/voice/transcribe route. The backend STT provider is disabled by
// default, so this gracefully degrades: on a non-configured response it shows a
// hint pointing the user to manual text input. When a server STT provider is
// later configured, the returned transcript is forwarded to onTranscript.
export default function AudioRecorderInput({
  language = "en",
  onTranscript,
  onStatusChange,
  disabled = false,
  labels = {}
}) {
  const [state, setState] = useState("idle"); // idle | recording | transcribing
  const [hint, setHint] = useState("");
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || "");
        resolve(result.includes(",") ? result.split(",")[1] : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const handleStop = useCallback(async () => {
    setState("transcribing");
    onStatusChange?.("processing");
    let forwardedTranscript = false;
    try {
      const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const audioBase64 = await blobToBase64(blob);
      const result = await transcribeAudio({ language, mimeType, audioBase64 });
      if (result.configured && result.transcript) {
        setHint("");
        forwardedTranscript = true;
        onTranscript?.(result.transcript);
      } else {
        setHint(result.message || labels.sttFallbackHint || "We could not hear clearly. Please type the work manually.");
      }
    } catch (error) {
      setHint(error.message || labels.sttFallbackHint || "We could not hear clearly. Please type the work manually.");
    } finally {
      stopStream();
      setState("idle");
      if (!forwardedTranscript) onStatusChange?.("idle");
    }
  }, [language, onStatusChange, onTranscript, labels, stopStream]);

  const startRecording = useCallback(async () => {
    setHint("");
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === "undefined") {
      setHint(labels.micPermissionError || "Recording is not available on this device. Please type the work manually.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = handleStop;
      recorder.start();
      setState("recording");
      onStatusChange?.("listening");
    } catch (error) {
      stopStream();
      setHint(labels.micPermissionError || "Microphone access is blocked. Please allow it or type manually.");
      setState("idle");
      onStatusChange?.("idle");
    }
  }, [handleStop, labels, onStatusChange, stopStream]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const recording = state === "recording";
  const transcribing = state === "transcribing";

  const title = transcribing
    ? labels.processing || "Processing"
    : recording
      ? labels.listening || "Listening"
      : labels.recordByVoice || "Record by voice";
  const helper = transcribing
    ? labels.processingHelper || "Please wait while we prepare the text."
    : recording
      ? labels.listeningHelper || "Speak clearly. Tap stop when finished."
      : labels.recordVoiceHelper || "Tap to speak in English, Hindi, or Hinglish.";

  return (
    <section className="rounded-lg border border-green-900/10 bg-white">
      <button
        type="button"
        onClick={recording ? stopRecording : startRecording}
        disabled={disabled || transcribing}
        className={`flex min-h-24 w-full items-center gap-4 rounded-lg px-4 py-4 text-left text-white transition focus:outline-none focus:ring-4 focus:ring-amber-300 disabled:cursor-wait disabled:opacity-70 ${
          recording ? "bg-red-700 hover:bg-red-800" : "bg-[var(--km-primary)] hover:bg-green-800"
        }`}
        title={recording ? labels.stopRecording || "Stop recording" : labels.recordByVoice || "Record by voice"}
        aria-label={recording ? labels.stopRecording || "Stop recording" : labels.recordByVoice || "Record by voice"}
      >
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-green-800 ${recording ? "animate-pulse" : ""}`}>
          {transcribing ? (
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
          ) : recording ? (
            <Square className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Mic className="h-7 w-7" aria-hidden="true" />
          )}
        </span>
        <span>
          <span className="block text-xl font-bold leading-tight">{title}</span>
          <span className="mt-1 block text-sm font-medium text-green-50">{helper}</span>
        </span>
      </button>
      {hint ? (
        <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">{hint}</p>
      ) : null}
    </section>
  );
}
