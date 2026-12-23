#!/usr/bin/env bash
# KrishiMitra AI — comprehensive local integration check.
# Uses command exit codes (never fragile grep on test output).
# Prints PASS / FAIL / SETUP NEEDED per section.
#
# Usage: bash scripts/check_all.sh

set -uo pipefail
export PYTHONUTF8=1
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
fail=0
setup_needed=0

section() {
  echo
  echo "======================================================================"
  echo "  $1"
  echo "======================================================================"
}

pass()  { echo "  [PASS] $1"; }
fail()  { echo "  [FAIL] $1"; fail=1; }
setup() { echo "  [SETUP_NEEDED] $1"; setup_needed=1; }
info()  { echo "  [INFO] $1"; }

# Detect the correct Python — PYTHON_BIN, project venv, legacy ML_PYTHON_PATH, then python3.
ENV_PY=$(grep '^PYTHON_BIN=' "$ROOT/backend/.env" 2>/dev/null | cut -d= -f2- | tr -d '"'"'" || echo "")
LEGACY_ENV_PY=$(grep '^ML_PYTHON_PATH=' "$ROOT/backend/.env" 2>/dev/null | cut -d= -f2- | tr -d '"'"'" || echo "")
if [ -n "${PYTHON_BIN:-}" ]; then
  PYBIN="$PYTHON_BIN"
elif [ -n "$ENV_PY" ]; then
  PYBIN="$ENV_PY"
elif [ -x "$ROOT/.venv/bin/python3" ]; then
  PYBIN="$ROOT/.venv/bin/python3"
elif [ -n "$LEGACY_ENV_PY" ]; then
  PYBIN="$LEGACY_ENV_PY"
else
  PYBIN="python3"
fi
PY_VER=$("$PYBIN" --version 2>&1 || echo "not found")
info "Python: $PYBIN ($PY_VER)"

# ---------- 1. Backend tests --------------------------------------------------
section "Backend tests"
if (cd "$ROOT/backend" && npm test --silent 2>&1 | tail -8); then
  pass "Backend test suite exited 0"
else
  fail "Backend test suite failed (see output above)"
fi

# ---------- 2. Frontend build -------------------------------------------------
section "Frontend build"
if (cd "$ROOT/frontend" && npm run build 2>&1 | tail -6); then
  pass "Frontend build exited 0"
else
  fail "Frontend build failed (see output above)"
fi

# ---------- 3. Dataset validation --------------------------------------------
section "Dataset validation"
if "$PYBIN" "$ROOT/ml/validate_datasets.py" 2>&1 | tail -4; then
  pass "Dataset validation passed"
else
  fail "Dataset validation failed"
fi

# ---------- 4. Entity extraction evaluation ----------------------------------
section "Entity extraction evaluation (synthetic)"
if "$PYBIN" "$ROOT/ml/evaluate_entities.py" 2>&1 | tail -3; then
  pass "Entity eval (synthetic) passed"
else
  fail "Entity eval (synthetic) failed"
fi

section "Entity extraction evaluation (real holdout)"
if "$PYBIN" "$ROOT/ml/evaluate_entities.py" --data-file "$ROOT/ml/data/entity_real_holdout.csv" 2>&1 | tail -3; then
  pass "Entity eval (real holdout) passed"
else
  fail "Entity eval (real holdout) failed"
fi

# ---------- 5. Intent model evaluation ---------------------------------------
# compare_intent_models.py is not run here: it overwrites a tracked result file.
section "Intent model evaluation (needs scikit-learn)"
if "$PYBIN" -c "import sklearn" 2>/dev/null; then
  if (cd "$ROOT/ml" && "$PYBIN" evaluate_intent_model.py 2>&1 | tail -12); then
    pass "Intent model evaluation ran"
  else
    fail "Intent model evaluation failed"
  fi
else
  setup "scikit-learn not installed in $PYBIN. Run: pip install scikit-learn"
fi

# ---------- 6. Lexical retrieval baseline ------------------------------------
section "Lexical retrieval baseline"
if (cd "$ROOT/ml" && "$PYBIN" evaluate_retrieval.py 2>&1 | tail -5); then
  pass "Lexical retrieval evaluation ran"
else
  fail "Lexical retrieval evaluation failed"
fi

# ---------- 7. MiniLM semantic retrieval -------------------------------------
section "MiniLM semantic retrieval"
EMB="$ROOT/ml/models/kb_embeddings.npy"
if ! "$PYBIN" -c "import sentence_transformers" 2>/dev/null; then
  setup "sentence-transformers not installed. Run (in venv): pip install sentence-transformers"
  info "Then build index: \$PYBIN ml/build_kb_embedding_index.py"
elif [ ! -f "$EMB" ]; then
  setup "KB embedding index not built. Run: $PYBIN ml/build_kb_embedding_index.py"
else
  echo "  Testing: $PYBIN ml/semantic_retrieve_knowledge.py 'tamatar kaise ugaye'"
  RESULT=$("$PYBIN" "$ROOT/ml/semantic_retrieve_knowledge.py" "tamatar kaise ugaye" 2>/dev/null)
  AVAIL=$(echo "$RESULT" | "$PYBIN" -c "import sys,json; d=json.load(sys.stdin); print(d.get('available','false'))" 2>/dev/null || echo "false")
  if [ "$AVAIL" = "True" ] || [ "$AVAIL" = "true" ]; then
    TOP_SCORE=$(echo "$RESULT" | "$PYBIN" -c "import sys,json; d=json.load(sys.stdin); print(d['topK'][0]['score'])" 2>/dev/null || echo "?")
    pass "Semantic retrieval available (top score: $TOP_SCORE)"
    echo "  Running full comparison evaluation..."
    (cd "$ROOT/ml" && "$PYBIN" evaluate_semantic_retrieval.py 2>/dev/null | tail -4)
  else
    MSG=$(echo "$RESULT" | "$PYBIN" -c "import sys,json; d=json.load(sys.stdin); print(d.get('message','unknown'))" 2>/dev/null || echo "unknown error")
    fail "Semantic retrieval unavailable: $MSG"
  fi
