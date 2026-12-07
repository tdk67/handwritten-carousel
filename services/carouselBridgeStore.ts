import { appConfig } from '../config';
import {
  getStoredApiKey,
  getStoredImageModel,
  getStoredTextModel,
} from '../keyStore';
import { CarouselAgentBridge, UserBranding } from '../types';
import { generateSlideImage, planCarousel } from './openRouterClient';

const clampActionTimeout = (ms: number): number =>
  Math.max(100, Math.min(appConfig.agent.maxActionTimeoutMs, ms));

export const bridgeConfig = Object.freeze({
  minSlides: appConfig.carousel.minSlides,
  maxSlides: appConfig.carousel.maxSlides,
  maxQaAttempts: appConfig.carousel.maxQaAttempts,
  imageAspectRatio: appConfig.carousel.imageAspectRatio,
  pdfDefaultFilename: appConfig.carousel.pdf.defaultFilename,
  planActionTimeoutMs: clampActionTimeout(
    appConfig.openRouter.requestTimeoutMs * (appConfig.openRouter.maxRetries + 1)
  ),
  generateSlideActionTimeoutMs: clampActionTimeout(
    appConfig.carousel.maxQaAttempts *
      (appConfig.openRouter.imageTimeoutMs +
        appConfig.openRouter.requestTimeoutMs * (appConfig.openRouter.maxRetries + 1))
  ),
});

export interface ReadinessStatus {
  hasApiKey: boolean;
  textModel: string;
  imageModel: string;
  storageError?: string;
}

export async function getReadinessStatus(): Promise<ReadinessStatus> {
  try {
    const [apiKey, textModel, imageModel] = await Promise.all([
      getStoredApiKey(),
      getStoredTextModel(),
      getStoredImageModel(),
    ]);

    return {
      hasApiKey: Boolean(apiKey && apiKey.trim()),
      textModel,
      imageModel,
    };
  } catch (err: unknown) {
    return {
      hasApiKey: false,
      textModel: appConfig.openRouter.defaultTextModel,
      imageModel: appConfig.openRouter.defaultImageModel,
      storageError:
        err instanceof Error
          ? `Failed to read saved settings from IndexedDB: ${err.message}`
          : 'Failed to read saved settings from IndexedDB.',
    };
  }
}

export function getLiveBridge(): CarouselAgentBridge | null {
  if (typeof window !== 'undefined' && window.__CAROUSEL_AGENT_BRIDGE__) {
    return window.__CAROUSEL_AGENT_BRIDGE__;
  }
  return null;
}

export async function getCapabilities() {
  const { minSlides, maxSlides, maxQaAttempts, imageAspectRatio } = appConfig.carousel;
  return {
    ok: true,
    app: `${appConfig.appName} (Handwritten Carousel Genius)`,
    description:
      `Transforms LinkedIn posts or ideas into ${minSlides}-${maxSlides} slide hand-drawn whiteboard carousels, runs Vision Spelling QA (up to ${maxQaAttempts} attempts), and exports ${imageAspectRatio} PDFs.`,
    authModel: 'BYOK (OpenRouter key stored locally by the visitor in browser IndexedDB on this origin).',
    capabilities: [
      `plan_carousel: Generate a ${minSlides}-${maxSlides} slide storyboard with visualPrompt and textLabels from postText + branding.`,
      `generate_slide_image: Render a single ${imageAspectRatio} hand-drawn whiteboard slide image via OpenRouter /images with Vision Spelling QA.`,
      'In-page UI actions: set_carousel_inputs, update_slide_prompt, generate_all_slides, cancel_generation, export_pdf, navigate_to_section.',
    ],
    setupUrl: typeof location !== 'undefined' ? location.origin : appConfig.siteUrl,
  };
}

export async function headlessPlanCarousel({
  postText,
  branding,
}: {
  postText: string;
  branding?: Partial<UserBranding>;
}) {
  let apiKey: string;
  let textModel: string;
  try {
    [apiKey, textModel] = await Promise.all([getStoredApiKey(), getStoredTextModel()]);
  } catch (err: unknown) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? `Failed to read OpenRouter settings from IndexedDB: ${err.message}`
          : 'Failed to read OpenRouter settings from IndexedDB.',
    };
  }

  if (!apiKey.trim()) {
    return {
      ok: false,
      reason: `OpenRouter API key is not configured on this origin. Open ${appConfig.appName} and connect your OpenRouter key first.`,
    };
  }

  const trimmedPost = typeof postText === 'string' ? postText.trim() : '';
  if (!trimmedPost) {
    return {
      ok: false,
      reason: 'Post text is empty. Provide LinkedIn post text to plan a carousel.',
    };
  }

  const safeBranding: UserBranding = {
    name: typeof branding?.name === 'string' ? branding.name : appConfig.carousel.defaultBranding.name,
    website:
      typeof branding?.website === 'string' ? branding.website : appConfig.carousel.defaultBranding.website,
  };

  try {
    const slides = await planCarousel(trimmedPost, [], safeBranding, apiKey, textModel);
    return {
      ok: true,
      branding: safeBranding,
      slideCount: slides.length,
      slides,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'OpenRouter planning failed.',
    };
  }
}

export async function headlessGenerateSlideImage({
  visualPrompt,
  textLabels = [],
  branding,
}: {
  visualPrompt: string;
  textLabels?: string[];
  branding?: Partial<UserBranding>;
}) {
  let apiKey: string;
  let textModel: string;
  let imageModel: string;
  try {
    [apiKey, textModel, imageModel] = await Promise.all([
      getStoredApiKey(),
      getStoredTextModel(),
      getStoredImageModel(),
    ]);
  } catch (err: unknown) {
    return {
      ok: false,
      reason:
        err instanceof Error
          ? `Failed to read OpenRouter settings from IndexedDB: ${err.message}`
          : 'Failed to read OpenRouter settings from IndexedDB.',
    };
  }

  if (!apiKey.trim()) {
    return {
      ok: false,
      reason: `OpenRouter API key is not configured on this origin. Open ${appConfig.appName} and connect your OpenRouter key first.`,
    };
  }

  const trimmedPrompt = typeof visualPrompt === 'string' ? visualPrompt.trim() : '';
  if (!trimmedPrompt) {
    return {
      ok: false,
      reason: 'visualPrompt is required to generate a slide image.',
    };
  }

  const safeBranding: UserBranding = {
    name: typeof branding?.name === 'string' ? branding.name : appConfig.carousel.defaultBranding.name,
    website:
      typeof branding?.website === 'string' ? branding.website : appConfig.carousel.defaultBranding.website,
  };
  const safeLabels = Array.isArray(textLabels)
    ? textLabels.filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
    : [];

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
      attemptsUsed: result.attemptsUsed,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'OpenRouter image generation failed.',
    };
  }
}
