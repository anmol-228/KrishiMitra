const VoiceLog = require("../models/VoiceLog");
const MLPrediction = require("../models/MLPrediction");
const memoryStore = require("../services/memoryStore");
const { isDbConnected } = require("../services/dbState");
const { normalizeText } = require("../utils/textNormalizer");
const { predictIntent } = require("../services/mlIntentService");
const { extractEntities } = require("../services/entityExtractionService");
const { resolveIntentWithFallback } = require("../services/intentFallbackService");
const { createActivityLogs } = require("../services/activityService");
const { getHistory, formatHistoryList, buildHistorySubject, formatWhen } = require("../services/historyService");
const { createOrUpdateCropCycles, getActiveCropCycles } = require("../services/cropCycleService");
const { saveHealthObservation } = require("../services/cropHealthService");
const { answerKnowledgeQuery } = require("../services/ragKnowledgeService");
const { createReminder, listReminders } = require("../services/reminderService");
const { response } = require("../services/responseService");
const { transcribeAudio } = require("../services/speechToTextService");
const { detectInputLanguage, resolveResponseLanguage } = require("../services/languageService");
const { sanitizeFarmerText, sanitizeFarmerAnswer } = require("../services/farmerAnswerSanitizer");
const { localizeCrop } = require("../services/entityLabelService");
const { scopedUserId } = require("../utils/userScope");

// activity_log/crop_cycle_log/crop_health_log/reminder_create write a record;
// reminder_query/history_query/crop_cycle_query answer from existing records;
// knowledge_query answers a question; unknown/out-of-scope saves nothing.
const ACTION_TYPE = {
  activity_log: "save",
  crop_cycle_log: "save",
  crop_health_log: "save",
  reminder_create: "save",
  reminder_query: "query",
  history_query: "query",
  crop_cycle_query: "query",
  knowledge_query: "answer",
  unknown: "unknown"
};

// Tells the frontend which secondary-action label/button to show, so a
// query/answer result never shows a save-flavored "Record another" button
// and a save result never shows an "Ask again" button.
const BUTTON_HINT = {
  activity_log: "record_another",
  crop_cycle_log: "record_another",
  crop_health_log: "record_another",
  reminder_create: "record_another",
  reminder_query: "ask_again",
  history_query: "ask_again",
  crop_cycle_query: "ask_again",
  knowledge_query: "ask_another_question",
  unknown: "ask_again"
};

async function saveVoiceLog(payload) {
  if (isDbConnected()) return VoiceLog.create(payload);
  return memoryStore.add("voiceLogs", payload);
}

async function savePrediction(payload) {
  if (isDbConnected()) return MLPrediction.create(payload);
  return memoryStore.add("mlPredictions", payload);
}

