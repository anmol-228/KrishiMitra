# KrishiMitra - Windows verification (PowerShell 5.1+). Counterpart of scripts/check_all.sh.
#
# Usage (from the project root):
#   powershell -ExecutionPolicy Bypass -File scripts\check_windows.ps1
#
# Each check prints PASS, FAIL or NOT RUN (with the reason). Decisions use real
# exit codes, never output scraping. Optional services (MongoDB, Ollama, Vosk,
# MiniLM) report NOT RUN when their prerequisites are missing; that is not a failure.
# Nothing here writes to tracked result files (compare_intent_models.py is skipped
# on purpose: it rewrites ml\model_comparison_results.csv).

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$logDir = Join-Path $env:TEMP 'krishimitra_check'
New-Item -ItemType Directory -Force $logDir | Out-Null
$script:failures = 0
$script:notRun = 0

function Report($status, $name, $detail = '') {
  if ($status -eq 'FAIL') { $script:failures++ }
  if ($status -eq 'NOT RUN') { $script:notRun++ }
  $line = "[{0}] {1}" -f $status, $name
  if ($detail) { $line += " - $detail" }
  Write-Host $line
}

function Invoke-Check($name, $exe, $arguments, $workDir = $root, $envVars = @{}) {
  $log = Join-Path $logDir (($name -replace '[^A-Za-z0-9]+', '_') + '.log')
  $saved = @{}
  foreach ($k in $envVars.Keys) { $saved[$k] = [Environment]::GetEnvironmentVariable($k); [Environment]::SetEnvironmentVariable($k, $envVars[$k]) }
  Push-Location $workDir
  try { & $exe @arguments *> $log } finally { Pop-Location }
  $code = $LASTEXITCODE
  foreach ($k in $saved.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) }
  if ($code -eq 0) { Report 'PASS' $name } else { Report 'FAIL' $name "exit $code, log: $log" }
  return $code
}

Write-Host "KrishiMitra Windows check - $(Get-Date -Format s) - $([Environment]::OSVersion.VersionString)"

# --- Tooling -------------------------------------------------------------
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) { Report 'PASS' 'node' (& node --version) } else { Report 'FAIL' 'node' 'install Node.js 24 LTS' }
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if ($npm) { Report 'PASS' 'npm.cmd' (& npm.cmd --version) } else { Report 'FAIL' 'npm.cmd' 'not found' }

# --- Node side -----------------------------------------------------------
if (-not (Test-Path 'backend\node_modules')) { Report 'NOT RUN' 'backend tests' 'run: npm.cmd --prefix backend ci' }
else { Invoke-Check 'backend tests' 'npm.cmd' @('--prefix', 'backend', 'test') $root @{ ENABLE_SEMANTIC_KB = 'false' } | Out-Null }
if (-not (Test-Path 'frontend\node_modules')) { Report 'NOT RUN' 'frontend build' 'run: npm.cmd --prefix frontend ci' }
else { Invoke-Check 'frontend build' 'npm.cmd' @('--prefix', 'frontend', 'run', 'build') | Out-Null }

# --- Python side ---------------------------------------------------------
$py = Join-Path $root '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) {
  Report 'NOT RUN' 'python checks' 'create the venv first (see docs/SETUP.md)'
} else {
  $env:PYTHONUTF8 = '1'
  Invoke-Check 'dataset validation' $py @('ml\validate_datasets.py') | Out-Null
  Invoke-Check 'entity eval (controlled)' $py @('ml\evaluate_entities.py') | Out-Null
  Invoke-Check 'entity eval (real holdout)' $py @('ml\evaluate_entities.py', '--data-file', 'ml\data\entity_real_holdout.csv') | Out-Null
  Invoke-Check 'intent model eval' $py @('evaluate_intent_model.py') (Join-Path $root 'ml') | Out-Null
  Invoke-Check 'intent smoke (predict_intent.py)' $py @('ml\predict_intent.py', 'I watered tomato today') | Out-Null
  Invoke-Check 'lexical retrieval eval' $py @('evaluate_retrieval.py') (Join-Path $root 'ml') | Out-Null

  & $py -c "import sentence_transformers" 2>$null
  if ($LASTEXITCODE -ne 0) {
    Report 'NOT RUN' 'MiniLM semantic retrieval' 'sentence-transformers not installed in .venv'
  } else {
    $out = & $py ml\semantic_retrieve_knowledge.py 'how to grow tomatoes' --top-k 3 2>$null
    $ok = $false
    try { $ok = [bool](($out | ConvertFrom-Json).available) } catch { }
    if ($ok) { Report 'PASS' 'MiniLM semantic retrieval smoke' } else { Report 'FAIL' 'MiniLM semantic retrieval smoke' 'available != true (model download or load failed?)' }
  }

  & $py -c "import vosk" 2>$null
  $ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue
  if ($LASTEXITCODE -ne 0 -or -not $ffmpeg) { Report 'NOT RUN' 'Vosk/FFmpeg STT' 'needs the vosk package and ffmpeg on PATH' }
  else { Report 'PASS' 'Vosk package + ffmpeg present' 'run an audio check separately; this is not a speech-accuracy result' }
}

# --- Optional services (probes only) -------------------------------------
try { $null = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3; Report 'PASS' 'Ollama reachable' } catch { Report 'NOT RUN' 'Ollama' 'not running on 127.0.0.1:11434' }
$mongo = Get-Command mongod -ErrorAction SilentlyContinue
if ($mongo) { Report 'PASS' 'mongod on PATH' } else { Report 'NOT RUN' 'MongoDB' 'mongod not on PATH (backend uses the in-memory fallback)' }

Write-Host ''
Write-Host ("Summary: {0} failure(s), {1} not run. Logs: {2}" -f $script:failures, $script:notRun, $logDir)
if ($script:failures -gt 0) { exit 1 } else { exit 0 }
