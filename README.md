<p align="center">
  <img src="docs/assets/README_Hero.png" alt="KrishiMitra: multilingual voice-first research prototype for farm records and crop-knowledge retrieval" width="100%">
</p>

# KrishiMitra

**Say what you did on the farm, or ask a crop question, in English, Hindi or Hinglish.** KrishiMitra turns one short spoken or typed command into a structured farm record, an answer from your own history, or a crop-knowledge lookup.

![Status: research prototype](https://img.shields.io/badge/status-research%20prototype-B87900)
![Python 3.12](https://img.shields.io/badge/Python-3.12-166534)
![Node.js 24](https://img.shields.io/badge/Node.js-24-166534)
![License: MIT](https://img.shields.io/badge/license-MIT-0F5F2F)
[![CI](https://github.com/anmol-228/KrishiMitra/actions/workflows/ci.yml/badge.svg)](https://github.com/anmol-228/KrishiMitra/actions/workflows/ci.yml)

Developed as a research project in June and July 2026. Formal title: *A Multilingual Voice-First Machine Learning Framework for Structured Farm Lifecycle Management and Agricultural Knowledge Retrieval*.

> [!IMPORTANT]
> This is a research prototype, **not** agricultural advice. All data is script-generated or developer-written, no agronomist has reviewed the knowledge content, no farmer has tested it, and there is no authentication. See [Limitations](#limitations).

**Contents:** [Why](#why) · [What it does](#what-it-does) · [Preview](#preview) · [Architecture](#architecture) · [Results](#results) · [Quick start](#quick-start) · [Repository](#repository-layout) · [Limitations](#limitations)

## At a glance

| | In short |
|---|---|
| **Problem** | Farm tools tend to separate record-keeping (forms) from advice (chat). |
| **Approach** | One command endpoint: a small classifier, rule-based entity extraction and a priority router decide whether to write a record, read your history, or retrieve knowledge. |
| **Main finding** | On 72 developer-written commands the integrated router labelled 56 correctly (77.8%), against 42 (58.3%) for the classifier alone. The gain comes from rules around the model, not from retraining it. |
| **Retrieval** | On 140 generated queries, a relevant record ranked first for 124 (88.6%) with MiniLM plus a hand-written rerank, against 85 (60.7%) for a lexical baseline. |
| **Honest caveat** | The router rules and the rerank were written in the same project as these test sets, so treat both gains as optimistic. They measure labels and record matching, not whether any answer is agronomically correct. |

## Why

A farmer who has just watered a field may want two things: to remember that it happened, and to ask why the leaves look yellow. Form-based record tools make the first slow, and advice chatbots usually forget it. Commands also arrive mixed: `Kal tamatar ko paani dena hai` is Hindi grammar in Latin script.

That raises a concrete engineering question: **can one multilingual command interface reliably tell a new record, a question about past records and a general crop question apart?** KrishiMitra is one attempt, with the failure cases measured and kept.

## What it does

| Capability | Example |
|---|---|
| Log farm work | `I watered tomato today` · `आज मैंने टमाटर में सिंचाई की` · `aaj tamatar mein khaad dala` |
| Track crop cycles and health notes | sowing or transplanting starts or updates a cycle; symptoms are saved as observations |
| Reminders and calendar | `kal paani dena hai` creates a reminder |
| Ask your own history | `When did I water tomato?` answers only from your saved records |
| Ask a crop question | `How do I grow tomatoes?` returns guidance with a caution note |
| Refuse out-of-scope topics | market prices and loans are deliberately not answered |
| Voice input | browser speech recognition by default; optional offline Vosk |
| Embeddable chatbot | the same pipeline behind `/chatbot` and `/embed/chatbot` |

## Preview

<p align="center"><a href="docs/assets/KrishiMitra_Demo.mp4"><img src="docs/assets/Video_Cover.png" alt="Watch the narrated KrishiMitra demo" width="620"></a></p>

**[Watch the demo (1 min 44 s)](docs/assets/KrishiMitra_Demo.mp4)**: captioned, with a synthetic voice-over; processing waits are shortened and disclosed on screen.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/assets/screenshots/02_english_activity_saved.png" alt="Home screen confirming that tomato irrigation was recorded"><br><sub>A typed English command saved as a farm record</sub></td>
<td width="33%" valign="top"><img src="docs/assets/screenshots/03_hindi_activity_saved.png" alt="Home screen confirming a wheat irrigation record in Hindi"><br><sub>A Hindi command, confirmed in Hindi</sub></td>
<td width="33%" valign="top"><img src="docs/assets/screenshots/04_hinglish_history_query.png" alt="Home screen answering when the tomato was last irrigated, in Hinglish"><br><sub>A Hinglish question answered from saved history</sub></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="docs/assets/screenshots/06_knowledge_answer_with_caution.png" alt="Pest guidance for tomato with a source line and an expert-check caution"><br><sub>A crop question: template answer with source and caution</sub></td>
<td width="33%" valign="top"><img src="docs/assets/screenshots/05_crop_calendar.png" alt="Crop calendar listing activities, a sowing stage and a reminder"><br><sub>Calendar of saved activities, crop stage and reminder</sub></td>
<td width="33%" valign="top"><img src="docs/assets/screenshots/07_embeddable_chatbot.png" alt="Chat window saving a fertilizer record and answering when it was applied"><br><sub>The embeddable chatbot using the same backend</sub></td>
</tr>
</table>

Genuine captures of the running app with demo data, using the trained intent model and MiniLM.

## Architecture

<p align="center">
  <img src="docs/assets/Architecture.svg" alt="Command pipeline: input, language detection, intent classifier, entity extraction, priority router, then either farm-record services or knowledge retrieval and a template answer" width="640">
</p>

1. **Language detection** (English, Hindi, Hinglish) and light normalization.
2. **Intent classifier:** TF-IDF with Logistic Regression over nine intents; below 0.35 confidence a keyword classifier takes over.
3. **Entity extraction:** rules for crop, activity, date, quantity, field, symptom and growth stage.
4. **Priority router:** ordered rules that can override the classifier, for example a "when did I..." question goes to history, never to the knowledge base.
5. **Farm records** are read and written per user id, in MongoDB or an in-memory fallback.
6. **Knowledge questions** retrieve from 900 generated records with multilingual MiniLM and a small hand-written rerank (word-overlap retrieval if MiniLM is unavailable).

One design fact matters when reading the results: **in the default setup the answer text is a curated template chosen by topic and crop. It is not composed from the retrieved records**, which supply only the source, caution and confidence. An optional local Qwen2.5 step can rewrite the answer from the retrieved evidence; it is off by default.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Technology

| Layer | Used |
|---|---|
| Frontend | React 18, Vite 5, Tailwind CSS, Lucide icons, Web Speech API |
| Backend | Node.js, Express 4, Mongoose 8 |
| ML / NLP | Python, scikit-learn (TF-IDF, Logistic Regression), rule-based entity extraction |
| Retrieval | sentence-transformers `paraphrase-multilingual-MiniLM-L12-v2` |
| Storage | MongoDB (optional), in-memory fallback |
| Optional | Ollama with Qwen2.5 (rewrite), Vosk with FFmpeg (offline speech) |
| Tests | Node's built-in test runner (backend) |

## Results

Both evaluations below were run in **December 2026, after the main build**, as retrospective verification, on Windows 11. Every number can be recomputed from per-example files in [evaluation/results](evaluation/results).

### Intent: what each layer adds (72 developer-written commands)

<p align="center"><img src="docs/assets/Intent_Evaluation.png" alt="Correct intents out of 72: classifier alone 42 (58.33%), backend wrapper 44 (61.11%), integrated router 56 (77.78%)" width="620"></p>

| Configuration | Correct | Accuracy | English (32) | Hindi (19) | Hinglish (21) |
|---|---:|---:|---:|---:|---:|
| Classifier alone | 42/72 | 58.33% | 22 | 8 | 12 |
| Backend wrapper (normalization, keyword fallback) | 44/72 | 61.11% | 19 | 12 | 13 |
| Integrated router | 56/72 | 77.78% | 26 | 14 | 16 |

The net gain hides churn. The wrapper fixed 8 examples and broke 6, and is worse than the bare classifier on English. From classifier to router, 18 examples were corrected and 4 broken. The router rules were written in the same project that wrote these commands, so this is not an independent holdout.

On the generated train/test split the classifiers score far higher (Logistic Regression 0.971 on 418 rows), but those rows come from the same templates as the training data. That figure says little about new phrasing.

### Retrieval: matched comparison (140 generated queries)

<p align="center"><img src="docs/assets/Retrieval_Evaluation.png" alt="Relevant first result out of 140: lexical 85 (60.71%), MiniLM 108 (77.14%), MiniLM with rerank 124 (88.57%)" width="620"></p>

| Configuration | Relevant first result | Hit@1 |
|---|---:|---:|
| Lexical baseline | 85/140 | 60.71% |
| MiniLM, no rerank | 108/140 | 77.14% |
| MiniLM with rerank | 124/140 | 88.57% |

"Relevant" means the record has the right crop and contains at least half of the expected topic words (rounded down, minimum one). It is a keyword test, not expert judgement. Read the table with three more facts: the rerank was written by hand in the same project and may have been shaped by these queries; unreranked MiniLM is much *worse* than the lexical baseline on the Hinglish queries (19/40 against 38/40); and the queries are seven templates across 20 crops.

Method, definitions and reproduction commands: [docs/EVALUATION.md](docs/EVALUATION.md).

## Quick start

Tested on Windows 11 with Node.js 24. This default path needs no Python, database or model download: text commands work with a keyword classifier and word-overlap retrieval.

```powershell
git clone https://github.com/anmol-228/KrishiMitra.git
cd KrishiMitra
Copy-Item backend\windows.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
```

Run the API and the web app in two terminals:

```powershell
npm.cmd --prefix backend run dev
```

```powershell
npm.cmd --prefix frontend run dev -- --host localhost --strictPort
```

Open <http://localhost:5173> and try `I watered tomato today`, then `When did I water tomato?`.

To use the trained intent model and MiniLM retrieval, add Python 3.12 and follow [docs/SETUP.md](docs/SETUP.md), which also covers macOS/Linux commands and the optional services.

> [!WARNING]
> Run it locally only. There is no authentication, and anyone who can reach the API can read or reset any user id's records.

## Optional services

| Service | Default | Without it | Verification status |
|---|---|---|---|
| Python intent model | used when Python is configured | keyword classifier | run on Windows |
| MiniLM retrieval | off in the Windows template | word-overlap retrieval | run on Windows |
| MongoDB | off | records kept in memory, lost on restart | **not tested** for this release |
| Ollama + Qwen2.5 rewrite | off | template answer | **not tested** for this release |
| Vosk offline speech | off | browser speech recognition | one synthetic-voice smoke test only; accuracy never measured |

## Testing

```powershell
$env:ENABLE_SEMANTIC_KB = 'false'
npm.cmd --prefix backend test
Remove-Item Env:ENABLE_SEMANTIC_KB
npm.cmd --prefix frontend run build
```

135 of 135 backend tests passed on Windows 11 (December 2026). There are no frontend unit tests. Passing tests show the code behaves as written, not that its advice is right.

## Repository layout

```text
backend/       Express API: controllers, services (routing, records, retrieval), tests
frontend/      React/Vite farmer app and embeddable chatbot
ml/            Datasets, training and evaluation scripts, small model artifacts
evaluation/    Saved per-example results and scripts to check or reproduce them
docs/          Setup, architecture, evaluation, data and model notes
scripts/       One-command local checks (PowerShell and bash)
```

## Limitations

- **No real-world validation.** No farmer study, no field use, no expert review.
- **Generated data.** The intent training set (2,090 commands), 900 knowledge records and 140 queries are script-generated; the 72 evaluation commands were written by hand for the project. The 900 records share only four distinct recommendation strings.
- **Templates, not grounded generation.** The default answer does not depend on the retrieved text.
- **Weak on Hindi and Hinglish classification** for the classifier alone (Hindi 8/19, Hinglish 12/21).
- **Speech accuracy was never measured.** Browser speech recognition may send audio to the browser vendor.
- **Not production ready.** No authentication, a new Python process per prediction (a cold MiniLM query takes tens of seconds), and `npm audit` advisories, some rated critical, that remain until Mongoose 9 and Vite 8 upgrades.

The code includes reliability and user-scoping fixes made in December 2026.

**Next steps** would be farmer-authored test data, agronomist review of the content, answers built from reviewed records, speech evaluation, a persistent inference worker and authentication.

## License and citation

Code is released under the [MIT License](LICENSE). Third-party components and models keep their own licenses: see [docs/DATA_AND_MODELS.md](docs/DATA_AND_MODELS.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

To cite the software (this is not a peer-reviewed publication):

> Trivedi, A. (2026). *KrishiMitra: A multilingual voice-first research prototype for farm records and agricultural knowledge retrieval* [Computer software].
