// Shared browser-local store & headless OpenRouter helpers for CarouselGen
// Used by both public/site-actions.js (in-page) and public/bridge/bridge-actions.js (cross-origin iframe).
// Never returns or logs raw API keys.

const DB_NAME = 'CarouselGenStore';
const STORE_NAME = 'secrets';
const DB_VERSION = 1;
const DEFAULT_TEXT_MODEL = 'google/gemini-2.5-flash';
const DEFAULT_IMAGE_MODEL = 'google/gemini-3.1-flash-image-preview';
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

function openSecretsDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readSecretKey(keyName, fallback = '') {
  try {
    const db = await openSecretsDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(keyName);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : fallback);
      req.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

export async function getReadinessStatus() {
  const [apiKey, textModel, imageModel] = await Promise.all([
    readSecretKey('openrouter_api_key', ''),
    readSecretKey('text_model', DEFAULT_TEXT_MODEL),
    readSecretKey('image_model', DEFAULT_IMAGE_MODEL),
  ]);

  return {
    hasApiKey: Boolean(apiKey && apiKey.trim()),
    textModel: textModel || DEFAULT_TEXT_MODEL,
    imageModel: imageModel || DEFAULT_IMAGE_MODEL,
  };
}

export function getLiveBridge() {
  if (typeof window !== 'undefined' && window.__CAROUSEL_AGENT_BRIDGE__) {
    return window.__CAROUSEL_AGENT_BRIDGE__;
  }
  return null;
}

export async function getCapabilities() {
  return {
    ok: true,
    app: 'CarouselGen (Handwritten Carousel Genius)',
    description:
      'Transforms LinkedIn posts or ideas into 7-9 slide hand-drawn whiteboard carousels, runs Vision Spelling QA, and exports 3:4 PDFs.',
    authModel: 'BYOK (OpenRouter key stored locally by the visitor in browser IndexedDB on this origin).',
    capabilities: [
      'plan_carousel: Generate a 7-9 slide storyboard with visualPrompt and textLabels from postText + branding.',
      'generate_slide_image: Render a single 3:4 hand-drawn whiteboard slide image via OpenRouter /images.',
      'In-page UI actions: set_carousel_inputs, update_slide_prompt, generate_all_slides, cancel_generation, export_pdf, navigate_to_section.',
    ],
    setupUrl: typeof location !== 'undefined' ? location.origin : 'https://handwritten-carousel.vercel.app',
  };
}

function extractJSON(text) {
  let clean = String(text || '').trim();
  if (clean.includes('```')) {
    const first = clean.match(/```(?:json)?/);
    if (first && first.index !== undefined) {
      const start = first.index + first[0].length;
      const end = clean.lastIndexOf('```');
      if (end > start) {
        clean = clean.slice(start, end).trim();
      }
    }
  }
  return JSON.parse(clean);
}

export async function headlessPlanCarousel({ postText, branding }) {
  const apiKey = await readSecretKey('openrouter_api_key', '');
  if (!apiKey || !apiKey.trim()) {
    return {
      ok: false,
      reason: 'OpenRouter API key is not configured on this origin. Open CarouselGen and connect your OpenRouter key first.',
    };
  }
  const textModel = await readSecretKey('text_model', DEFAULT_TEXT_MODEL);
  const safeBranding = {
    name: branding?.name || '',
    website: branding?.website || '',
  };

  const systemInstruction = [
    'You are an expert LinkedIn content strategist.',
    'Analyze the provided post text to create a 7 to 9 slide LinkedIn carousel turning complex topics into simple, educational whiteboard diagrams.',
    'Each slide needs: title, content, visualPrompt (specific diagram/layout/labels only, no general whiteboard style or branding), and textLabels (short exact strings to draw).',
    'Return ONLY a valid JSON object matching: { "slides": Array<{ title: string, content: string, visualPrompt: string, textLabels: string[] }> }.',
  ].join(' ');

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': typeof location !== 'undefined' ? location.origin : 'https://handwritten-carousel.vercel.app',
      'X-Title': 'CarouselGen',
    },
    body: JSON.stringify({
      model: textModel,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: `LinkedIn Post: ${postText}. Create 7-9 educational slides based on this.` },
      ],
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    return { ok: false, reason: `OpenRouter planning failed (${response.status}): ${errText.slice(0, 240)}` };
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    return { ok: false, reason: 'Empty response from OpenRouter text model.' };
  }

  const parsed = extractJSON(content);
  const rawSlides = Array.isArray(parsed) ? parsed : parsed?.slides;
  if (!Array.isArray(rawSlides)) {
    return { ok: false, reason: 'Unexpected JSON format returned by planner.' };
  }

  const slides = rawSlides.map((s, idx) => ({
    id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `slide-${idx + 1}`,
    title: String(s?.title || `Slide ${idx + 1}`),
    content: String(s?.content || ''),
    visualPrompt: String(s?.visualPrompt || ''),
    textLabels: Array.isArray(s?.textLabels) ? s.textLabels.filter((l) => typeof l === 'string') : [],
  }));

  return {
    ok: true,
    branding: safeBranding,
    slideCount: slides.length,
    slides,
  };
}

export async function headlessGenerateSlideImage({ visualPrompt, textLabels = [], branding }) {
  const apiKey = await readSecretKey('openrouter_api_key', '');
  if (!apiKey || !apiKey.trim()) {
    return {
      ok: false,
      reason: 'OpenRouter API key is not configured on this origin. Open CarouselGen and connect your OpenRouter key first.',
    };
  }
  const imageModel = await readSecretKey('image_model', DEFAULT_IMAGE_MODEL);
  const safeBranding = {
    name: branding?.name || '',
    website: branding?.website || '',
  };

  const labelsNote = Array.isArray(textLabels) && textLabels.length > 0
    ? ` Include these exact text labels clearly: ${textLabels.join(', ')}.`
    : '';
  const brandNote = safeBranding.name || safeBranding.website
    ? ` Small handwritten attribution in bottom corner: "${[safeBranding.name, safeBranding.website].filter(Boolean).join(' · ')}".`
    : '';

  const prompt = [
    'Clean white dry-erase whiteboard diagram drawn with hand-drawn black, blue, and red markers plus soft highlighter accents, 3:4 portrait layout.',
    visualPrompt,
    labelsNote,
    brandNote,
  ].join(' ');

  const response = await fetch(`${OPENROUTER_BASE_URL}/images`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': typeof location !== 'undefined' ? location.origin : 'https://handwritten-carousel.vercel.app',
      'X-Title': 'CarouselGen',
    },
    body: JSON.stringify({
      model: imageModel,
      prompt,
      aspect_ratio: '3:4',
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    return { ok: false, reason: `OpenRouter image generation failed (${response.status}): ${errText.slice(0, 240)}` };
  }

  const data = await response.json();
  const item = data?.data?.[0];
  let imageUrl = null;
  if (item?.url) {
    imageUrl = item.url;
  } else if (item?.b64_json) {
    const mediaType = typeof item.media_type === 'string' && item.media_type.startsWith('image/')
      ? item.media_type
      : 'image/png';
    imageUrl = `data:${mediaType};base64,${item.b64_json}`;
  }

  if (!imageUrl) {
    return { ok: false, reason: 'No image returned by OpenRouter image model.' };
  }

  return {
    ok: true,
    imageUrl,
  };
}
