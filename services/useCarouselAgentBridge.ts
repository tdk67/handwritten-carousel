import React from 'react';
import { AppState, SlideData, UserBranding } from '../types';
import { SlideGenerationResult } from './openRouterClient';

interface UseCarouselAgentBridgeArgs {
  stateRef: React.MutableRefObject<AppState>;
  apiKey: string;
  textModel: string;
  imageModel: string;
  setPostText: (text: string) => void;
  setBranding: (branding: UserBranding) => void;
  updateSlidePrompt: (id: string, prompt: string) => void;
  updateSlideLabels: (id: string, labels: string[]) => void;
  runPlan: (overrides?: { postText?: string; branding?: UserBranding }) => Promise<{
    ok: boolean;
    slides?: SlideData[];
    reason?: string;
  }>;
  runGenerateSlide: (id: string) => Promise<{
    ok: boolean;
    result?: SlideGenerationResult;
    reason?: string;
  }>;
  runGenerateAll: () => Promise<{ ok: boolean; generatedCount: number; totalSlides: number; reason?: string }>;
  cancelGeneration: () => boolean;
  exportPdf: () => Promise<{ ok: boolean; exportedCount?: number; filename?: string; reason?: string }>;
  openSettings: () => void;
}

function resolveSlide(slides: SlideData[], slideId?: string, slideNumber?: number) {
  if (slideId) {
    const idx = slides.findIndex((s) => s.id === slideId);
    return idx >= 0 ? { slide: slides[idx], index: idx } : null;
  }
  if (typeof slideNumber === 'number' && slideNumber >= 1 && slideNumber <= slides.length) {
    return { slide: slides[slideNumber - 1], index: slideNumber - 1 };
  }
  return null;
}

export function useCarouselAgentBridge(args: UseCarouselAgentBridgeArgs): void {
  const argsRef = React.useRef(args);
  argsRef.current = args;

  React.useEffect(() => {
    window.__CAROUSEL_AGENT_BRIDGE__ = {
      getState: () => {
        const { stateRef, apiKey, textModel, imageModel } = argsRef.current;
        const cur = stateRef.current;
        return {
          hasApiKey: Boolean(apiKey && apiKey.trim()),
          textModel,
          imageModel,
          postText: cur.postText,
          branding: cur.branding,
          screenshotCount: cur.screenshots.length,
          isPlanning: cur.isPlanning,
          isGeneratingAny: cur.slides.some((s) => s.isGenerating),
          slides: cur.slides.map((s, i) => ({
            id: s.id,
            slideNumber: i + 1,
            title: s.title,
            content: s.content,
            visualPrompt: s.visualPrompt,
            textLabels: s.textLabels || [],
            hasImage: Boolean(s.imageUrl),
            isGenerating: s.isGenerating,
            qaStatus: s.qaStatus,
            qaFeedback: s.qaFeedback,
            error: s.error,
          })),
        };
      },

      setInputs: ({ postText, brandingName, brandingWebsite }) => {
        const { stateRef, setPostText, setBranding } = argsRef.current;
        const cur = stateRef.current;
        const nextPostText = typeof postText === 'string' ? postText : cur.postText;
        const nextBranding: UserBranding = {
          name: typeof brandingName === 'string' ? brandingName : cur.branding.name,
          website: typeof brandingWebsite === 'string' ? brandingWebsite : cur.branding.website,
        };
        if (typeof postText === 'string') setPostText(nextPostText);
        if (typeof brandingName === 'string' || typeof brandingWebsite === 'string') {
          setBranding(nextBranding);
        }
        return { ok: true, postText: nextPostText, branding: nextBranding };
      },

      planCarousel: async (planArgs) => {
        const { stateRef, runPlan } = argsRef.current;
        const cur = stateRef.current;
        const overrides = {
          postText: planArgs?.postText ?? cur.postText,
          branding: {
            name: planArgs?.brandingName ?? cur.branding.name,
            website: planArgs?.brandingWebsite ?? cur.branding.website,
          },
        };
        const res = await runPlan(overrides);
        if (!res.ok || !res.slides) {
          return { ok: false, reason: res.reason };
        }
        return {
          ok: true,
          slideCount: res.slides.length,
          slides: res.slides.map((s, i) => ({ id: s.id, slideNumber: i + 1, title: s.title })),
        };
      },

      updateSlidePrompt: ({ slideId, slideNumber, visualPrompt, textLabels }) => {
        const { stateRef, updateSlidePrompt, updateSlideLabels } = argsRef.current;
        const cur = stateRef.current;
        const match = resolveSlide(cur.slides, slideId, slideNumber);
        if (!match) {
          return { ok: false, reason: 'Slide not found. Check slideId or slideNumber via get_app_state.' };
        }
        updateSlidePrompt(match.slide.id, visualPrompt);
        if (Array.isArray(textLabels)) {
          updateSlideLabels(match.slide.id, textLabels);
        }
        return { ok: true, slideId: match.slide.id, slideNumber: match.index + 1 };
      },

      generateSlide: async ({ slideId, slideNumber }) => {
        const { stateRef, runGenerateSlide } = argsRef.current;
        const cur = stateRef.current;
        const match = resolveSlide(cur.slides, slideId, slideNumber);
        if (!match) {
          return { ok: false, reason: 'Slide not found. Check slideId or slideNumber via get_app_state.' };
        }
        const res = await runGenerateSlide(match.slide.id);
        if (!res.ok) {
          return { ok: false, slideId: match.slide.id, slideNumber: match.index + 1, hasImage: false, reason: res.reason };
        }
        return {
          ok: true,
          slideId: match.slide.id,
          slideNumber: match.index + 1,
          hasImage: true,
          qaStatus: res.result?.qaStatus,
          qaFeedback: res.result?.qaFeedback,
        };
      },

      generateAllSlides: async () => {
        const { stateRef, apiKey, runGenerateAll } = argsRef.current;
        const cur = stateRef.current;
        if (!apiKey.trim()) {
          return { ok: false, reason: 'OpenRouter API key is missing. Connect your key in Settings first.' };
        }
        if (cur.slides.length === 0) {
          return { ok: false, reason: 'No slides planned yet. Call plan_carousel first.' };
        }
        const pendingCount = cur.slides.filter((s) => !s.imageUrl && !s.isGenerating).length;
        if (pendingCount === 0) {
          return { ok: true, started: false, pendingCount: 0, totalSlides: cur.slides.length };
        }
        // Launch in background so the agent action never hits the 180s runtime timeout;
        // the agent can poll get_app_state to track per-slide completion and QA status.
        void runGenerateAll();
        return { ok: true, started: true, pendingCount, totalSlides: cur.slides.length };
      },

      cancelGeneration: () => {
        const cancelled = argsRef.current.cancelGeneration();
        return { ok: true, cancelled };
      },

      exportPdf: async () => {
        return argsRef.current.exportPdf();
      },

      openSettings: () => {
        argsRef.current.openSettings();
      },
    };

    return () => {
      delete window.__CAROUSEL_AGENT_BRIDGE__;
    };
  }, []);
}
