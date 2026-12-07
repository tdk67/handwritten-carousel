import React from 'react';
import { InputForm } from './components/InputForm';
import { SlideItem } from './components/SlideItem';
import { AgentAssistant } from './components/AgentAssistant';
import { SettingsModal } from './components/SettingsModal';
import { HeroAndExplainer, HowItWorksAndFeatures, SiteFooter } from './components/LandingSections';
import { appConfig } from './config';
import { validateOpenRouterConfig, ValidationResult } from './services/openRouterClient';
import { resetAgentEngine } from './services/agentService';
import { useCarousel } from './services/useCarousel';
import { useCarouselAgentBridge } from './services/useCarouselAgentBridge';
import {
  clearApiKey,
  getStoredApiKey,
  storeApiKey,
  getStoredTextModel,
  storeTextModel,
  getStoredImageModel,
  storeImageModel,
} from './keyStore';

const App: React.FC = () => {
  const [apiKey, setApiKey] = React.useState<string>('');
  const [textModel, setTextModel] = React.useState<string>(appConfig.openRouter.defaultTextModel);
  const [imageModel, setImageModel] = React.useState<string>(appConfig.openRouter.defaultImageModel);
  const [showSettings, setShowSettings] = React.useState<boolean>(false);
  const [settingsKeyInput, setSettingsKeyInput] = React.useState<string>('');
  const [isValidating, setIsValidating] = React.useState<boolean>(false);
  const [validationResult, setValidationResult] = React.useState<(ValidationResult & { checked: boolean }) | null>(null);

  React.useEffect(() => {
    const loadStoredConfig = async () => {
      try {
        const [storedKey, storedText, storedImage] = await Promise.all([
          getStoredApiKey(),
          getStoredTextModel(),
          getStoredImageModel(),
        ]);
        setApiKey(storedKey);
        setSettingsKeyInput(storedKey);
        setTextModel(storedText);
        setImageModel(storedImage);
      } catch {
        // Storage unavailable; keep in-memory defaults
      }
    };
    void loadStoredConfig();
  }, []);

  const carousel = useCarousel({
    apiKey,
    textModel,
    imageModel,
    onRequireKey: () => setShowSettings(true),
  });

  useCarouselAgentBridge({
    stateRef: carousel.stateRef,
    apiKey,
    textModel,
    imageModel,
    setPostText: carousel.setPostText,
    setBranding: carousel.setBranding,
    updateSlidePrompt: carousel.updateSlidePrompt,
    updateSlideLabels: carousel.updateSlideLabels,
    runPlan: carousel.runPlan,
    runGenerateSlide: carousel.runGenerateSlide,
    runGenerateAll: carousel.runGenerateAll,
    cancelGeneration: carousel.cancelGeneration,
    exportPdf: carousel.exportPdf,
    openSettings: () => setShowSettings(true),
  });

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await Promise.all([
        storeApiKey(settingsKeyInput),
        storeTextModel(textModel),
        storeImageModel(imageModel),
      ]);
      setApiKey(settingsKeyInput.trim());
      setShowSettings(false);
      setValidationResult(null);
      resetAgentEngine();
    } catch (err: unknown) {
      carousel.setErrorMessage(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleForgetKey = async () => {
    try {
      await clearApiKey();
      setApiKey('');
      setSettingsKeyInput('');
      setValidationResult(null);
      resetAgentEngine();
    } catch (err: unknown) {
      carousel.setErrorMessage(err instanceof Error ? err.message : 'Failed to clear stored key.');
    }
  };

  const handleValidate = async () => {
    setIsValidating(true);
    setValidationResult(null);
    try {
      const res = await validateOpenRouterConfig(settingsKeyInput, textModel, imageModel);
      setValidationResult({ ...res, checked: true });
    } catch (e: unknown) {
      setValidationResult({
        keyValid: false,
        textModelValid: false,
        imageModelValid: false,
        imageRegistryChecked: false,
        checked: true,
        error: e instanceof Error ? e.message : 'Failed to validate configuration.',
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleStartOverClick = () => {
    if (carousel.generatedCount > 0 || carousel.isGeneratingAny) {
      const ok = window.confirm('Discard the current storyboard and generated whiteboard drawings?');
      if (!ok) return;
    }
    carousel.startOver();
  };

  const { state } = carousel;

  return (
    <div className="min-h-screen pb-20">
      <a
        href="#workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-handwritten"
      >
        Skip to workspace
      </a>

      {/* ================= NAVIGATION ================= */}
      <nav className="relative py-5">
        <div className="wrap flex items-center justify-between">
          <a className="logo text-2xl font-extrabold flex items-center gap-2" href="#top">
            <svg className="w-8 h-8" viewBox="0 0 40 40" aria-hidden="true">
              <g filter="url(#wob3)" stroke="var(--ink)" strokeWidth="2.8" strokeLinecap="round" fill="none">
                <circle cx="17" cy="21" r="11" fill="var(--wash-a)" />
                <line x1="25" y1="13" x2="34" y2="5" />
                <ellipse cx="14" cy="25" rx="3.4" ry="2.6" fill="var(--paint-b)" strokeWidth="2" />
                <line x1="17.2" y1="24.5" x2="17.2" y2="14" />
                <path d="M17.2 14 q4 -1 5 2" />
              </g>
            </svg>
            {appConfig.appName}
          </a>

          <div className="flex items-center gap-6">
            <a className="hand font-bold text-lg text-[var(--ink-soft)] hover:text-[var(--ink)] hidden sm:inline" href="#how-it-works">
              how it works
            </a>
            <a className="hand font-bold text-lg text-[var(--ink-soft)] hover:text-[var(--ink)] hidden sm:inline" href="#features">
              features
            </a>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="btn-handwritten flex items-center gap-2"
              style={{ padding: '0.45rem 1.2rem', fontSize: '0.95rem' }}
            >
              {apiKey ? '⚙️ OpenRouter Active' : '🔑 Connect OpenRouter'}
            </button>
          </div>
        </div>
        <svg className="block w-full h-[14px] mt-4" viewBox="0 0 1200 14" preserveAspectRatio="none" aria-hidden="true">
          <path d="M8 7 Q 300 3 600 7 T 1192 7" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" filter="url(#wob2)" />
        </svg>
      </nav>

      <SettingsModal
        isOpen={showSettings}
        apiKeyInput={settingsKeyInput}
        textModel={textModel}
        imageModel={imageModel}
        hasStoredKey={Boolean(apiKey)}
        isValidating={isValidating}
        validationResult={validationResult}
        onChangeApiKey={setSettingsKeyInput}
        onChangeTextModel={setTextModel}
        onChangeImageModel={setImageModel}
        onValidate={handleValidate}
        onSave={handleSaveSettings}
        onForgetKey={handleForgetKey}
        onClose={() => {
          setShowSettings(false);
          setValidationResult(null);
        }}
      />

      <HeroAndExplainer />
      <HowItWorksAndFeatures />

      {/* ================= PLAYGROUND GENERATOR ================= */}
      <main id="playground" className="wrap py-12 scroll-mt-6">
        <div id="workspace" className="text-center mb-10">
          <h2 className="text-3xl sm:text-5xl font-extrabold mb-4 rotate-[-0.6deg]">LinkedIn Carousel Generator</h2>
          <p className="text-[var(--ink-soft)] max-w-2xl mx-auto">
            Input your branding guidelines and post contents. The machine will plan and sketch your whiteboard slideshow.
          </p>
        </div>

        {carousel.errorMessage && (
          <div
            role="alert"
            className="max-w-3xl mx-auto mb-6 card-handwritten bg-[var(--wash-b)] flex items-center justify-between gap-4 p-4"
          >
            <span className="text-sm font-bold text-red-900">⚠️ {carousel.errorMessage}</span>
            <button
              type="button"
              onClick={() => carousel.setErrorMessage(null)}
              aria-label="Dismiss error"
              className="hand text-lg font-bold px-2"
            >
              ✕
            </button>
          </div>
        )}

        {state.slides.length === 0 ? (
          <div className="max-w-3xl mx-auto">
            <InputForm
              postText={state.postText}
              screenshots={state.screenshots}
              branding={state.branding}
              isLoading={state.isPlanning}
              onChangePostText={carousel.setPostText}
              onChangeScreenshots={carousel.setScreenshots}
              onChangeBranding={carousel.setBranding}
              onError={(msg) => carousel.setErrorMessage(msg)}
              onPlan={() => void carousel.runPlan()}
            />
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleStartOverClick}
                className="hand font-bold text-lg text-[var(--paint-a)] hover:underline flex items-center gap-2"
              >
                ← Start Over / New Slide Plan
              </button>
              <div aria-live="polite" className="hand text-lg font-bold text-[var(--ink-soft)]">
                {carousel.generatedCount} / {state.slides.length} Whiteboards Sketched
              </div>
            </div>

            <div className="flex flex-wrap gap-4 justify-end">
              {carousel.isGeneratingAny && (
                <button
                  type="button"
                  onClick={carousel.cancelGeneration}
                  className="btn-handwritten secondary"
                >
                  Cancel Generation
                </button>
              )}
              {carousel.generatedCount < state.slides.length && !carousel.isGeneratingAny && (
                <button
                  type="button"
                  onClick={() => void carousel.runGenerateAll()}
                  className="btn-handwritten"
                >
                  Sketch All Pending Slides
                </button>
              )}
              <button
                type="button"
                onClick={() => void carousel.exportPdf()}
                disabled={carousel.generatedCount === 0}
                className="btn-handwritten"
                style={{
                  background: carousel.generatedCount > 0 ? 'var(--paint-c)' : '#e2e8f0',
                  opacity: carousel.generatedCount > 0 ? 1 : 0.7,
                }}
              >
                {carousel.generatedCount === state.slides.length
                  ? 'Download Compiled PDF'
                  : `Download PDF (${carousel.generatedCount}/${state.slides.length})`}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-12 pt-6">
              {state.slides.map((slide, index) => (
                <SlideItem
                  key={slide.id}
                  slide={slide}
                  index={index}
                  onUpdatePrompt={carousel.updateSlidePrompt}
                  onUpdateLabels={carousel.updateSlideLabels}
                  onRegenerate={(id) => void carousel.runGenerateSlide(id)}
                />
              ))}
            </div>
          </div>
        )}
      </main>

      <SiteFooter />

      <AgentAssistant
        apiKey={apiKey}
        textModel={textModel}
        onOpenSettings={() => setShowSettings(true)}
      />
    </div>
  );
};

export default App;
