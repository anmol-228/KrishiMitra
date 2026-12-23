# Setup

Verified on Windows 11 with Node.js 24 and Python 3.12. macOS and Linux commands are given for convenience and **were not tested for this release**.

## 1. Default run (Node.js only)

Follow the [Quick start](../README.md#quick-start). On macOS or Linux:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm --prefix backend ci
npm --prefix frontend ci
ENABLE_SEMANTIC_KB=false npm --prefix backend run dev
```

```bash
npm --prefix frontend run dev -- --host localhost --strictPort
```

`backend/.env.example` turns MiniLM on; set `ENABLE_SEMANTIC_KB=false` in `backend/.env` until Python is set up. It also points at a local MongoDB: if none is running, the backend logs a warning and uses memory.

Open the app at `http://localhost:5173`, not `127.0.0.1`: the template allows only the `localhost` origin. `database: not_connected` from `/api/health` is normal without MongoDB.

## 2. Trained intent model and MiniLM

Use Python 3.12. The bundled model needs `scikit-learn==1.6.1`, which has no wheels for Python 3.14.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r ml\requirements.txt
$env:PYTHONUTF8 = '1'
.venv\Scripts\python.exe ml\predict_intent.py "I watered tomato today"
.venv\Scripts\python.exe ml\semantic_retrieve_knowledge.py "how to grow tomatoes" --top-k 3
```

The first MiniLM call downloads the model. Then in `backend/.env` set:

```env
PYTHON_BIN=C:\path\to\KrishiMitra\.venv\Scripts\python.exe
ENABLE_SEMANTIC_KB=true
KB_TIMEOUT_MS=30000
```

and restart the backend. Each query starts a new Python process, so a cold query can take about half a minute; with the default 15-second timeout it silently falls back to word-overlap retrieval.

On macOS or Linux use `python3.12 -m venv .venv`, `.venv/bin/python` and set `PYTHON_BIN` to that path.

To confirm which classifier answered, look at `developerDetails.modelName` in an API response: `tfidf_logistic_regression` is the trained model, `keyword_baseline` is the fallback (also used when confidence is below 0.35, which is common for Hindi and Hinglish).

## 3. Optional services

None of these is needed for the app to run.

| Service | Setup | Status for this release |
|---|---|---|
| MongoDB | set `MONGODB_URI`; optionally `npm --prefix backend run seed` | not tested |
| Ollama rewrite | `ollama pull qwen2.5:3b-instruct`; set `ENABLE_LLM_ASSISTANT=true`, `LLM_PROVIDER=ollama`, `OLLAMA_MODEL` | not tested (unit tests use stubs); check the Qwen Research License |
| Vosk offline speech | install FFmpeg; download the two small [Vosk models](https://alphacephei.com/vosk/models); set `ENABLE_SERVER_STT=true`, `STT_PROVIDER=vosk`, `VOSK_MODEL_PATH_EN`, `VOSK_MODEL_PATH_HI`, `VOSK_MODEL_PATH`; set `VITE_ENABLE_SERVER_STT=true` in `frontend/.env` | one synthetic-voice smoke test only |

`GET /api/system/free-ai-status` reports which optional parts are ready.

## Checks

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check_windows.ps1
```

```bash
bash scripts/check_all.sh
```

The PowerShell check prints PASS, FAIL or NOT RUN for each item.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `npm.ps1 cannot be loaded` | use `npm.cmd` in PowerShell |
| `EADDRINUSE` | an earlier server is still running on port 5000 or 5173 |
| Every response says `keyword_baseline` | `PYTHON_BIN` not set to the virtual environment's Python |
| Requests blocked by CORS | the page was opened on a different origin than `CORS_ORIGIN` |
| Garbled Hindi in the terminal | console encoding; set `PYTHONUTF8=1` |

## Known issues

Found while recording the demo; none has been fixed yet.

- Spelling matters in Hinglish: `Maine aaj tamatar mein khad daali` is not recognised, while `khaad daali` is saved.
- `Show my recent work` is routed to reminders instead of activity history.
- The result card from the last command stays visible when you switch to the Calendar or Records tab.
- The page header scrolls away instead of staying fixed.
- Some replies read awkwardly, for example "You have 1 active crops".
- For some questions the retrieved source records include other crops (seen for a tomato pest question).
- Unrelated questions can be misrouted: "What is the weather going to be like tomorrow" creates a reminder, and other out-of-scope questions get "I could not understand this farm command".
- `/favicon.ico` is missing, so browsers log a 404.

## Before any shared deployment

The app has no authentication and accepts any origin when `CORS_ORIGIN` is unset. Both servers listen on this machine only by default; `HOST=0.0.0.0` (API) and `--host` (Vite) expose them to the network, which you should not do on an untrusted one. `npm audit` still reports critical advisories that need major upgrades. Treat it as a local demo.
