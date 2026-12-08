import { appConfig } from '../config';
import { QaStatus, SlidePlan, UserBranding } from '../types';
import { CarouselProviderPort, SlideGenerationResult, SlideImageOptions, ValidationResult } from './providerPort';

export type { SlideGenerationResult, SlideImageOptions, ValidationResult } from './providerPort';

export function extractJSON(text: string): unknown {
  let cleanText = text.trim();

  if (cleanText.includes('```')) {
    const firstMatch = cleanText.match(/```(?:json)?/);
    if (firstMatch && firstMatch.index !== undefined) {
      const startIndex = firstMatch.index + firstMatch[0].length;
      const endIndex = cleanText.lastIndexOf('```');
      if (endIndex > startIndex) {
        cleanText = cleanText.substring(startIndex, endIndex).trim();
      }
    }
  }

  return JSON.parse(cleanText);
}

export function validateCarouselPlan(raw: unknown): SlidePlan[] {
  const candidate = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { slides?: unknown }).slides)
      ? (raw as { slides: unknown[] }).slides
      : null;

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
    if (!item || typeof item !== 'object') {
      throw new Error(`Slide ${idx + 1} is not a valid object.`);
    }
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const content = typeof obj.content === 'string' ? obj.content.trim() : '';
    const visualPrompt = typeof obj.visualPrompt === 'string' ? obj.visualPrompt.trim() : '';
    const textLabels = Array.isArray(obj.textLabels)
      ? obj.textLabels.filter((l): l is string => typeof l === 'string' && l.trim().length > 0).map((l) => l.trim())
      : [];

    if (!title || !visualPrompt) {
      throw new Error(`Slide ${idx + 1} is missing required "title" or "visualPrompt".`);
    }

    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `slide-${Date.now()}-${idx}`;

    return {
      id,
      title,
      content: content || title,
      visualPrompt,
      textLabels,
    };
  });
}

function combineSignals(timeoutMs: number, externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Request timed out.')), timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason ?? new Error('Request cancelled.'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('Request cancelled.'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error('Request cancelled.'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  externalSignal?: AbortSignal,
  options?: {
    timeoutMs?: number;
    retryOnTimeout?: boolean;
    retryOnServerError?: boolean;
    retryOnNetworkError?: boolean;
  }
): Promise<Response> {
  const { requestTimeoutMs, maxRetries, retryBaseDelayMs } = appConfig.openRouter;
  const timeoutMs = options?.timeoutMs ?? requestTimeoutMs;
  const retryOnTimeout = options?.retryOnTimeout ?? true;
  const retryOnServerError = options?.retryOnServerError ?? true;
  const retryOnNetworkError = options?.retryOnNetworkError ?? true;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const { signal, cleanup } = combineSignals(timeoutMs, externalSignal);
    try {
      const response = await fetch(url, { ...init, signal });
      cleanup();

      const retryable =
        response.status === 429 || (retryOnServerError && response.status >= 500);
      if (!retryable || attempt === maxRetries) {
        return response;
      }
      await response.body?.cancel?.().catch(() => undefined);
      await sleep(retryBaseDelayMs * Math.pow(2, attempt), externalSignal);
    } catch (err) {
      cleanup();
      lastError = err;
      const isTimeoutOrAbort = signal.aborted;
      if (
        externalSignal?.aborted ||
        (!retryOnTimeout && isTimeoutOrAbort) ||
        (!retryOnNetworkError && !isTimeoutOrAbort) ||
        attempt === maxRetries
      ) {
        throw err;
      }
      await sleep(retryBaseDelayMs * Math.pow(2, attempt), externalSignal);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network request failed.');
}

function openRouterHeaders(apiKey: string): Record<string, string> {
  const referer =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : appConfig.siteUrl;
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'HTTP-Referer': referer,
    'X-Title': appConfig.appName,
  };
}

export async function planCarousel(
  postText: string,
  screenshots: string[],
  branding: UserBranding,
  apiKey: string,
  textModel: string,
  signal?: AbortSignal
): Promise<SlidePlan[]> {
  if (!apiKey.trim()) {
    throw new Error('OpenRouter API key is missing. Set it in Settings first.');
  }
  if (!textModel.trim()) {
    throw new Error('Text model is not configured in Settings.');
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

  const contentParts: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: `LinkedIn Post${branding.name ? ` (Author: ${branding.name})` : ''}: ${postText}\nCreate ${minSlides}-${maxSlides} educational slides based on this.`,
    },
  ];
  for (const s of screenshots) {
    contentParts.push({
      type: 'image_url',
      image_url: { url: s },
    });
  }

  const response = await fetchWithTimeoutAndRetry(
    `${appConfig.openRouter.baseUrl}/chat/completions`,
    {
      method: 'POST',
      headers: openRouterHeaders(apiKey),
      body: JSON.stringify({
        model: textModel,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: contentParts },
        ],
        response_format: { type: 'json_object' },
      }),
    },
    signal
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenRouter planning failed (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response content from OpenRouter text model.');
  }

  const parsed = extractJSON(content);
  return validateCarouselPlan(parsed);
}

