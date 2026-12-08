// GENERATED FILE - DO NOT EDIT. Built from services/carouselBridgeStore.ts via npm run build:bridge.
const appName = "CarouselGen";
const siteUrl = "https://handwritten-carousel.vercel.app";
const contactEmail = "hello@tdeak67.com";
const openRouter = { "baseUrl": "https://openrouter.ai/api/v1", "defaultTextModel": "google/gemini-3.8-flash", "defaultImageModel": "google/gemini-3.1-flash-image-preview", "requestTimeoutMs": 6e4, "imageTimeoutMs": 12e4, "maxRetries": 2, "retryBaseDelayMs": 1e3 };
const agent = { "runtimeUrl": "/runtime/index.js", "sandboxWorkerUrl": "/runtime/sandbox-worker.js", "maxActionTimeoutMs": 3e5, "planActionTimeoutMs": 18e4, "generateSlideActionTimeoutMs": 3e5 };
const carousel = { "minSlides": 7, "maxSlides": 9, "maxQaAttempts": 3, "imageAspectRatio": "3:4", "maxScreenshotBytes": 5242880, "allowedScreenshotMimeTypes": ["image/png", "image/jpeg", "image/webp"], "defaultBranding": { "name": "", "website": "" }, "pdf": { "widthPx": 800, "heightPx": 1066, "defaultFilename": "my-linkedin-carousel.pdf" } };
const rawConfig = {
  appName,
  siteUrl,
  contactEmail,
  openRouter,
  agent,
  carousel
};
function assertNonEmptyString(value, path) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Configuration error: "${path}" must be a non-empty string.`);
  }
  return value;
}
function assertPositiveNumber(value, path) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Configuration error: "${path}" must be a positive number.`);
  }
  return value;
}
function assertPositiveInteger(value, path) {
  const num = assertPositiveNumber(value, path);
  if (!Number.isInteger(num)) {
    throw new Error(`Configuration error: "${path}" must be a positive integer.`);
  }
  return num;
}
function validateConfig(cfg) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u;
  assertNonEmptyString(cfg.appName, "appName");
  assertNonEmptyString(cfg.siteUrl, "siteUrl");
  assertNonEmptyString(cfg.contactEmail, "contactEmail");
  assertNonEmptyString((_a = cfg.openRouter) == null ? void 0 : _a.baseUrl, "openRouter.baseUrl");
  assertNonEmptyString((_b = cfg.openRouter) == null ? void 0 : _b.defaultTextModel, "openRouter.defaultTextModel");
  assertNonEmptyString((_c = cfg.openRouter) == null ? void 0 : _c.defaultImageModel, "openRouter.defaultImageModel");
  assertPositiveNumber((_d = cfg.openRouter) == null ? void 0 : _d.requestTimeoutMs, "openRouter.requestTimeoutMs");
  assertPositiveNumber((_e = cfg.openRouter) == null ? void 0 : _e.imageTimeoutMs, "openRouter.imageTimeoutMs");
  assertNonEmptyString((_f = cfg.agent) == null ? void 0 : _f.runtimeUrl, "agent.runtimeUrl");
  assertNonEmptyString((_g = cfg.agent) == null ? void 0 : _g.sandboxWorkerUrl, "agent.sandboxWorkerUrl");
  const maxActionTimeout = assertPositiveInteger((_h = cfg.agent) == null ? void 0 : _h.maxActionTimeoutMs, "agent.maxActionTimeoutMs");
  if (maxActionTimeout < 100 || maxActionTimeout > 3e5) {
    throw new Error('Configuration error: "agent.maxActionTimeoutMs" must be between 100 and 300000.');
  }
  const planActionTimeout = assertPositiveInteger((_i = cfg.agent) == null ? void 0 : _i.planActionTimeoutMs, "agent.planActionTimeoutMs");
  if (planActionTimeout < 100 || planActionTimeout > maxActionTimeout) {
    throw new Error(
      `Configuration error: "agent.planActionTimeoutMs" must be between 100 and ${maxActionTimeout}.`
    );
  }
  const generateSlideActionTimeout = assertPositiveInteger(
    (_j = cfg.agent) == null ? void 0 : _j.generateSlideActionTimeoutMs,
    "agent.generateSlideActionTimeoutMs"
  );
  if (generateSlideActionTimeout < 100 || generateSlideActionTimeout > maxActionTimeout) {
    throw new Error(
      `Configuration error: "agent.generateSlideActionTimeoutMs" must be between 100 and ${maxActionTimeout}.`
    );
  }
  const minSlides = assertPositiveInteger((_k = cfg.carousel) == null ? void 0 : _k.minSlides, "carousel.minSlides");
  const maxSlides = assertPositiveInteger((_l = cfg.carousel) == null ? void 0 : _l.maxSlides, "carousel.maxSlides");
  if (maxSlides < minSlides) {
    throw new Error('Configuration error: "carousel.maxSlides" must be >= "carousel.minSlides".');
  }
  assertPositiveInteger((_m = cfg.carousel) == null ? void 0 : _m.maxQaAttempts, "carousel.maxQaAttempts");
  assertNonEmptyString((_n = cfg.carousel) == null ? void 0 : _n.imageAspectRatio, "carousel.imageAspectRatio");
  assertPositiveInteger((_o = cfg.carousel) == null ? void 0 : _o.maxScreenshotBytes, "carousel.maxScreenshotBytes");
  assertPositiveNumber((_q = (_p = cfg.carousel) == null ? void 0 : _p.pdf) == null ? void 0 : _q.widthPx, "carousel.pdf.widthPx");
  assertPositiveNumber((_s = (_r = cfg.carousel) == null ? void 0 : _r.pdf) == null ? void 0 : _s.heightPx, "carousel.pdf.heightPx");
  assertNonEmptyString((_u = (_t = cfg.carousel) == null ? void 0 : _t.pdf) == null ? void 0 : _u.defaultFilename, "carousel.pdf.defaultFilename");
  return cfg;
}
const appConfig = validateConfig(rawConfig);
const DB_NAME = "CarouselGenStore";
const STORE_NAME = "secrets";
const DB_VERSION = 1;
const KEYS = {
  apiKey: "openrouter_api_key",
  textModel: "text_model",
  imageModel: "image_model"
};
let dbPromise = null;
function getDB() {
  if (dbPromise) {
    return dbPromise;
  }
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      dbPromise = null;
      reject(new Error("IndexedDB is unavailable in this browser context."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open IndexedDB."));
    };
  });
  return dbPromise;
}
async function getSecret(key) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : void 0);
    req.onerror = () => reject(req.error ?? new Error(`Failed to read "${key}" from IndexedDB.`));
  });
}
async function getStoredApiKey() {
  return await getSecret(KEYS.apiKey) ?? "";
}
async function getStoredTextModel() {
  return await getSecret(KEYS.textModel) || appConfig.openRouter.defaultTextModel;
}
async function getStoredImageModel() {
  return await getSecret(KEYS.imageModel) || appConfig.openRouter.defaultImageModel;
}
function extractJSON(text) {
  let cleanText = text.trim();
  if (cleanText.includes("```")) {
    const firstMatch = cleanText.match(/```(?:json)?/);
    if (firstMatch && firstMatch.index !== void 0) {
      const startIndex = firstMatch.index + firstMatch[0].length;
      const endIndex = cleanText.lastIndexOf("```");
      if (endIndex > startIndex) {
        cleanText = cleanText.substring(startIndex, endIndex).trim();
      }
    }
  }
  return JSON.parse(cleanText);
}
function validateCarouselPlan(raw) {
  const candidate = Array.isArray(raw) ? raw : raw && typeof raw === "object" && Array.isArray(raw.slides) ? raw.slides : null;
  if (!candidate) {
    throw new Error('Planner response must be a JSON object containing a "slides" array.');
  }
  const { minSlides, maxSlides } = appConfig.carousel;
  if (candidate.length < minSlides || candidate.length > maxSlides) {
    throw new Error(
      `Planner returned ${candidate.length} slides; expected between ${minSlides} and ${maxSlides}.`
    );
  }
  return candidate.map((item, idx) => {
    if (!item || typeof item !== "object") {
      throw new Error(`Slide ${idx + 1} is not a valid object.`);
    }
    const obj = item;
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    const content = typeof obj.content === "string" ? obj.content.trim() : "";
    const visualPrompt = typeof obj.visualPrompt === "string" ? obj.visualPrompt.trim() : "";
    const textLabels = Array.isArray(obj.textLabels) ? obj.textLabels.filter((l) => typeof l === "string" && l.trim().length > 0).map((l) => l.trim()) : [];
    if (!title || !visualPrompt) {
      throw new Error(`Slide ${idx + 1} is missing required "title" or "visualPrompt".`);
    }
    const id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `slide-${Date.now()}-${idx}`;
    return {
      id,
      title,
      content: content || title,
      visualPrompt,
      textLabels
    };
  });
}
function combineSignals(timeoutMs, externalSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Request timed out.")), timeoutMs);
  const onExternalAbort = () => {
    controller.abort((externalSignal == null ? void 0 : externalSignal.reason) ?? new Error("Request cancelled."));
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal == null ? void 0 : externalSignal.removeEventListener("abort", onExternalAbort);
    }
  };
}
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal == null ? void 0 : signal.aborted) {
      reject(signal.reason ?? new Error("Request cancelled."));
      return;
    }
    const timer = setTimeout(() => {
      signal == null ? void 0 : signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject((signal == null ? void 0 : signal.reason) ?? new Error("Request cancelled."));
    };
    signal == null ? void 0 : signal.addEventListener("abort", onAbort, { once: true });
  });
}
async function fetchWithTimeoutAndRetry(url, init, externalSignal, options) {
  var _a, _b;
  const { requestTimeoutMs, maxRetries, retryBaseDelayMs } = appConfig.openRouter;
  const timeoutMs = (options == null ? void 0 : options.timeoutMs) ?? requestTimeoutMs;
  const retryOnTimeout = (options == null ? void 0 : options.retryOnTimeout) ?? true;
  const retryOnServerError = (options == null ? void 0 : options.retryOnServerError) ?? true;
  const retryOnNetworkError = (options == null ? void 0 : options.retryOnNetworkError) ?? true;
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const { signal, cleanup } = combineSignals(timeoutMs, externalSignal);
    try {
      const response = await fetch(url, { ...init, signal });
      cleanup();
      const retryable = response.status === 429 || retryOnServerError && response.status >= 500;
      if (!retryable || attempt === maxRetries) {
        return response;
      }
      await ((_b = (_a = response.body) == null ? void 0 : _a.cancel) == null ? void 0 : _b.call(_a).catch(() => void 0));
      await sleep(retryBaseDelayMs * Math.pow(2, attempt), externalSignal);
    } catch (err) {
      cleanup();
      lastError = err;
      const isTimeoutOrAbort = signal.aborted;
      if ((externalSignal == null ? void 0 : externalSignal.aborted) || !retryOnTimeout && isTimeoutOrAbort || !retryOnNetworkError && !isTimeoutOrAbort || attempt === maxRetries) {
        throw err;
      }
      await sleep(retryBaseDelayMs * Math.pow(2, attempt), externalSignal);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Network request failed.");
}
function openRouterHeaders(apiKey) {
  var _a;
  const referer = typeof window !== "undefined" && ((_a = window.location) == null ? void 0 : _a.origin) ? window.location.origin : appConfig.siteUrl;
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    "HTTP-Referer": referer,
    "X-Title": appConfig.appName
  };
}
async function planCarousel(postText, screenshots, branding, apiKey, textModel, signal) {
  var _a, _b, _c;
  if (!apiKey.trim()) {
    throw new Error("OpenRouter API key is missing. Set it in Settings first.");
  }
  if (!textModel.trim()) {
    throw new Error("Text model is not configured in Settings.");
  }
  const { minSlides, maxSlides } = appConfig.carousel;
  const systemInstruction = `
You are an expert LinkedIn content strategist.
Analyze the provided post text and screenshots to create a ${minSlides} to ${maxSlides} slide LinkedIn carousel.
The goal is to turn complex topics into simple, educational whiteboard diagrams.
Each slide needs:
1. "title": A short internal title.
2. "content": The main text content that should appear on the slide.
3. "visualPrompt": A specific content and diagram description for the whiteboard. It MUST list ALL exact text labels to be drawn on the board and MUST NOT mention general whiteboard style, marker colors, camera angle, or branding initials/websites.
4. "textLabels": An array of exact short text labels to be written on the whiteboard (excluding initials/websites).

Incorporate the content of the LinkedIn post and any key details from attached screenshots.

Return ONLY a valid JSON object matching this exact shape:
{
  "slides": [
    {
      "title": "string",
      "content": "string",
      "visualPrompt": "string",
      "textLabels": ["string"]
    }
  ]
}
`.trim();
  const contentParts = [
    {
      type: "text",
      text: `LinkedIn Post${branding.name ? ` (Author: ${branding.name})` : ""}: ${postText}
Create ${minSlides}-${maxSlides} educational slides based on this.`
    }
  ];
  for (const s of screenshots) {
    contentParts.push({
      type: "image_url",
      image_url: { url: s }
    });
  }
  const response = await fetchWithTimeoutAndRetry(
    `${appConfig.openRouter.baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: openRouterHeaders(apiKey),
      body: JSON.stringify({
        model: textModel,
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: contentParts }
        ],
        response_format: { type: "json_object" }
      })
    },
    signal
  );
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenRouter planning failed (${response.status}): ${errText.slice(0, 240)}`);
  }
  const data = await response.json();
  const content = (_c = (_b = (_a = data == null ? void 0 : data.choices) == null ? void 0 : _a[0]) == null ? void 0 : _b.message) == null ? void 0 : _c.content;
  if (!content) {
    throw new Error("Empty response content from OpenRouter text model.");
  }
  const parsed = extractJSON(content);
  return validateCarouselPlan(parsed);
}
function buildWhiteboardPrompt(visualPrompt, branding, feedback, transparentFriendly = false) {
  const brandLine = branding.name || branding.website ? `- In the bottom right corner of the whiteboard surface, neatly handwrite: "${[branding.name, branding.website].filter(Boolean).join(" · ")}".` : "- Leave the bottom right corner clean.";
  if (transparentFriendly) {
    return `A direct, flat, perfectly front-on straight camera view of a hand-drawn whiteboard infographic diagram on a pure, uniform, completely flat solid #FFFFFF pure-white background.
The background must be 100% pure solid #FFFFFF white everywhere with zero drop shadows, zero vignette, zero paper grain, zero gray tint, zero borders or frames, zero office background, and generous pure-white margin around the entire diagram.

On this pure #FFFFFF white surface is a neat, hand-drawn diagram and clear, readable handwritten text detailing the following content:
${visualPrompt}

${feedback ? `Correction instructions from previous attempt: ${feedback}
` : ""}Style guidelines:
- Everything is hand-drawn neatly using bold, high-contrast black, cobalt-blue, and vermilion-red dry-erase markers so every stroke stands out crisply against #FFFFFF white.
- Use clean pastel-yellow or soft-pink highlighter accents only inside small key terms/badges, keeping all surrounding canvas pure #FFFFFF.
- Simple, clean line-art icons and arrows showing flows with generous whitespace between elements.
${brandLine}
- Crisp, educational whiteboard infographic aesthetic optimized for clean white-background cutout.`;
  }
  return `A direct, flat, perfectly front-on straight camera view of a clean, white whiteboard.
The whiteboard fills the entire frame. No tilt, no perspective angles, no background office, no whiteboard stand, no markers on tray. Just the flat 2D surface of the board itself.

On the whiteboard is a neat, hand-drawn diagram and clear, readable handwritten text detailing the following content:
${visualPrompt}

${feedback ? `Correction instructions from previous attempt: ${feedback}
` : ""}Style guidelines:
- Everything is hand-drawn neatly using professional black, blue, and red dry-erase markers.
- Colorful light yellow or pink highlighter highlights are used for key terms/boxes.
- Simple, clean line-art icons and arrows showing flows.
${brandLine}
- Highly polished, educational whiteboard aesthetic.`;
}
function extractImageDataUrl(item) {
  if (typeof item.url === "string" && item.url.trim()) {
    return item.url;
  }
  if (typeof item.b64_json === "string" && item.b64_json.trim()) {
    const mediaType = typeof item.media_type === "string" && item.media_type.startsWith("image/") ? item.media_type : "image/png";
    return `data:${mediaType};base64,${item.b64_json}`;
  }
  return "";
}
async function runSpellingQaCheck(imageUrl, textLabels, apiKey, textModel, signal) {
  var _a, _b, _c;
  try {
    const qaResponse = await fetchWithTimeoutAndRetry(
      `${appConfig.openRouter.baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: openRouterHeaders(apiKey),
        body: JSON.stringify({
          model: textModel,
          messages: [
            {
              role: "user",
              content: [
                { type: "image_url", image_url: { url: imageUrl } },
                {
                  type: "text",
                  text: `You are a Quality Assurance assistant checking a hand-drawn whiteboard image for spelling mistakes, typos, scrambled text, or gibberish words.
The image is supposed to contain these exact text labels:
${textLabels.map((l) => `- "${l}"`).join("\n")}

Determine if there are any spelling mistakes, typos, scrambled letters, or illegible words on the board.
If even one letter of the target labels is wrong or illegible, mark "hasErrors" as true.

Return ONLY a raw JSON object:
{
  "hasErrors": boolean,
  "feedback": "Detailed description of errors found, or empty string if none"
}`
                }
              ]
            }
          ],
          response_format: { type: "json_object" }
        })
      },
      signal
    );
    if (!qaResponse.ok) {
      return { ok: false, error: `QA check HTTP ${qaResponse.status}` };
    }
    const qaData = await qaResponse.json();
    const qaContent = (_c = (_b = (_a = qaData == null ? void 0 : qaData.choices) == null ? void 0 : _a[0]) == null ? void 0 : _b.message) == null ? void 0 : _c.content;
    if (!qaContent) {
      return { ok: false, error: "QA check returned empty content." };
    }
    const parsed = extractJSON(qaContent);
    return {
      ok: true,
      hasErrors: Boolean(parsed == null ? void 0 : parsed.hasErrors),
      feedback: typeof (parsed == null ? void 0 : parsed.feedback) === "string" ? parsed.feedback : ""
    };
  } catch (err) {
    if (signal == null ? void 0 : signal.aborted) throw err;
    return {
      ok: false,
      error: err instanceof Error ? err.message : "QA check failed unexpectedly."
    };
  }
}
async function generateSlideImage(visualPrompt, branding, textLabels, apiKey, textModel, imageModel, signal, options) {
  var _a, _b;
  if (!apiKey.trim()) {
    throw new Error("OpenRouter API key is missing. Set it in Settings first.");
  }
  if (!imageModel.trim()) {
    throw new Error("Image model is not configured in Settings.");
  }
  const maxAttempts = appConfig.carousel.maxQaAttempts;
  const aspectRatio = ((_a = options == null ? void 0 : options.aspectRatio) == null ? void 0 : _a.trim()) || appConfig.carousel.imageAspectRatio;
  const transparentFriendly = Boolean(options == null ? void 0 : options.transparentFriendly);
  let lastImageUrl = "";
  let lastFeedback = "";
  let qaStatus = "skipped";
  let qaFeedback;
  let attemptsUsed = 0;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attemptsUsed = attempt;
    const fullPrompt = buildWhiteboardPrompt(visualPrompt, branding, lastFeedback, transparentFriendly);
    const imgResponse = await fetchWithTimeoutAndRetry(
      `${appConfig.openRouter.baseUrl}/images`,
      {
        method: "POST",
        headers: openRouterHeaders(apiKey),
        body: JSON.stringify({
          model: imageModel,
          prompt: fullPrompt,
          aspect_ratio: aspectRatio
        })
      },
      signal,
      {
        timeoutMs: appConfig.openRouter.imageTimeoutMs,
        retryOnTimeout: false,
        retryOnServerError: false,
        retryOnNetworkError: false
      }
    );
    if (!imgResponse.ok) {
      const errText = await imgResponse.text();
      throw new Error(`OpenRouter image generation failed (${imgResponse.status}): ${errText.slice(0, 240)}`);
    }
    const imgData = await imgResponse.json();
    if (imgData == null ? void 0 : imgData.error) {
      throw new Error(imgData.error.message || "OpenRouter Image API error.");
    }
    const item = (_b = imgData == null ? void 0 : imgData.data) == null ? void 0 : _b[0];
    if (!item || typeof item !== "object") {
      throw new Error("No image was returned in the OpenRouter response.");
    }
    const imageUrl = extractImageDataUrl(item);
    if (!imageUrl) {
      throw new Error("No image URL or base64 data found in the OpenRouter response.");
    }
    lastImageUrl = imageUrl;
    if (!textLabels || textLabels.length === 0) {
      qaStatus = "skipped";
      qaFeedback = "No text labels provided for spelling QA.";
      break;
    }
    const qa = await runSpellingQaCheck(imageUrl, textLabels, apiKey, textModel, signal);
    if (qa.ok === false) {
      qaStatus = "skipped";
      qaFeedback = qa.error;
      break;
    }
    if (!qa.hasErrors) {
      qaStatus = "passed";
      qaFeedback = void 0;
      break;
    }
    qaStatus = "failed";
    qaFeedback = qa.feedback || "Detected spelling or legibility issues.";
    lastFeedback = `In your previous attempt, the whiteboard had spelling/text errors: ${qaFeedback}. Please spell these words EXACTLY and clearly: ${textLabels.join(", ")}.`;
  }
  return {
    imageUrl: lastImageUrl,
    qaStatus,
    qaFeedback,
    attemptsUsed
  };
}
const bridgeConfig = Object.freeze({
  minSlides: appConfig.carousel.minSlides,
  maxSlides: appConfig.carousel.maxSlides,
  maxQaAttempts: appConfig.carousel.maxQaAttempts,
  imageAspectRatio: appConfig.carousel.imageAspectRatio,
  pdfDefaultFilename: appConfig.carousel.pdf.defaultFilename,
  planActionTimeoutMs: appConfig.agent.planActionTimeoutMs,
  generateSlideActionTimeoutMs: appConfig.agent.generateSlideActionTimeoutMs
});
async function getReadinessStatus() {
  try {
    const [apiKey, textModel, imageModel] = await Promise.all([
      getStoredApiKey(),
      getStoredTextModel(),
      getStoredImageModel()
    ]);
    return {
      hasApiKey: Boolean(apiKey && apiKey.trim()),
      textModel,
      imageModel
    };
  } catch (err) {
    return {
      hasApiKey: false,
      textModel: appConfig.openRouter.defaultTextModel,
      imageModel: appConfig.openRouter.defaultImageModel,
      storageError: err instanceof Error ? `Failed to read saved settings from IndexedDB: ${err.message}` : "Failed to read saved settings from IndexedDB."
    };
  }
}
function getLiveBridge() {
  if (typeof window !== "undefined" && window.__CAROUSEL_AGENT_BRIDGE__) {
    return window.__CAROUSEL_AGENT_BRIDGE__;
  }
  return null;
}
async function getCapabilities() {
  const { minSlides, maxSlides, maxQaAttempts, imageAspectRatio } = appConfig.carousel;
  return {
    ok: true,
    app: `${appConfig.appName} (Handwritten Carousel Genius)`,
    description: `Transforms LinkedIn posts or ideas into ${minSlides}-${maxSlides} slide hand-drawn whiteboard carousels, runs Vision Spelling QA (up to ${maxQaAttempts} attempts), and exports ${imageAspectRatio} PDFs.`,
    authModel: "BYOK (OpenRouter key stored locally by the visitor in browser IndexedDB on this origin).",
    capabilities: [
      `plan_carousel: Generate a ${minSlides}-${maxSlides} slide storyboard with visualPrompt and textLabels from postText + branding.`,
      `generate_slide_image: Render a single ${imageAspectRatio} hand-drawn whiteboard slide image via OpenRouter /images with Vision Spelling QA.`,
      "In-page UI actions: set_carousel_inputs, update_slide_prompt, generate_all_slides, cancel_generation, export_pdf, navigate_to_section."
    ],
    setupUrl: typeof location !== "undefined" ? location.origin : appConfig.siteUrl
  };
}
async function headlessPlanCarousel({
  postText,
  branding
}) {
  let apiKey;
  let textModel;
  try {
    [apiKey, textModel] = await Promise.all([getStoredApiKey(), getStoredTextModel()]);
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? `Failed to read OpenRouter settings from IndexedDB: ${err.message}` : "Failed to read OpenRouter settings from IndexedDB."
    };
  }
  if (!apiKey.trim()) {
    return {
      ok: false,
      reason: `OpenRouter API key is not configured on this origin. Open ${appConfig.appName} and connect your OpenRouter key first.`
    };
  }
  const trimmedPost = typeof postText === "string" ? postText.trim() : "";
  if (!trimmedPost) {
    return {
      ok: false,
      reason: "Post text is empty. Provide LinkedIn post text to plan a carousel."
    };
  }
  const safeBranding = {
    name: typeof (branding == null ? void 0 : branding.name) === "string" ? branding.name : appConfig.carousel.defaultBranding.name,
    website: typeof (branding == null ? void 0 : branding.website) === "string" ? branding.website : appConfig.carousel.defaultBranding.website
  };
  try {
    const slides = await planCarousel(trimmedPost, [], safeBranding, apiKey, textModel);
    return {
      ok: true,
      branding: safeBranding,
      slideCount: slides.length,
      slides
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "OpenRouter planning failed."
    };
  }
}
async function headlessGenerateSlideImage({
  visualPrompt,
  textLabels = [],
  branding
}) {
  let apiKey;
  let textModel;
  let imageModel;
  try {
    [apiKey, textModel, imageModel] = await Promise.all([
      getStoredApiKey(),
      getStoredTextModel(),
      getStoredImageModel()
    ]);
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? `Failed to read OpenRouter settings from IndexedDB: ${err.message}` : "Failed to read OpenRouter settings from IndexedDB."
    };
  }
  if (!apiKey.trim()) {
    return {
      ok: false,
      reason: `OpenRouter API key is not configured on this origin. Open ${appConfig.appName} and connect your OpenRouter key first.`
    };
  }
  const trimmedPrompt = typeof visualPrompt === "string" ? visualPrompt.trim() : "";
  if (!trimmedPrompt) {
    return {
      ok: false,
      reason: "visualPrompt is required to generate a slide image."
    };
  }
  const safeBranding = {
    name: typeof (branding == null ? void 0 : branding.name) === "string" ? branding.name : appConfig.carousel.defaultBranding.name,
    website: typeof (branding == null ? void 0 : branding.website) === "string" ? branding.website : appConfig.carousel.defaultBranding.website
  };
  const safeLabels = Array.isArray(textLabels) ? textLabels.filter((l) => typeof l === "string" && l.trim().length > 0) : [];
  try {
    const result = await generateSlideImage(
      trimmedPrompt,
      safeBranding,
      safeLabels,
      apiKey,
      textModel,
      imageModel
    );
    return {
      ok: true,
      imageUrl: result.imageUrl,
      qaStatus: result.qaStatus,
      qaFeedback: result.qaFeedback,
      attemptsUsed: result.attemptsUsed
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "OpenRouter image generation failed."
    };
  }
}
export {
  bridgeConfig,
  getCapabilities,
  getLiveBridge,
  getReadinessStatus,
  headlessGenerateSlideImage,
  headlessPlanCarousel
};