async function processVoice(req, res, next) {
  try {
    const { text, language = "en", speechLanguage = "" } = req.body;
    // Coerced to a plain string: an object such as {"$ne":"x"} must never reach
    // a MongoDB filter, and a missing id means the anonymous scope, not "all users".
    const userId = scopedUserId(req.body.userId);
    if (!text || !String(text).trim()) {
      res.status(400).json({ error: "Text is required." });
      return;
    }

    // Four separate language concepts (see services/languageService.js):
    // `language` here is the legacy/uiLanguage-ish field the frontend has
    // always sent; it must not blindly decide the reply. detectedInputLanguage
    // comes from the actual text, and responseLanguage is what every
    // user-facing message below is generated in.
    const detectedInputLanguage = detectInputLanguage(text);
    const responseLanguage = resolveResponseLanguage({ text, requestedLanguage: language, speechLanguage });

    const normalizedText = normalizeText(text);
    const prediction = await predictIntent(normalizedText);
    let entities = extractEntities(text, { language: detectedInputLanguage, intent: prediction.intent });

    // Deterministic intent resolution with a fixed priority order (knowledge
    // question override first, then entity-based routing, then ML/keyword).
    const resolution = resolveIntentWithFallback({
      text: normalizedText,
      language: detectedInputLanguage,
      mlIntent: prediction.intent,
      confidence: prediction.confidence,
      entities
    });
    let intent = resolution.intent;
    const intentSource = resolution.intentSource;
    if (intent !== prediction.intent) {
      // Re-extract so date fields match the corrected intent (e.g. reminder).
      entities = extractEntities(text, { language: detectedInputLanguage, intent });
    }
    let responseText = "";
    let data = null;
    let source = null;
    let success = true;
    let knowledgeDeveloperDetails = null;

    if (intent === "activity_log") {
      if (!entities.crop) {
        responseText = response(responseLanguage, "activityMissingCrop");
        success = false;
      } else if (!entities.activity) {
        responseText = response(responseLanguage, "activityMissingActivity");
        success = false;
      } else {
        data = await createActivityLogs({ text, language: detectedInputLanguage, entities, userId });
        if (data.length > 1) {
          responseText = response(responseLanguage, "activityBatchSaved", {
            activity: entities.activity,
            crops: entities.crops.map((crop) => localizeCrop(crop, responseLanguage)).join(", ")
          });
        } else {
          responseText = entities.quantity
            ? response(responseLanguage, "activitySavedWithQuantity", entities)
            : response(responseLanguage, "activitySaved", entities);
        }
      }
    } else if (intent === "history_query") {
      data = await getHistory({ ...entities, userId });
      if (!data.length) {
        // Never falls through to the knowledge base for a memory lookup —
        // a clear "nothing logged yet" answer with a way forward instead.
        responseText = response(responseLanguage, "noRecordFound", {
          subject: buildHistorySubject(entities, responseLanguage)
        });
      } else if (entities.activity && data.length === 1) {
        // "मैंने सिंचाई कब किया था" -> one clear, direct last-activity answer.
        // `when` (not `date`) so a today record reads as a time ("आज 11:49
        // am") — response()'s own date auto-formatting only handles full
        // dates and would otherwise clobber this pre-formatted string.
        const when = formatWhen(data[0].date || data[0].createdAt, responseLanguage);
        responseText = entities.crop
          ? response(responseLanguage, "historyLastFoundCrop", { crop: entities.crop, activity: entities.activity, when })
          : response(responseLanguage, "historyLastFound", { activity: entities.activity, when });
      } else if (entities.activity) {
        // Same activity, several matching records -> numbered list.
        responseText = response(responseLanguage, "historyListFound", {
          activity: entities.activity,
          count: data.length,
          list: formatHistoryList(data, responseLanguage, { showActivity: false })
        });
      } else {
        // No specific activity requested ("मेरे पिछले काम दिखाओ") -> general
        // recent-work list naming both crop and activity per line.
        responseText = response(responseLanguage, "historyGeneralList", {
          count: data.length,
          list: formatHistoryList(data, responseLanguage)
        });
      }
    } else if (intent === "knowledge_query") {
      const result = await answerKnowledgeQuery(normalizedText, 5, { language: responseLanguage, crop: entities.crop });
      data = result.answer;
      knowledgeDeveloperDetails = result.developerDetails || null;
      if (result.found) {
        source = result.answer.sourcesUsed?.[0] || null;
        responseText = result.answer.mainAnswer;
      } else {
        responseText = result.answer.mainAnswer || response(responseLanguage, "knowledgeNotFound");
      }
    } else if (intent === "crop_cycle_log") {
      if (!entities.crop) {
        responseText = response(responseLanguage, "cropCycleMissingCrop");
        success = false;
      } else {
        data = await createOrUpdateCropCycles({ text, entities, userId });
        const firstCycle = data[0] || {};
        responseText = firstCycle.growthStage
          ? response(responseLanguage, "cropCycleUpdated", { crop: firstCycle.crop, growthStage: firstCycle.growthStage })
          : response(responseLanguage, "cropCycleStarted", { crop: firstCycle.crop });
      }
    } else if (intent === "crop_cycle_query") {
      data = await getActiveCropCycles({ userId });
      const activeCropSubject =
        responseLanguage === "hi" ? "सक्रिय फसल चक्र" : responseLanguage === "hinglish" ? "active crop cycle" : "an active crop cycle";
      responseText = data.length
        ? response(responseLanguage, "activeCropsFound", { count: data.length, crop: data[0].crop, growthStage: data[0].growthStage || "Active" })
        : response(responseLanguage, "noRecordFound", { subject: activeCropSubject });
    } else if (intent === "crop_health_log") {
      data = await saveHealthObservation({ text, language: detectedInputLanguage, entities, userId });
      responseText = response(responseLanguage, "cropHealthSaved", entities);
    } else if (intent === "reminder_create") {
      data = await createReminder({ text, language: detectedInputLanguage, entities, userId });
      responseText = response(responseLanguage, "reminderCreated", {
        crop: data.crop || entities.crop || "crop",
        activity: data.activity || entities.activity || "activity",
        date: data.reminderDate
      });
    } else if (intent === "reminder_query") {
      data = await listReminders({ userId });
      responseText = data.length
        ? response(responseLanguage, data.length === 1 ? "reminderListFoundOne" : "reminderListFound", { count: data.length, date: data[0].reminderDate })
        : response(responseLanguage, "noRemindersFound");
    } else {
      responseText = response(responseLanguage, "unknownIntent");
      success = false;
    }

    const actionType = ACTION_TYPE[intent] || "unknown";
    const buttonHint = BUTTON_HINT[intent] || "ask_again";
    const saved = actionType === "save" && success !== false;

    // Final farmer-facing safety net: strips any internal record/database/
    // JSON wording and normalizes numeric ranges on every user-visible field,
    // regardless of which service produced the text (deterministic template,
    // Ollama, or the raw KB path). Never touches entities/source/developer
    // payload fields below.
    responseText = sanitizeFarmerText(responseText, responseLanguage);
    if (data && typeof data === "object" && !Array.isArray(data) && typeof data.mainAnswer === "string") {
      data = sanitizeFarmerAnswer(data, responseLanguage);
    }

    const voiceLog = await saveVoiceLog({
      userId,
      originalText: text,
      normalizedText,
      language: detectedInputLanguage,
      detectedIntent: intent,
      confidence: prediction.confidence,
      entities,
      response: responseText,
      success
    });
    await savePrediction({
      voiceLogId: voiceLog._id,
      modelName: prediction.modelName,
      modelVersion: "v1",
      predictedIntent: intent,
      confidence: prediction.confidence,
      fallbackUsed: prediction.fallbackUsed
    });

    res.json({
      success,
      // New, explicit language/action fields (see languageService.js).
      originalText: text,
      userId,
      detectedInputLanguage,
      responseLanguage,
      speechRecognitionLanguage: speechLanguage || detectedInputLanguage,
      actionType,
      buttonHint,
      saved,
      userMessage: responseText,
      message: responseText,
      details: data,
      meta: {
        userId,
        language: responseLanguage,
        mode: userId ? "real" : "memory"
      },
      developerDetails: {
        intent,
        intentSource,
        confidence: prediction.confidence,
        fallbackUsed: prediction.fallbackUsed,
        entities,
        source,
        modelName: prediction.modelName,
        ...(knowledgeDeveloperDetails || {})
      },
      // Legacy fields kept for backward compatibility.
      recognizedText: text,
      normalizedText,
      intent,
      intentSource,
      confidence: prediction.confidence,
      fallbackUsed: prediction.fallbackUsed,
      entities,
      response: responseText,
      data,
      source,
      voiceLogId: voiceLog._id
    });
  } catch (error) {
    next(error);
  }
}

async function transcribeVoice(req, res, next) {
  try {
    const { language = "en", mimeType = "", audioBase64 = "" } = req.body || {};
    const result = await transcribeAudio({ language, mimeType, audioBase64 });
    res.status(result.error === "invalid_audio" ? 400 : 200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = { processVoice, transcribeVoice };
