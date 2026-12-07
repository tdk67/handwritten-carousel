import React from 'react';
import { appConfig } from '../config';
import { AppState, SlideData, UserBranding } from '../types';
import { openRouterProvider } from './openRouterClient';
import { CarouselProviderPort, SlideGenerationResult } from './providerPort';
import { generatePDF } from '../utils';

interface UseCarouselParams {
  apiKey: string;
  textModel: string;
  imageModel: string;
  onRequireKey: () => void;
  onPlanSuccess?: () => void;
  provider?: CarouselProviderPort;
}

export function useCarousel({
  apiKey,
  textModel,
  imageModel,
  onRequireKey,
  onPlanSuccess,
  provider = openRouterProvider,
}: UseCarouselParams) {
  const [state, setState] = React.useState<AppState>({
    postText: '',
    screenshots: [],
    branding: { ...appConfig.carousel.defaultBranding },
    slides: [],
    isPlanning: false,
  });
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const stateRef = React.useRef(state);
  stateRef.current = state;

  const configRef = React.useRef({ apiKey, textModel, imageModel });
  configRef.current = { apiKey, textModel, imageModel };

  const providerRef = React.useRef(provider);
  providerRef.current = provider;

  const onPlanSuccessRef = React.useRef(onPlanSuccess);
  onPlanSuccessRef.current = onPlanSuccess;

  const activeControllersRef = React.useRef<Set<AbortController>>(new Set());
  const generatingSlideIdsRef = React.useRef<Set<string>>(new Set());
  const planGenerationIdRef = React.useRef(0);

  const isGeneratingAny = state.slides.some((s) => s.isGenerating);
  const generatedCount = state.slides.filter((s) => Boolean(s.imageUrl)).length;

  const cancelGeneration = React.useCallback(() => {
    if (activeControllersRef.current.size === 0) {
      return false;
    }
    for (const controller of activeControllersRef.current) {
      controller.abort(new Error('Generation cancelled by user.'));
    }
    activeControllersRef.current.clear();
    generatingSlideIdsRef.current.clear();
    setState((prev) => ({
      ...prev,
      isPlanning: false,
      slides: prev.slides.map((s) => (s.isGenerating ? { ...s, isGenerating: false } : s)),
    }));
    return true;
  }, []);

  const setPostText = React.useCallback((postText: string) => {
    setState((prev) => ({ ...prev, postText }));
  }, []);

  const setScreenshots = React.useCallback((updater: React.SetStateAction<string[]>) => {
    setState((prev) => ({
      ...prev,
      screenshots: typeof updater === 'function' ? updater(prev.screenshots) : updater,
    }));
  }, []);

  const setBranding = React.useCallback((branding: UserBranding) => {
    setState((prev) => ({ ...prev, branding }));
  }, []);

  const updateSlidePrompt = React.useCallback((id: string, newPrompt: string) => {
    setState((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === id ? { ...s, visualPrompt: newPrompt } : s)),
    }));
  }, []);

  const updateSlideLabels = React.useCallback((id: string, textLabels: string[]) => {
    setState((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === id ? { ...s, textLabels } : s)),
    }));
  }, []);

  const runPlan = React.useCallback(
    async (overrides?: { postText?: string; branding?: UserBranding }): Promise<{
      ok: boolean;
      slides?: SlideData[];
      reason?: string;
    }> => {
      const { apiKey: k, textModel: tm } = configRef.current;
      if (!k.trim()) {
        onRequireKey();
        return { ok: false, reason: 'OpenRouter API key is missing. Connect your key in Settings first.' };
      }

      const cur = stateRef.current;
      const targetPost = (overrides?.postText ?? cur.postText).trim();
      if (!targetPost) {
        return { ok: false, reason: 'Post text is empty. Enter LinkedIn post content first.' };
      }
      const targetBranding = overrides?.branding ?? cur.branding;

      cancelGeneration();
      const controller = new AbortController();
      activeControllersRef.current.add(controller);
      const runId = ++planGenerationIdRef.current;

      setErrorMessage(null);
      setState((prev) => ({
        ...prev,
        isPlanning: true,
        postText: targetPost,
        branding: targetBranding,
      }));

      try {
        const plan = await providerRef.current.planCarousel(
          targetPost,
          cur.screenshots,
          targetBranding,
          k,
          tm,
          controller.signal
        );
        if (planGenerationIdRef.current !== runId) {
          return { ok: false, reason: 'Plan superseded by a newer request.' };
        }
        const initialSlides: SlideData[] = plan.map((p) => ({ ...p, isGenerating: false }));
        setState((prev) => ({ ...prev, slides: initialSlides, isPlanning: false }));
        onPlanSuccessRef.current?.();
        return { ok: true, slides: initialSlides };
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : 'Failed to plan carousel.';
        if (planGenerationIdRef.current === runId) {
          setState((prev) => ({ ...prev, isPlanning: false }));
          if (!controller.signal.aborted) {
            setErrorMessage(reason);
          }
        }
        return { ok: false, reason };
      } finally {
        activeControllersRef.current.delete(controller);
      }
    },
    [cancelGeneration, onRequireKey]
  );

  const runGenerateSlide = React.useCallback(
    async (id: string, signal?: AbortSignal): Promise<{ ok: boolean; result?: SlideGenerationResult; reason?: string }> => {
      const { apiKey: k, textModel: tm, imageModel: im } = configRef.current;
      if (!k.trim()) {
        onRequireKey();
        return { ok: false, reason: 'OpenRouter API key is missing. Connect your key in Settings first.' };
      }

      const cur = stateRef.current;
      const slide = cur.slides.find((s) => s.id === id);
      if (!slide) {
        return { ok: false, reason: 'Slide not found.' };
      }
      if (slide.isGenerating || generatingSlideIdsRef.current.has(id)) {
        return { ok: false, reason: 'Slide is already being generated.' };
      }

      const runId = planGenerationIdRef.current;
      const localController = signal ? null : new AbortController();
      if (localController) {
        activeControllersRef.current.add(localController);
      }
      const activeSignal = signal ?? localController!.signal;

      generatingSlideIdsRef.current.add(id);
      setErrorMessage(null);
      setState((prev) => ({
        ...prev,
        slides: prev.slides.map((s) => (s.id === id ? { ...s, isGenerating: true, error: undefined } : s)),
      }));

      try {
        const result = await providerRef.current.generateSlideImage(
          slide.visualPrompt,
          cur.branding,
          slide.textLabels || [],
          k,
          tm,
          im,
          activeSignal
        );

        if (planGenerationIdRef.current !== runId) {
          return { ok: false, reason: 'Generation discarded after workspace reset.' };
        }

        setState((prev) => ({
          ...prev,
          slides: prev.slides.map((s) =>
            s.id === id
              ? {
                  ...s,
                  imageUrl: result.imageUrl,
                  qaStatus: result.qaStatus,
                  qaFeedback: result.qaFeedback,
                  qaAttempts: result.attemptsUsed,
                  isGenerating: false,
                }
              : s
          ),
        }));
        return { ok: true, result };
      } catch (err: unknown) {
        const reason = err instanceof Error ? err.message : 'Slide generation failed.';
        if (planGenerationIdRef.current === runId) {
          setState((prev) => ({
            ...prev,
            slides: prev.slides.map((s) =>
              s.id === id ? { ...s, isGenerating: false, error: activeSignal.aborted ? undefined : reason } : s
            ),
          }));
        }
        return { ok: false, reason };
      } finally {
        generatingSlideIdsRef.current.delete(id);
        if (localController) {
          activeControllersRef.current.delete(localController);
        }
      }
    },
    [onRequireKey]
  );

  const runGenerateAll = React.useCallback(async (): Promise<{
    ok: boolean;
    generatedCount: number;
    totalSlides: number;
    reason?: string;
  }> => {
    const { apiKey: k } = configRef.current;
    if (!k.trim()) {
      onRequireKey();
      return { ok: false, generatedCount: 0, totalSlides: stateRef.current.slides.length, reason: 'OpenRouter API key is missing.' };
    }

    const pending = stateRef.current.slides.filter(
      (s) => !s.imageUrl && !s.isGenerating && !generatingSlideIdsRef.current.has(s.id)
    );
    if (pending.length === 0) {
      return { ok: true, generatedCount: 0, totalSlides: stateRef.current.slides.length };
    }

    const controller = new AbortController();
    activeControllersRef.current.add(controller);

    let count = 0;
    try {
      for (const slide of pending) {
        if (controller.signal.aborted) break;
        const res = await runGenerateSlide(slide.id, controller.signal);
        if (res.ok) count += 1;
      }
    } finally {
      activeControllersRef.current.delete(controller);
    }

    return { ok: true, generatedCount: count, totalSlides: stateRef.current.slides.length };
  }, [onRequireKey, runGenerateSlide]);

  const startOver = React.useCallback(() => {
    cancelGeneration();
    generatingSlideIdsRef.current.clear();
    planGenerationIdRef.current += 1;
    setErrorMessage(null);
    setState((prev) => ({ ...prev, slides: [] }));
  }, [cancelGeneration]);

  const exportPdf = React.useCallback(async (): Promise<{
    ok: boolean;
    exportedCount?: number;
    filename?: string;
    reason?: string;
  }> => {
    const images = stateRef.current.slides.map((s) => s.imageUrl).filter((u): u is string => Boolean(u));
    if (images.length === 0) {
      const reason = 'No generated slide drawings to export. Generate at least one slide first.';
      setErrorMessage(reason);
      return { ok: false, reason };
    }
    const filename = appConfig.carousel.pdf.defaultFilename;
    try {
      await generatePDF(images, filename);
      return { ok: true, exportedCount: images.length, filename };
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : 'Failed to compile PDF.';
      setErrorMessage(reason);
      return { ok: false, reason };
    }
  }, []);

  return {
    state,
    stateRef,
    errorMessage,
    setErrorMessage,
    isGeneratingAny,
    generatedCount,
    setPostText,
    setScreenshots,
    setBranding,
    updateSlidePrompt,
    updateSlideLabels,
    runPlan,
    runGenerateSlide,
    runGenerateAll,
    cancelGeneration,
    startOver,
    exportPdf,
  };
}
