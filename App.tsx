import React from 'react';
import { AppState, SlideData, UserBranding } from './types';
import { planCarousel, generateSlideImage, validateOpenRouterConfig } from './geminiService';
import { generatePDF } from './utils';
import { InputForm } from './components/InputForm';
import { SlideItem } from './components/SlideItem';
import { 
  getStoredApiKey, 
  storeApiKey, 
  getStoredTextModel, 
  storeTextModel, 
  getStoredImageModel, 
  storeImageModel 
} from './keyStore';

const App: React.FC = () => {
  const [apiKey, setApiKey] = React.useState<string>('');
  const [textModel, setTextModel] = React.useState<string>('google/gemini-2.5-flash');
  const [imageModel, setImageModel] = React.useState<string>('google/gemini-3.1-flash-image-preview');
  const [showSettings, setShowSettings] = React.useState<boolean>(false);
  const [settingsKeyInput, setSettingsKeyInput] = React.useState<string>('');
  
  // Validation state
  const [isValidating, setIsValidating] = React.useState<boolean>(false);
  const [validationResult, setValidationResult] = React.useState<{
    keyValid: boolean;
    textModelValid: boolean;
    imageModelValid: boolean;
    checked: boolean;
    error?: string;
  } | null>(null);
  
  const [state, setState] = React.useState<AppState>({
    postText: '',
    screenshots: [],
    branding: { name: 'TD', website: 'tdeak67.com' },
    slides: [],
    isPlanning: false,
  });

  // Load API key and models from IndexedDB on mount
  React.useEffect(() => {
    const loadStoredConfig = async () => {
      const storedKey = await getStoredApiKey();
      const storedText = await getStoredTextModel();
      const storedImage = await getStoredImageModel();
      
      setApiKey(storedKey);
      setSettingsKeyInput(storedKey);
      setTextModel(storedText);
      setImageModel(storedImage);
    };
    loadStoredConfig();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await storeApiKey(settingsKeyInput);
    await storeTextModel(textModel);
    await storeImageModel(imageModel);
    
    setApiKey(settingsKeyInput);
    setShowSettings(false);
    setValidationResult(null);
  };

  const handleValidate = async () => {
    setIsValidating(true);
    setValidationResult(null);
    try {
      const res = await validateOpenRouterConfig(settingsKeyInput, textModel, imageModel);
      setValidationResult({
        ...res,
        checked: true
      });
    } catch (e: any) {
      setValidationResult({
        keyValid: false,
        textModelValid: false,
        imageModelValid: false,
        checked: true,
        error: e.message || "Failed to validate configuration."
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handlePlan = async (postText: string, screenshots: string[], branding: UserBranding) => {
    if (!apiKey) {
      setShowSettings(true);
      return;
    }

    setState(prev => ({ ...prev, isPlanning: true, postText, screenshots, branding }));
    try {
      const plan = await planCarousel(postText, screenshots, branding, apiKey, textModel);
      const initialSlides: SlideData[] = plan.map(p => ({
        ...p,
        isGenerating: false,
      }));
      setState(prev => ({ ...prev, slides: initialSlides, isPlanning: false }));
      
      // Scroll to workspace automatically
      document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' });
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Failed to plan carousel. Please verify your OpenRouter key.");
      setState(prev => ({ ...prev, isPlanning: false }));
    }
  };

  const updateSlidePrompt = (id: string, newPrompt: string) => {
    setState(prev => ({
      ...prev,
      slides: prev.slides.map(s => s.id === id ? { ...s, visualPrompt: newPrompt } : s)
    }));
  };

  const handleRegenerate = async (id: string) => {
    if (!apiKey) {
      setShowSettings(true);
      return;
    }

    setState(prev => ({
      ...prev,
      slides: prev.slides.map(s => s.id === id ? { ...s, isGenerating: true, error: undefined } : s)
    }));

    const slide = state.slides.find(s => s.id === id);
    if (!slide) return;

    try {
      const imageUrl = await generateSlideImage(
        slide.visualPrompt, 
        state.branding, 
        slide.textLabels || [], 
        apiKey, 
        textModel, 
        imageModel
      );
      setState(prev => ({
        ...prev,
        slides: prev.slides.map(s => s.id === id ? { ...s, imageUrl, isGenerating: false } : s)
      }));
    } catch (error: any) {
      console.error(error);
      setState(prev => ({
        ...prev,
        slides: prev.slides.map(s => s.id === id ? { ...s, isGenerating: false, error: error.message || "Gen Failed" } : s)
      }));
    }
  };

  const handleGenerateAll = async () => {
    const pending = state.slides.filter(s => !s.imageUrl && !s.isGenerating);
    for (const slide of pending) {
      await handleRegenerate(slide.id);
    }
  };

  const handleDownloadPDF = async () => {
    const images = state.slides.map(s => s.imageUrl).filter(Boolean) as string[];
    if (images.length === 0) {
      alert("No drawings to download. Generate them first!");
      return;
    }
    await generatePDF(images, 'my-linkedin-carousel.pdf');
  };

  const allGenerated = state.slides.length > 0 && state.slides.every(s => s.imageUrl);

  return (
    <div className="min-h-screen pb-20">
      
      {/* ================= NAVIGATION ================= */}
      <nav className="relative py-5">
        <div className="wrap flex items-center justify-between">
          <a className="logo text-2xl font-extrabold flex items-center gap-2" href="#">
            {/* Hand-drawn styled Pencil logo */}
            <svg className="w-8 h-8" viewBox="0 0 40 40" aria-hidden="true">
              <g filter="url(#wob3)" stroke="var(--ink)" strokeWidth="2.8" strokeLinecap="round" fill="none">
                <circle cx="17" cy="21" r="11" fill="var(--wash-a)"/>
                <line x1="25" y1="13" x2="34" y2="5"/>
                <ellipse cx="14" cy="25" rx="3.4" ry="2.6" fill="var(--paint-b)" strokeWidth="2"/>
                <line x1="17.2" y1="24.5" x2="17.2" y2="14"/>
                <path d="M17.2 14 q4 -1 5 2"/>
              </g>
            </svg>
            CarouselGen
          </a>
          
          <div className="flex items-center gap-6">
            <a className="hand font-bold text-lg text-gray-500 hover:text-gray-900 hidden sm:inline" href="#how-it-works">how it works</a>
            <a className="hand font-bold text-lg text-gray-500 hover:text-gray-900 hidden sm:inline" href="#features">features</a>
            <button 
              onClick={() => setShowSettings(true)}
              className="btn-handwritten flex items-center gap-2"
              style={{ padding: '0.45rem 1.2rem', fontSize: '0.95rem' }}
            >
              {apiKey ? '⚙️ OpenRouter Active' : '🔑 Connect OpenRouter'}
            </button>
          </div>
        </div>
        <svg className="block w-full h-[14px] mt-4" viewBox="0 0 1200 14" preserveAspectRatio="none" aria-hidden="true">
          <path d="M8 7 Q 300 3 600 7 T 1192 7" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" filter="url(#wob2)"/>
        </svg>
      </nav>

      {/* ================= API SETTINGS MODAL ================= */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card-handwritten max-w-md w-full p-8 relative">
            <span className="tape"></span>
            <button 
              onClick={() => {
                setShowSettings(false);
                setValidationResult(null);
              }}
              className="absolute top-4 right-4 hand text-2xl font-bold hover:scale-110 transition-transform"
            >
              ❌
            </button>
            
            <h2 className="text-2xl font-bold mb-4">OpenRouter Settings</h2>
            <p className="text-sm text-gray-500 mb-6">
              Enter your API Key and configure model endpoints. Your settings are stored locally in your browser's IndexedDB.
            </p>
            
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                  OpenRouter API Key
                </label>
                <input 
                  type="password" 
                  className="input-handwritten w-full"
                  placeholder="sk-or-v1-..."
                  value={settingsKeyInput}
                  onChange={(e) => setSettingsKeyInput(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                  Text &amp; QA Model
                </label>
                <input 
                  type="text" 
                  className="input-handwritten w-full"
                  value={textModel}
                  onChange={(e) => setTextModel(e.target.value)}
                  required
                />
                <span className="text-[11px] text-gray-400 block mt-1">Must support vision for slide spelling QA (e.g. google/gemini-2.5-flash)</span>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                  Image Model
                </label>
                <input 
                  type="text" 
                  className="input-handwritten w-full"
                  value={imageModel}
                  onChange={(e) => setImageModel(e.target.value)}
                  required
                />
                <span className="text-[11px] text-gray-400 block mt-1">Text-to-image model (e.g. stabilityai/stable-diffusion-xl or black-forest-labs/flux-schnell)</span>
              </div>

              {validationResult && (
                <div className="hand p-3 border-2 border-solid border-current rounded-lg bg-[var(--wash-a)] text-sm space-y-1">
                  <div className="font-bold">Validation results:</div>
                  <div className="flex items-center gap-2">
                    <span>{validationResult.keyValid ? '✅' : '❌'}</span>
                    <span>API Key is {validationResult.keyValid ? 'valid' : 'invalid'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{validationResult.textModelValid ? '✅' : '❌'}</span>
                    <span>Text Model: <code>{textModel}</code> is {validationResult.textModelValid ? 'available' : 'unavailable'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{validationResult.imageModelValid ? '✅' : '❌'}</span>
                    <span>Image Model: <code>{imageModel}</code> is {validationResult.imageModelValid ? 'available' : 'unavailable'}</span>
                  </div>
                  {validationResult.error && (
                    <div className="text-red-500 font-bold mt-2">Error: {validationResult.error}</div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2 pt-2">
                <button 
                  type="button"
                  onClick={handleValidate}
                  disabled={isValidating || !settingsKeyInput}
                  className="btn-handwritten secondary w-full"
                >
                  {isValidating ? 'Validating...' : '🔎 Validate Setup'}
                </button>
                <div className="flex gap-4">
                  <button type="submit" className="btn-handwritten flex-1">
                    Save Config
                  </button>
                  <button 
                    type="button" 
                    onClick={() => {
                      setTextModel('google/gemini-2.5-flash');
                      setImageModel('google/gemini-3.1-flash-image-preview');
                      setValidationResult(null);
                    }}
                    className="btn-handwritten secondary flex-1 font-bold"
                  >
                    Reset Defaults
                  </button>
                </div>
                <button 
                  type="button" 
                  onClick={() => {
                    setShowSettings(false);
                    setValidationResult(null);
                  }}
                  className="btn-handwritten secondary w-full"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= HERO SECTION ================= */}
      <header className="py-12 text-center relative overflow-hidden">
        <div className="wrap">
          <span className="hand text-lg text-gray-500 mb-2 block rotate-[-1.2deg]">educational LinkedIn slides, made wobbly</span>
          <h1 className="text-4xl sm:text-6xl font-extrabold rotate-[-0.6deg] leading-tight max-w-4xl mx-auto">
            Turn any post into a wobbly whiteboard{' '}
            <span className="relative inline-block text-[var(--paint-b)]">
              masterpiece
              <svg className="absolute left-0 bottom-[-8px] w-full h-[12px]" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
                <path d="M4 8 Q 30 2 55 8 T 105 8 T 155 8 T 196 7" fill="none" stroke="var(--paint-b)" strokeWidth="5" stroke-linecap="round"/>
              </svg>
            </span>
          </h1>
          <p className="text-lg text-gray-500 max-w-2xl mx-auto mt-6 mb-8">
            Paste your LinkedIn post, and our whimsical CarouselGen machine will design a hand-drawn 7-9 slide carousel with built-in spelling correction QA.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <a href="#playground" className="btn-handwritten">Start Scribbling</a>
            <a href="#how-it-works" className="btn-handwritten secondary">See How It Works</a>
          </div>
          <span className="hand text-sm text-gray-400 mt-3 block">— Bring your own OpenRouter key, saved locally</span>
        </div>

        {/* ============ THE HERO MURAL: Slide-Scribbler Contraption ============ */}
        <div className="wrap max-w-6xl mt-12">
          <svg className="w-full h-auto border-2 border-solid border-current rounded-[20px_10px_25px_15px/15px_25px_10px_20px] bg-[var(--paper-card)]" viewBox="0 0 1200 520" role="img" aria-label="A wobbly machine where tiny animals read text and paint whiteboard slides hanging on a clothesline.">
            {/* Sky blobs */}
            <ellipse cx="180" cy="80" rx="120" ry="35" fill="var(--wash-a)" />
            <ellipse cx="1020" cy="70" rx="140" ry="40" fill="var(--wash-a)" />
            <ellipse cx="600" cy="50" rx="80" ry="25" fill="var(--wash-b)" />
            
            {/* Sun */}
            <g filter="url(#wob2)">
              <circle cx="1140" cy="70" r="30" fill="var(--paint-b)" fill-opacity="0.8" />
              <circle cx="1136" cy="66" r="30" fill="none" stroke="var(--ink)" stroke-width="2.8" />
              <g stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round">
                <line x1="1136" y1="20" x2="1136" y2="30"/><line x1="1136" y1="102" x2="1136" y2="112"/>
                <line x1="1090" y1="66" x2="1100" y2="66"/><line x1="1172" y1="66" x2="1182" y2="66"/>
              </g>
            </g>

            {/* Ground Wash */}
            <path d="M0 450 Q 300 420 600 445 T 1200 440 L 1200 520 L 0 520 Z" fill="var(--wash-c)"/>

            {/* Text ideas entering the funnels */}
            <g stroke="var(--ink)" stroke-width="2.2" fill="var(--paper-card)">
              <g className="bob">
                <rect x="210" y="150" width="22" height="30" rx="2" transform="rotate(-10 220 165)" filter="url(#wob3)"/>
                <line x1="214" y1="160" x2="228" y2="160" opacity="0.6"/>
                <line x1="214" y1="166" x2="226" y2="166" opacity="0.6"/>
                <line x1="214" y1="172" x2="228" y2="172" opacity="0.6"/>
              </g>
              <g className="bob2">
                <rect x="290" y="110" width="24" height="32" rx="2" transform="rotate(15 300 125)" filter="url(#wob2)"/>
                <line x1="295" y1="120" x2="309" y2="120" opacity="0.6"/>
                <line x1="295" y1="126" x2="307" y2="126" opacity="0.6"/>
                <line x1="295" y1="132" x2="309" y2="132" opacity="0.6"/>
              </g>
              <g className="bob3">
                <rect x="370" y="170" width="28" height="20" rx="4" transform="rotate(-5 384 180)" filter="url(#wob1)"/>
                <path d="M380 190 l-4 6 l1 -6" fill="var(--paper-card)"/>
                <circle cx="378" cy="180" r="1.5" fill="var(--ink)"/>
                <circle cx="384" cy="180" r="1.5" fill="var(--ink)"/>
                <circle cx="390" cy="180" r="1.5" fill="var(--ink)"/>
              </g>
            </g>

            {/* Pip the bird with net */}
            <g filter="url(#wob3)">
              <g className="sway">
                <circle cx="320" cy="235" r="24" fill="var(--paint-a)" fill-opacity="0.85"/>
                <circle cx="317" cy="232" r="24" fill="none" stroke="var(--ink)" stroke-width="3"/>
                <circle cx="326" cy="226" r="2.5" fill="var(--ink)"/>
                <path d="M338 232 l14 5 l-14 5 z" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="2.4"/>
                <path d="M302 242 q-12 6 -6 16" fill="none" stroke="var(--ink)" stroke-width="3"/>
                <line x1="312" y1="256" x2="310" y2="278" stroke="var(--ink)" stroke-width="2.8"/>
                <line x1="326" y1="256" x2="328" y2="278" stroke="var(--ink)" stroke-width="2.8"/>
              </g>
              {/* Net */}
              <line x1="340" y1="220" x2="385" y2="176" stroke="var(--ink)" stroke-width="3"/>
              <ellipse cx="397" cy="168" rx="16" ry="11" fill="none" stroke="var(--ink)" stroke-width="2.8" transform="rotate(-30 397 168)"/>
            </g>

            {/* ============ THE MACHINE BODY ============ */}
            <g filter="url(#wob1)">
              {/* Funnel */}
              <path d="M480 242 Q 520 230 540 242 L 540 272 Q 520 280 484 276 Q 450 270 450 256 Z" fill="var(--paint-b)" fill-opacity="0.8"/>
              <path d="M477 238 Q 520 226 540 238 L 540 270 Q 520 278 482 274 Q 446 268 446 253 Z" fill="none" stroke="var(--ink)" stroke-width="3"/>
              <ellipse cx="450" cy="255" rx="8" ry="15" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.6"/>

              {/* Main Machine Box */}
              <rect x="540" y="188" width="240" height="180" fill="var(--paint-a)" fill-opacity="0.5" />
              <rect x="536" y="184" width="248" height="188" fill="none" stroke="var(--ink)" stroke-width="3.4"/>
              
              {/* Roof */}
              <path d="M526 184 L 660 148 L 794 184 Z" fill="var(--wash-b)" stroke="var(--ink)" stroke-width="3"/>
              
              {/* Chimney */}
              <rect x="710" y="126" width="24" height="30" fill="var(--paint-c)" fill-opacity="0.8" stroke="var(--ink)" stroke-width="2.8"/>
              <g fill="var(--ink)" opacity="0.35">
                <circle className="puff" cx="722" cy="112" r="8"/>
                <circle className="puff p2" cx="728" cy="104" r="6"/>
              </g>

              {/* Gears inside cutout */}
              <circle cx="630" cy="265" r="50" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
              <g className="crank">
                <circle cx="610" cy="255" r="14" fill="var(--paint-b)" fill-opacity="0.85" stroke="var(--ink)" stroke-width="2.5"/>
                <circle cx="610" cy="255" r="4" fill="var(--ink)"/>
              </g>
              <g className="crank" style={{ animationDirection: 'reverse', animationDuration: '3.5s' }}>
                <circle cx="645" cy="280" r="18" fill="var(--paint-c)" fill-opacity="0.85" stroke="var(--ink)" stroke-width="2.5"/>
                <circle cx="645" cy="280" r="4" fill="var(--ink)"/>
              </g>
              
              {/* Output slot */}
              <rect x="768" y="270" width="12" height="40" fill="var(--ink)" opacity="0.8"/>

              {/* Crank wheel */}
              <g className="crank">
                <circle cx="536" cy="330" r="22" fill="var(--paint-c)" fill-opacity="0.8" stroke="var(--ink)" stroke-width="3"/>
                <line x1="536" y1="310" x2="536" y2="350" stroke="var(--ink)" stroke-width="2.5"/>
                <line x1="516" y1="330" x2="556" y2="330" stroke="var(--ink)" stroke-width="2.5"/>
              </g>
            </g>

            {/* Moss the bear cranking */}
            <g filter="url(#wob2)">
              <ellipse cx="482" cy="370" rx="24" ry="28" fill="var(--paint-b)" fill-opacity="0.85" stroke="var(--ink)" stroke-width="3"/>
              <circle cx="480" cy="328" r="16" fill="var(--paint-b)" fill-opacity="0.9" stroke="var(--ink)" stroke-width="3"/>
              {/* Ears */}
              <circle cx="468" cy="316" r="5" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="2"/>
              <circle cx="492" cy="316" r="5" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="2"/>
              {/* Eyes */}
              <circle cx="474" cy="326" r="2" fill="var(--ink)"/><circle cx="484" cy="326" r="2" fill="var(--ink)"/>
              <path d="M476 333 q4 3 8 0" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>
              {/* Overalls */}
              <rect x="466" y="358" width="28" height="20" fill="var(--paint-c)" fill-opacity="0.8" stroke="var(--ink)" stroke-width="2.4"/>
              {/* Arm reaching to crank */}
              <path d="M496 354 Q 520 342 532 332" fill="none" stroke="var(--ink)" stroke-width="3.4" stroke-linecap="round"/>
              <line x1="472" y1="398" x2="470" y2="420" stroke="var(--ink)" stroke-width="3.2"/>
              <line x1="488" y1="398" x2="490" y2="420" stroke="var(--ink)" stroke-width="3.2"/>
            </g>

            {/* Clothesline with drying slides */}
            <g filter="url(#wob1)">
              <path d="M780 270 Q 940 290 1100 266" fill="none" stroke="var(--ink)" stroke-width="2.6"/>
              <line x1="1100" y1="266" x2="1100" y2="430" stroke="var(--ink)" stroke-width="3.4"/>
              
              {/* Slide 1 */}
              <g className="sway">
                <line x1="830" y1="278" x2="830" y2="292" stroke="var(--ink)" stroke-width="2.4"/>
                <rect x="806" y="292" width="48" height="36" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.6"/>
                <ellipse cx="830" cy="310" rx="8" ry="8" fill="var(--wash-a)" stroke="var(--ink)" stroke-dasharray="2 2" stroke-width="1.5"/>
              </g>
              {/* Slide 2 */}
              <g className="sway" style={{ animationDelay: '0.8s' }}>
                <line x1="910" y1="282" x2="910" y2="296" stroke="var(--ink)" stroke-width="2.4"/>
                <rect x="886" y="296" width="48" height="36" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.6"/>
                <path d="M894 322 l8 -12 l8 6 l10 -10" fill="none" stroke="var(--paint-b)" stroke-width="2.5"/>
              </g>
              {/* Slide 3 */}
              <g className="sway" style={{ animationDelay: '1.6s' }}>
                <line x1="990" y1="284" x2="990" y2="298" stroke="var(--ink)" stroke-width="2.4"/>
                <rect x="966" y="298" width="48" height="36" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.6"/>
                <rect x="974" y="306" width="32" height="20" fill="none" stroke="var(--ink)" stroke-width="2"/>
                <line x1="978" y1="316" x2="1002" y2="316" stroke="var(--paint-c)" stroke-width="2"/>
              </g>
              {/* Slide 4 (Being painted) */}
              <g>
                <line x1="1060" y1="280" x2="1060" y2="294" stroke="var(--ink)" stroke-width="2.4"/>
                <rect x="1036" y="294" width="48" height="36" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.6"/>
                <path d="M1044 316 q10 -8 20 -2" fill="none" stroke="var(--paint-a)" stroke-width="3"/>
              </g>
            </g>

            {/* Juno the cat painting slide 4 */}
            <g filter="url(#wob3)">
              {/* Stool */}
              <line x1="1010" y1="380" x2="1004" y2="430" stroke="var(--ink)" stroke-width="3"/>
              <line x1="1030" y1="380" x2="1036" y2="430" stroke="var(--ink)" stroke-width="3"/>
              <line x1="1000" y1="380" x2="1040" y2="380" stroke="var(--ink)" stroke-width="3.4"/>
              {/* Body */}
              <ellipse cx="1020" cy="358" rx="16" ry="22" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
              <circle cx="1025" cy="328" r="13" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
              {/* Ears */}
              <path d="M1016 318 l-4 -9 l8 5 Z" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.2"/>
              <path d="M1032 316 l5 -8 l2 10 Z" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.2"/>
              {/* Eyes & Smile */}
              <circle cx="1022" cy="326" r="1.8" fill="var(--ink)"/><circle cx="1030" cy="326" r="1.8" fill="var(--ink)"/>
              <path d="M1023 332 q3 2 6 -1" fill="none" stroke="var(--ink)" stroke-width="2"/>
              {/* Beret */}
              <path d="M1014 316 q10 -10 22 -2 q-11 -3 -22 2 Z" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="2.2"/>
              {/* Brush arm */}
              <path d="M1032 344 Q 1044 332 1048 320" fill="none" stroke="var(--ink)" stroke-width="3"/>
              <line x1="1048" y1="320" x2="1054" y2="312" stroke="var(--paint-b)" stroke-width="4"/>
              {/* Tail */}
              <path d="M1008 372 q-14 6 -10 20" fill="none" stroke="var(--ink)" stroke-width="3"/>
              <circle cx="997" cy="394" r="3.5" fill="var(--paint-a)"/>
            </g>

            {/* Jokes in corners */}
            {/* Mouse sleeping on eraser */}
            <g filter="url(#wob2)" transform="translate(860, 390)">
              <rect x="0" y="15" width="45" height="20" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.6"/>
              <path d="M15 15 q15 -8 30 0" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="3 3"/>
              <ellipse cx="22" cy="13" rx="10" ry="7" fill="var(--paint-c)" fill-opacity="0.8" stroke="var(--ink)" stroke-width="2"/>
              <circle cx="12" cy="7" r="4.5" fill="var(--paint-c)" stroke="var(--ink)" stroke-width="1.8"/>
              <path d="M32 15 q8 0 10 -6" fill="none" stroke="var(--ink)" stroke-width="2"/>
            </g>
            {/* Worm in Apple */}
            <g filter="url(#wob2)" transform="translate(100, 380)">
              <circle cx="20" cy="20" r="16" fill="var(--paint-b)" fill-opacity="0.85" stroke="var(--ink)" stroke-width="2.8"/>
              <path d="M20 4 q2 -7 7 -8" fill="none" stroke="var(--paint-c)" stroke-width="3"/>
              <circle cx="30" cy="15" r="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
              <circle cx="30" cy="15" r="2.5" fill="var(--paint-c)" stroke="var(--ink)" stroke-width="1.5"/>
            </g>
            {/* Coffee cup LLM Tears */}
            <g filter="url(#wob3)" transform="translate(680, 410)">
              <rect x="0" y="10" width="28" height="26" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2.6" rx="4"/>
              <path d="M28 16 q6 0 6 6 t-6 6" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
              <text x="3" y="26" font-family="Patrick Hand, cursive" font-size="11" fill="var(--ink)">LLM</text>
              <path d="M6 3 q2 -8 4 0" fill="none" stroke="var(--ink)" stroke-width="1.5" opacity="0.5"/>
              <path d="M16 5 q2 -8 4 0" fill="none" stroke="var(--ink)" stroke-width="1.5" opacity="0.5"/>
            </g>

            {/* Annotations & labels */}
            <g font-family="Patrick Hand, cursive" font-size="18" fill="var(--ink)" opacity="0.85">
              <g transform="rotate(-3 280 290)"><text x="220" y="306">netting ideas</text></g>
              <path d="M298 290 Q 306 270 310 258" fill="none" stroke="var(--ink)" stroke-width="1.8" marker-end="url(#arr2)"/>

              <g transform="rotate(2 620 120)"><text x="550" y="130">the linkedin carousel mill</text></g>
              <g transform="rotate(-2 680 380)"><text x="636" y="392">fresh ink gears</text></g>
              <path d="M660 376 Q 652 350 644 322" fill="none" stroke="var(--ink)" stroke-width="1.8" marker-end="url(#arr2)"/>

              <g transform="rotate(2 960 220)"><text x="900" y="232">hanging slides to dry</text></g>
              <path d="M960 240 Q 956 256 948 274" fill="none" stroke="var(--ink)" stroke-width="1.8" marker-end="url(#arr2)"/>

              <g transform="rotate(-3 880 435)"><text x="880" y="445">napping inspector</text></g>
              <g transform="rotate(3 1030 460)"><text x="1030" y="450">juno at work</text></g>
            </g>

            <defs>
              <marker id="arr2" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <path d="M1 1 L7 4 L1 7" fill="none" stroke="var(--ink)" stroke-width="1.6"/>
              </marker>
            </defs>
          </svg>
        </div>
      </header>

      {/* Wobbly Divider */}
      <svg className="divider" viewBox="0 0 560 22" preserveAspectRatio="none" aria-hidden="true">
        <path d="M6 12 Q 76 4 146 12 T 286 12 T 426 12 T 554 11" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" opacity="0.5" filter="url(#wob2)"/>
      </svg>

      {/* ================= HOW IT WORKS SECTION ================= */}
      <section id="how-it-works" className="py-12">
        <div className="wrap">
          <span className="hand block text-center text-lg text-gray-500 mb-2 rotate-[-1.4deg]">zero design skills required</span>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-center mb-12 rotate-[-0.5deg]">Three Small Steps</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative">
            
            {/* Step 1 */}
            <div className="text-center relative px-4 flex flex-col items-center">
              <svg className="w-40 h-32 mb-4" viewBox="0 0 160 130" aria-hidden="true">
                <g filter="url(#wob2)">
                  <rect x="48" y="30" width="64" height="80" rx="3" fill="var(--wash-a)" stroke="var(--ink)" stroke-width="3"/>
                  <line x1="58" y1="46" x2="102" y2="46" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
                  <line x1="58" y1="58" x2="94" y2="58" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
                  <line x1="58" y1="70" x2="102" y2="70" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
                  <line x1="58" y1="82" x2="90" y2="82" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
                  <line x1="58" y1="94" x2="102" y2="94" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
                  <path d="M116 26 L124 38 L114 44 Z" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="1.8"/>
                  <line x1="108" y1="50" x2="116" y2="38" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>
                </g>
              </svg>
              <span className="hand inline-block border-2 border-solid border-current rounded-full w-10 h-10 leading-9 font-bold bg-[var(--wash-b)] text-lg mb-4 rotate-[-3deg]">1</span>
              <h3 className="text-xl font-bold mb-2">Drop in your post</h3>
              <p className="text-gray-500 text-sm">Paste standard LinkedIn text or upload charts/concept screenshots.</p>
            </div>

            {/* Step 2 */}
            <div className="text-center relative px-4 flex flex-col items-center">
              <svg className="w-40 h-32 mb-4" viewBox="0 0 160 130" aria-hidden="true">
                <g filter="url(#wob3)">
                  <line x1="50" y1="90" x2="40" y2="120" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
                  <line x1="110" y1="90" x2="120" y2="120" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
                  <line x1="80" y1="30" x2="80" y2="115" stroke="var(--ink)" stroke-width="3.2" stroke-linecap="round" opacity="0.6"/>
                  <rect x="42" y="30" width="76" height="60" rx="4" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
                  <circle cx="70" cy="55" r="14" fill="var(--wash-b)" stroke="var(--ink)" stroke-width="2.2"/>
                  <line x1="84" y1="55" x2="98" y2="55" stroke="var(--ink)" stroke-width="2" marker-end="url(#arr2)"/>
                  <circle cx="102" cy="55" r="4" fill="var(--paint-c)"/>
                  <path d="M70 75 Q 80 82 92 78" stroke="var(--ink)" stroke-dasharray="2 3" stroke-width="1.8" fill="none"/>
                </g>
              </svg>
              <span className="hand inline-block border-2 border-solid border-current rounded-full w-10 h-10 leading-9 font-bold bg-[var(--wash-b)] text-lg mb-4 rotate-[2deg]">2</span>
              <h3 className="text-xl font-bold mb-2">Machine Scribbles</h3>
              <p className="text-gray-500 text-sm">AI outlines a slide flow, designs whiteboard diagrams, and checks spelling automatically.</p>
            </div>

            {/* Step 3 */}
            <div className="text-center relative px-4 flex flex-col items-center">
              <svg className="w-40 h-32 mb-4" viewBox="0 0 160 130" aria-hidden="true">
                <g filter="url(#wob1)">
                  <rect x="52" y="26" width="60" height="74" rx="3" fill="var(--wash-a)" stroke="var(--ink)" stroke-width="2" transform="rotate(-6 82 63)"/>
                  <rect x="48" y="32" width="60" height="74" rx="3" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
                  <rect x="58" y="72" width="24" height="14" rx="1.5" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="2"/>
                  <text x="61" y="82" font-family="Shantell Sans, Kalam" font-size="9" font-weight="bold" fill="var(--ink)">PDF</text>
                  <g stroke="var(--paint-c)" stroke-width="4" stroke-linecap="round" fill="none">
                    <line x1="90" y1="46" x2="90" y2="76"/>
                    <path d="M82 68 l8 8 l8 -8"/>
                  </g>
                </g>
              </svg>
              <span className="hand inline-block border-2 border-solid border-current rounded-full w-10 h-10 leading-9 font-bold bg-[var(--wash-b)] text-lg mb-4 rotate-[-1deg]">3</span>
              <h3 className="text-xl font-bold mb-2">Export to PDF</h3>
              <p className="text-gray-500 text-sm">Download your compiled slide documents, ready for high-performing LinkedIn posts.</p>
            </div>

          </div>
        </div>
      </section>

      {/* Wobbly Divider */}
      <svg className="divider" viewBox="0 0 560 22" preserveAspectRatio="none" aria-hidden="true">
        <path d="M6 10 Q 76 18 146 10 T 286 10 T 426 10 T 554 11" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" opacity="0.5" filter="url(#wob3)"/>
      </svg>

      {/* ================= FEATURES SECTION ================= */}
      <section id="features" className="py-12">
        <div className="wrap">
          <span className="hand block text-center text-lg text-gray-500 mb-2 rotate-[-1.2deg]">everything the contraption handles</span>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-center mb-12 rotate-[-0.3deg]">Slide-Gen Talents</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            
            <div className="card-handwritten">
              <span className="tape"></span>
              <h3 className="text-lg font-bold mb-2 mt-2">AI Slide Breakdown</h3>
              <p className="text-gray-500 text-xs">Converts long posts into structured, narrative whiteboard outline flows of 7-9 slides.</p>
            </div>

            <div className="card-handwritten">
              <span className="tape"></span>
              <h3 className="text-lg font-bold mb-2 mt-2">Self-Correction QA</h3>
              <p className="text-gray-500 text-xs">Understands diagrams using text/vision models, self-correcting spelling mistakes up to 3 times.</p>
            </div>

            <div className="card-handwritten">
              <span className="tape"></span>
              <h3 className="text-lg font-bold mb-2 mt-2">Handwritten Branding</h3>
              <p className="text-gray-500 text-xs">Injects your initials and website domain neatly into the corners of the whiteboard drawing canvas.</p>
            </div>

            <div className="card-handwritten">
              <span className="tape"></span>
              <h3 className="text-lg font-bold mb-2 mt-2">LinkedIn Optimized</h3>
              <p className="text-gray-500 text-xs">Downloads a document PDF formatted in 3:4 aspect ratio to maximize mobile feed engagement.</p>
            </div>

          </div>
        </div>
      </section>

      {/* Wobbly Divider */}
      <svg className="divider" viewBox="0 0 560 22" preserveAspectRatio="none" aria-hidden="true">
        <path d="M6 12 Q 76 4 146 12 T 286 12 T 426 12 T 554 11" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" opacity="0.5" filter="url(#wob1)"/>
      </svg>

      {/* ================= SHOWCASE PREVIEW ================= */}
      <section className="py-12 bg-[var(--wash-a)] border-t-2 border-b-2 border-solid border-current">
        <div className="wrap text-center">
          <span className="hand text-lg text-gray-500 mb-2 block rotate-[-1.5deg]">previewing the drawing boards</span>
          <h2 className="text-3xl sm:text-5xl font-extrabold mb-10">Hand-Drawn Previews</h2>
          
          <div className="polaroid-frame">
            {/* Displaying an illustration placeholder that models look and feel */}
            <svg className="w-full h-auto bg-white border-b-2 border-solid border-current" viewBox="0 0 300 400" aria-label="A polaroid whiteboard illustration">
              <rect x="10" y="10" width="280" height="380" fill="none" stroke="var(--ink)" stroke-width="3" filter="url(#wob2)" />
              <g font-family="Shantell Sans, cursive" fill="var(--ink)">
                <text x="35" y="70" font-size="24" transform="rotate(-3 35 70)">Spaced Repetition</text>
              </g>
              <g stroke="var(--ink)" stroke-width="2.5" fill="none" filter="url(#wob1)">
                <rect x="40" y="110" width="220" height="60" rx="8" fill="var(--wash-a)"/>
                <rect x="40" y="190" width="220" height="60" rx="8" fill="var(--wash-b)"/>
                <rect x="40" y="270" width="220" height="60" rx="8" fill="var(--wash-c)"/>
                <path d="M150 170 v20" marker-end="url(#arr2)"/>
                <path d="M150 250 v20" marker-end="url(#arr2)"/>
              </g>
              <g font-family="Patrick Hand, cursive" font-size="14" fill="var(--ink)">
                <text x="50" y="145">Slide 1: Initial recall spike</text>
                <text x="50" y="225">Slide 2: First review drop</text>
                <text x="50" y="305">Slide 3: Long-term storage</text>
                <text x="210" y="375" opacity="0.6">TD / tdeak67.com</text>
              </g>
            </svg>
          </div>
          <span className="hand text-sm text-gray-500 mt-4 block">This is what your slide whiteboards will look like!</span>
        </div>
      </section>

      {/* ================= PLAYGROUND GENERATOR ================= */}
      <main id="playground" className="wrap py-12 scroll-mt-6">
        
        <div id="workspace" className="text-center mb-10">
          <h2 className="text-3xl sm:text-5xl font-extrabold mb-4 rotate-[-0.6deg]">LinkedIn Carousel Generator</h2>
          <p className="text-gray-500 max-w-2xl mx-auto">
            Input your branding guidelines and post contents. The machine will plan and sketch your whiteboard slideshow.
          </p>
        </div>

        {state.slides.length === 0 ? (
          <div className="max-w-3xl mx-auto">
            <InputForm onPlan={handlePlan} isLoading={state.isPlanning} />
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <button 
                onClick={() => setState(prev => ({ ...prev, slides: [] }))}
                className="hand font-bold text-lg text-[var(--paint-a)] hover:underline flex items-center gap-2"
              >
                ← Start Over / New Slide Plan
              </button>
              <div className="hand text-lg font-bold text-gray-500">
                {state.slides.filter(s => s.imageUrl).length} / {state.slides.length} Whiteboards Sketched
              </div>
            </div>

            {/* Slide Action Bar */}
            <div className="flex gap-4 justify-end">
              {!allGenerated && (
                <button
                  onClick={handleGenerateAll}
                  className="btn-handwritten"
                >
                  Sketch All Pending Slides
                </button>
              )}
              <button
                onClick={handleDownloadPDF}
                disabled={!allGenerated}
                className="btn-handwritten"
                style={{ background: allGenerated ? 'var(--paint-c)' : '#e2e8f0' }}
              >
                Download Compiled PDF
              </button>
            </div>

            {/* Carousel Slides List */}
            <div className="grid grid-cols-1 gap-12 pt-6">
              {state.slides.map((slide, index) => (
                <SlideItem
                  key={slide.id}
                  slide={slide}
                  index={index}
                  onUpdatePrompt={updateSlidePrompt}
                  onRegenerate={handleRegenerate}
                />
              ))}
            </div>

            {state.slides.length > 0 && (
               <div className="flex justify-center pt-8">
                 <button
                  onClick={handleDownloadPDF}
                  disabled={!allGenerated}
                  className="btn-handwritten px-12 py-4 text-xl"
                  style={{ background: allGenerated ? 'var(--paint-c)' : '#e2e8f0' }}
                >
                  Download Complete Carousel (PDF)
                </button>
               </div>
            )}
          </div>
        )}
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="bg-[var(--wash-a)] border-t-2 border-solid border-current mt-12 py-10 text-center">
        <div className="wrap flex flex-col items-center gap-4">
          {/* Skyline doodle using simple wobbly paths */}
          <svg className="w-full max-w-sm h-12 text-current opacity-40 mb-2" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 0 40 L 0 30 L 15 30 L 15 20 L 30 20 L 30 40 L 45 40 L 45 15 L 65 15 L 65 40 L 80 40 L 80 25 L 110 25 L 110 40 L 130 40 L 130 10 L 150 10 L 150 40 L 170 40 L 170 30 L 195 30 L 195 40 L 220 40 L 220 20 L 245 20 L 245 40 L 265 40 L 265 15 L 285 15 L 285 40 L 300 40" fill="none" stroke="var(--ink)" strokeWidth="2" stroke-linecap="round" filter="url(#wob1)"/>
          </svg>
          <div className="flex gap-6">
            <a className="hand font-bold text-lg text-gray-700 hover:underline" href="#">privacy</a>
            <a className="hand font-bold text-lg text-gray-700 hover:underline" href="#">terms</a>
            <a className="hand font-bold text-lg text-gray-700 hover:underline" href="#">contact</a>
          </div>
          <span className="hand text-sm text-gray-500 mt-2">© {new Date().getFullYear()} CarouselGen. Hand-scribbled with AI.</span>
        </div>
      </footer>

    </div>
  );
};

export default App;