fi

# ---------- 8. Ollama local LLM ----------------------------------------------
section "Ollama local LLM"
OLLAMA_URL="${OLLAMA_BASE_URL:-http://localhost:11434}"
if curl -sf "$OLLAMA_URL/api/tags" >/dev/null 2>&1; then
  MODEL="${OLLAMA_MODEL:-qwen2.5:3b-instruct}"
  TAGS=$(curl -sf "$OLLAMA_URL/api/tags" 2>/dev/null)
  if echo "$TAGS" | python3 -c "import sys,json; d=json.load(sys.stdin); names=[m['name'] for m in d.get('models',[])]; sys.exit(0 if any('$MODEL'.split(':')[0] in n for n in names) else 1)" 2>/dev/null; then
    pass "Ollama running and model $MODEL available"
  else
    info "Ollama is running but model $MODEL is not pulled."
    setup "Run: ollama pull $MODEL"
  fi
else
  setup "Ollama is not running. Install locally, then run: ollama serve"
  info "  ollama serve"
  info "  ollama pull qwen2.5:3b-instruct"
  info "Set ENABLE_LLM_ASSISTANT=true in backend/.env to enable AI fallback."
fi

# ---------- 9. Vosk / local STT ----------------------------------------------
section "Vosk / local STT"
if ! "$PYBIN" -c "import vosk" 2>/dev/null; then
  setup "vosk not installed. Run (in venv): pip install vosk soundfile"
  info "Then download a model, e.g.:"
  info "  wget https://alphacephei.com/vosk/models/vosk-model-small-hi-0.22.zip"
  info "  unzip vosk-model-small-hi-0.22.zip -d models/"
  info "  Set VOSK_MODEL_PATH=../models/vosk-model-small-hi-0.22 in backend/.env"
else
  VOSK_PATH="${VOSK_MODEL_PATH:-}"
  if [ -z "$VOSK_PATH" ] && [ -f "$ROOT/backend/.env" ]; then
    VOSK_PATH=$(grep -m1 '^VOSK_MODEL_PATH=' "$ROOT/backend/.env" | cut -d= -f2- | tr -d '\r')
  fi
  if [ -n "$VOSK_PATH" ] && [ -d "$VOSK_PATH" ]; then
    if which ffmpeg >/dev/null 2>&1; then
      "$PYBIN" "$ROOT/ml/transcribe_vosk.py" 2>/dev/null || true
      pass "vosk installed, model path exists ($VOSK_PATH), ffmpeg available"
    else
      setup "vosk model found but ffmpeg is not installed — browser WebM audio cannot be converted to WAV."
      info "Install: brew install ffmpeg"
    fi
  else
    setup "vosk installed but VOSK_MODEL_PATH not set or directory missing."
    info "Download a Vosk model and set VOSK_MODEL_PATH in backend/.env"
    info "  vosk-model-small-hi: https://alphacephei.com/vosk/models/vosk-model-small-hi-0.22.zip"
    info "  vosk-model-small-en-us: https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip"
  fi
fi

if ! which ffmpeg >/dev/null 2>&1; then
  info "ffmpeg not found — webm-to-WAV audio conversion unavailable."
  info "Install: brew install ffmpeg   (audio from browser will need to be WAV)"
fi

# ---------- 10. MongoDB seed --------------------------------------------------
section "MongoDB seed check"
MONGO_URI="${MONGODB_URI:-${MONGO_URI:-mongodb://127.0.0.1:27017/krishimitra_ai}}"
MONGO_COUNT_OUTPUT=$(cd "$ROOT/backend" && node -e "
  const {MongoClient}=require('mongodb');
  const client=new MongoClient('$MONGO_URI',{serverSelectionTimeoutMS:3000});
  client.connect().then(()=>client.db().collection('knowledgebases').countDocuments()).then(n=>{
    console.log(n);
    return client.close();
  }).catch(e=>{console.error('MongoDB unavailable:',e.message);process.exit(1)});
" 2>&1)
if [ "$?" -eq 0 ]; then
  echo "KB records in MongoDB: $MONGO_COUNT_OUTPUT"
  if [ "${MONGO_COUNT_OUTPUT:-0}" -ge 900 ] 2>/dev/null; then
    pass "MongoDB reachable and knowledge seed has 900 records"
  else
    setup "MongoDB reachable but knowledge seed has ${MONGO_COUNT_OUTPUT:-0}/900 records. Run: cd backend && npm run seed"
  fi
else
  echo "$MONGO_COUNT_OUTPUT"
  setup "MongoDB not reachable. Start mongod and run: cd backend && npm run seed"
fi

# ---------- Summary -----------------------------------------------------------
echo
echo "======================================================================"
echo "  SUMMARY"
echo "======================================================================"
if [ "$fail" -eq 0 ] && [ "$setup_needed" -eq 0 ]; then
  echo "  ALL CHECKS PASSED - system fully operational"
elif [ "$fail" -eq 0 ]; then
  echo "  CORE CHECKS PASSED - optional integrations need setup (see SETUP_NEEDED above)"
  echo "  See docs/SETUP.md for step-by-step instructions."
else
  echo "  SOME CHECKS FAILED - fix failures above before reporting results"
fi
echo "======================================================================"
exit "$fail"