function buildWhiteboardPrompt(
  visualPrompt: string,
  branding: UserBranding,
  feedback: string,
  transparentFriendly = false
): string {
  const brandLine =
    branding.name || branding.website
      ? `- In the bottom right corner of the whiteboard surface, neatly handwrite: "${[branding.name, branding.website].filter(Boolean).join(' · ')}".`
      : '- Leave the bottom right corner clean.';

  if (transparentFriendly) {
    return `A direct, flat, perfectly front-on straight camera view of a hand-drawn whiteboard infographic diagram on a pure, uniform, completely flat solid #FFFFFF pure-white background.
The background must be 100% pure solid #FFFFFF white everywhere with zero drop shadows, zero vignette, zero paper grain, zero gray tint, zero borders or frames, zero office background, and generous pure-white margin around the entire diagram.

On this pure #FFFFFF white surface is a neat, hand-drawn diagram and clear, readable handwritten text detailing the following content:
${visualPrompt}

${feedback ? `Correction instructions from previous attempt: ${feedback}\n` : ''}Style guidelines:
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

${feedback ? `Correction instructions from previous attempt: ${feedback}\n` : ''}Style guidelines:
- Everything is hand-drawn neatly using professional black, blue, and red dry-erase markers.
- Colorful light yellow or pink highlighter highlights are used for key terms/boxes.
- Simple, clean line-art icons and arrows showing flows.
${brandLine}
- Highly polished, educational whiteboard aesthetic.`;
}

function extractImageDataUrl(item: Record<string, unknown>): string {
  if (typeof item.url === 'string' && item.url.trim()) {
    return item.url;
  }
  if (typeof item.b64_json === 'string' && item.b64_json.trim()) {
    const mediaType =
      typeof item.media_type === 'string' && item.media_type.startsWith('image/')
        ? item.media_type
        : 'image/png';
    return `data:${mediaType};base64,${item.b64_json}`;
  }
  return '';
}

async function runSpellingQaCheck(
  imageUrl: string,
  textLabels: string[],
  apiKey: string,
  textModel: string,
  signal?: AbortSignal
): Promise<{ ok: true; hasErrors: boolean; feedback: string } | { ok: false; error: string }> {
  try {
    const qaResponse = await fetchWithTimeoutAndRetry(
      `${appConfig.openRouter.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: openRouterHeaders(apiKey),
        body: JSON.stringify({
          model: textModel,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: imageUrl } },
                {
                  type: 'text',
                  text: `You are a Quality Assurance assistant checking a hand-drawn whiteboard image for spelling mistakes, typos, scrambled text, or gibberish words.
The image is supposed to contain these exact text labels:
${textLabels.map((l) => `- "${l}"`).join('\n')}

Determine if there are any spelling mistakes, typos, scrambled letters, or illegible words on the board.
If even one letter of the target labels is wrong or illegible, mark "hasErrors" as true.

Return ONLY a raw JSON object:
{
  "hasErrors": boolean,
  "feedback": "Detailed description of errors found, or empty string if none"
}`,
                },
              ],
            },
          ],
          response_format: { type: 'json_object' },
        }),
      },
      signal
    );

    if (!qaResponse.ok) {
      return { ok: false, error: `QA check HTTP ${qaResponse.status}` };
    }

    const qaData = await qaResponse.json();
    const qaContent = qaData?.choices?.[0]?.message?.content;
    if (!qaContent) {
      return { ok: false, error: 'QA check returned empty content.' };
    }

    const parsed = extractJSON(qaContent) as { hasErrors?: unknown; feedback?: unknown };
    return {
      ok: true,
      hasErrors: Boolean(parsed?.hasErrors),
      feedback: typeof parsed?.feedback === 'string' ? parsed.feedback : '',
    };
  } catch (err: unknown) {
    if (signal?.aborted) throw err;
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'QA check failed unexpectedly.',
    };
  }
}

export async function generateSlideImage(
  visualPrompt: string,
  branding: UserBranding,
  textLabels: string[],
  apiKey: string,
  textModel: string,
  imageModel: string,
  signal?: AbortSignal,
  options?: SlideImageOptions
): Promise<SlideGenerationResult> {
  if (!apiKey.trim()) {
    throw new Error('OpenRouter API key is missing. Set it in Settings first.');
  }
  if (!imageModel.trim()) {
    throw new Error('Image model is not configured in Settings.');
  }

  const maxAttempts = appConfig.carousel.maxQaAttempts;
  const aspectRatio = options?.aspectRatio?.trim() || appConfig.carousel.imageAspectRatio;
  const transparentFriendly = Boolean(options?.transparentFriendly);
  let lastImageUrl = '';
  let lastFeedback = '';
  let qaStatus: QaStatus = 'skipped';
  let qaFeedback: string | undefined;
  let attemptsUsed = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attemptsUsed = attempt;
    const fullPrompt = buildWhiteboardPrompt(visualPrompt, branding, lastFeedback, transparentFriendly);

    const imgResponse = await fetchWithTimeoutAndRetry(
      `${appConfig.openRouter.baseUrl}/images`,
      {
        method: 'POST',
        headers: openRouterHeaders(apiKey),
        body: JSON.stringify({
          model: imageModel,
          prompt: fullPrompt,
          aspect_ratio: aspectRatio,
        }),
      },
      signal,
      {
        timeoutMs: appConfig.openRouter.imageTimeoutMs,
        retryOnTimeout: false,
        retryOnServerError: false,
        retryOnNetworkError: false,
      }
    );

    if (!imgResponse.ok) {
      const errText = await imgResponse.text();
      throw new Error(`OpenRouter image generation failed (${imgResponse.status}): ${errText.slice(0, 240)}`);
    }

    const imgData = await imgResponse.json();
    if (imgData?.error) {
      throw new Error(imgData.error.message || 'OpenRouter Image API error.');
    }

    const item = imgData?.data?.[0];
    if (!item || typeof item !== 'object') {
      throw new Error('No image was returned in the OpenRouter response.');
    }

    const imageUrl = extractImageDataUrl(item as Record<string, unknown>);
    if (!imageUrl) {
      throw new Error('No image URL or base64 data found in the OpenRouter response.');
    }

    lastImageUrl = imageUrl;

    if (!textLabels || textLabels.length === 0) {
      qaStatus = 'skipped';
      qaFeedback = 'No text labels provided for spelling QA.';
      break;
    }

    const qa = await runSpellingQaCheck(imageUrl, textLabels, apiKey, textModel, signal);
    if (qa.ok === false) {
      qaStatus = 'skipped';
      qaFeedback = qa.error;
      break;
    }

    if (!qa.hasErrors) {
      qaStatus = 'passed';
      qaFeedback = undefined;
      break;
    }

    qaStatus = 'failed';
    qaFeedback = qa.feedback || 'Detected spelling or legibility issues.';
    lastFeedback = `In your previous attempt, the whiteboard had spelling/text errors: ${qaFeedback}. Please spell these words EXACTLY and clearly: ${textLabels.join(', ')}.`;
  }

  return {
    imageUrl: lastImageUrl,
    qaStatus,
    qaFeedback,
    attemptsUsed,
  };
}

export async function validateOpenRouterConfig(
  apiKey: string,
  textModel: string,
  imageModel: string,
  signal?: AbortSignal
): Promise<ValidationResult> {
  if (!apiKey.trim()) {
    return {
      keyValid: false,
      textModelValid: false,
      imageModelValid: false,
      imageRegistryChecked: false,
      error: 'Please enter an API key.',
    };
  }

  try {
    const keyRes = await fetchWithTimeoutAndRetry(
      `${appConfig.openRouter.baseUrl}/key`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
      },
      signal
    );

    if (!keyRes.ok) {
      return {
        keyValid: false,
        textModelValid: false,
        imageModelValid: false,
        imageRegistryChecked: false,
        error: `API key rejected by OpenRouter (HTTP ${keyRes.status}).`,
      };
    }

    const modelsRes = await fetchWithTimeoutAndRetry(
      `${appConfig.openRouter.baseUrl}/models`,
      { method: 'GET' },
      signal
    );

    if (!modelsRes.ok) {
      return {
        keyValid: true,
        textModelValid: false,
        imageModelValid: false,
        imageRegistryChecked: false,
        error: `Key is valid, but failed to fetch chat models (HTTP ${modelsRes.status}).`,
      };
    }

    const modelsData = await modelsRes.json();
    const chatModels: Array<{ id?: string }> = modelsData?.data || [];
    const textModelValid = chatModels.some((m) => m.id === textModel);

    // Check dedicated image model registry when available
    let imageModelValid = false;
    let imageRegistryChecked = false;
    try {
      const imgModelsRes = await fetchWithTimeoutAndRetry(
        `${appConfig.openRouter.baseUrl}/images/models`,
        { method: 'GET' },
        signal
      );
      if (imgModelsRes.ok) {
        imageRegistryChecked = true;
        const imgData = await imgModelsRes.json();
        const imgList: Array<{ id?: string }> = imgData?.data || [];
        imageModelValid = imgList.some((m) => m.id === imageModel);
      }
    } catch {
      imageRegistryChecked = false;
    }

    if (!imageRegistryChecked) {
      imageModelValid = chatModels.some((m) => m.id === imageModel);
    }

    return {
      keyValid: true,
      textModelValid,
      imageModelValid,
      imageRegistryChecked,
    };
  } catch (err: unknown) {
    return {
      keyValid: false,
      textModelValid: false,
      imageModelValid: false,
      imageRegistryChecked: false,
      error: `Network error contacting OpenRouter: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export const openRouterProvider: CarouselProviderPort = {
  planCarousel,
  generateSlideImage,
  validateConfig: validateOpenRouterConfig,
};
