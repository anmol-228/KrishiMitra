const { spawn } = require("child_process");
const path = require("path");

// One place decides which Python interpreter every ML bridge uses, so intent
// prediction, semantic retrieval and Vosk STT can never disagree. PYTHON_BIN is
// the documented variable; ML_PYTHON_PATH is the legacy one. Without either,
// Windows has no `python3` (it is usually the Microsoft Store stub), so use
// `python` there.
function resolvePythonBin(env = process.env, platform = process.platform) {
  return env.PYTHON_BIN || env.ML_PYTHON_PATH || (platform === "win32" ? "python" : "python3");
}

function runPython(args, options = {}) {
  const pythonPath = resolvePythonBin();
  const cwd = options.cwd || path.resolve(__dirname, "..", "..");
  const timeoutMs = Number(options.timeoutMs || process.env.PYTHON_TIMEOUT_MS || 20000);
  return new Promise((resolve, reject) => {
    const child = spawn(pythonPath, args, { cwd });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };
    // A wedged interpreter must not hang a farmer's request forever; callers
    // already fall back to the keyword classifier on rejection.
    const timer = setTimeout(() => {
      try { child.kill(); } catch (killError) { /* ignore */ }
      finish(reject, new Error(`Python timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    child.stdout.on("data", (data) => {
      stdout += data.toString();
    });
    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });
    child.on("error", (error) => finish(reject, error));
    child.on("close", (code) => {
      if (code !== 0) {
        finish(reject, new Error(stderr || `Python exited with code ${code}`));
        return;
      }
      finish(resolve, stdout.trim());
    });
  });
}

module.exports = { runPython, resolvePythonBin };
