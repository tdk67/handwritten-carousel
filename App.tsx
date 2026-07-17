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
          <svg className="w-full h-auto border-2 border-solid border-current rounded-[20px_10px_25px_15px/15px_25px_10px_20px] bg-white" viewBox="0 0 1000 640" role="img" aria-label="A hand-drawn whiteboard slide explaining the CarouselGen process.">
            {/* Whiteboard shiny background reflection blobs */}
            <ellipse cx="150" cy="80" rx="90" ry="25" fill="var(--wash-a)" opacity="0.3" filter="url(#wob1)"/>
            
            {/* Whiteboard Stand & Frame (sleek hand-drawn legs) */}
            <g stroke="var(--ink)" stroke-width="4" stroke-linecap="round" fill="none" filter="url(#wob2)">
              {/* Stand legs */}
              <line x1="200" y1="580" x2="150" y2="630" />
              <line x1="800" y1="580" x2="850" y2="630" />
              {/* Tray holder */}
              <path d="M120 580 L 880 580" stroke-width="5" />
            </g>
            
            {/* Wobbly Pen Tray markers */}
            <g stroke="var(--ink)" stroke-width="2" stroke-linecap="round" filter="url(#wob3)">
              {/* Blue Marker */}
              <rect x="420" y="572" width="22" height="7" rx="1" fill="var(--paint-a)"/>
              <line x1="438" y1="572" x2="438" y2="579"/>
              {/* Red Marker */}
              <rect x="450" y="571" width="22" height="7" rx="1" fill="var(--paint-b)"/>
              <line x1="468" y1="571" x2="468" y2="578"/>
              {/* Black Marker */}
              <rect x="480" y="573" width="22" height="7" rx="1" fill="var(--ink)"/>
              <line x1="498" y1="573" x2="498" y2="580"/>
              {/* Eraser */}
              <rect x="520" y="567" width="36" height="12" rx="2" fill="var(--paper-card)"/>
              <rect x="520" y="575" width="36" height="4" fill="var(--ink)"/>
            </g>

            {/* Board Title */}
            <g filter="url(#wob1)">
              {/* Highlighter wash under title */}
              <rect x="260" y="32" width="480" height="48" fill="var(--wash-a)" rx="10"/>
              <text x="500" y="65" font-family="Shantell Sans, Kalam" font-size="28" font-weight="extrabold" fill="var(--ink)" text-anchor="middle">
                HOW CAROUSELGEN WORKS
              </text>
              {/* Double underline */}
              <path d="M 280 88 Q 500 95 720 88" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
              <path d="M 310 93 Q 500 98 690 93" fill="none" stroke="var(--ink)" stroke-width="1.8" opacity="0.6"/>
            </g>

            {/* Step 1: Input Post */}
            <g filter="url(#wob2)">
              <rect x="60" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
              <rect x="80" y="170" width="150" height="28" fill="var(--wash-b)" rx="4" opacity="0.5"/>
              <text x="155" y="190" font-family="Shantell Sans, Kalam" font-size="16" font-weight="bold" fill="var(--ink)" text-anchor="middle">1. INPUT POST</text>
              
              {/* Notepad Doodle */}
              <rect x="90" y="225" width="130" height="130" rx="4" fill="white" stroke="var(--ink)" stroke-width="2"/>
              <line x1="90" y1="245" x2="220" y2="245" stroke="var(--ink)" stroke-width="2.2"/>
              {/* Written lines */}
              <line x1="105" y1="265" x2="205" y2="265" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="100 100" opacity="0.7"/>
              <line x1="105" y1="285" x2="190" y2="285" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="100 100" opacity="0.7"/>
              <line x1="105" y1="305" x2="205" y2="305" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="100 100" opacity="0.7"/>
              <line x1="105" y1="325" x2="175" y2="325" stroke="var(--ink)" stroke-width="1.8" stroke-dasharray="100 100" opacity="0.7"/>
              {/* Plus sign screenshot indicator */}
              <circle cx="195" cy="325" r="14" fill="var(--paint-a)" fill-opacity="0.3" stroke="var(--paint-a)" stroke-width="1.8" stroke-dasharray="3 2"/>
              <path d="M190 325 h10 M195 320 v10" stroke="var(--ink)" stroke-width="2"/>

              {/* Text Description */}
              <text x="155" y="390" font-family="Nunito" font-size="13" fill="var(--ink-soft)" text-anchor="middle">
                <tspan x="155" dy="0">Paste your raw post</tspan>
                <tspan x="155" dy="18">text or drop in data</tspan>
                <tspan x="155" dy="18">concept screenshots</tspan>
              </text>
            </g>

            {/* Connection Arrow 1-2 */}
            <path d="M 260 320 Q 275 305 290 320" fill="none" stroke="var(--paint-a)" stroke-width="3.5" marker-end="url(#arr2)" filter="url(#wob1)"/>

            {/* Step 2: AI Plan & Storyboard */}
            <g filter="url(#wob1)">
              <rect x="290" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
              <rect x="310" y="170" width="150" height="28" fill="var(--wash-a)" rx="4" opacity="0.5"/>
              <text x="385" y="190" font-family="Shantell Sans, Kalam" font-size="16" font-weight="bold" fill="var(--ink)" text-anchor="middle">2. AI PLAN</text>

              {/* Storyboard cards doodle */}
              <g transform="translate(315, 230)" stroke="var(--ink)" stroke-width="2" fill="white">
                {/* Back card */}
                <rect x="15" y="-10" width="100" height="90" rx="4" transform="rotate(-6 50 45)" fill="var(--paper)"/>
                {/* Middle card */}
                <rect x="8" y="-4" width="100" height="90" rx="4" transform="rotate(4 50 45)" fill="var(--paper)"/>
                {/* Front card */}
                <rect x="0" y="5" width="100" height="90" rx="4" fill="white" filter="url(#wob3)"/>
                <text x="50" y="32" font-family="Patrick Hand, cursive" font-size="15" font-weight="bold" fill="var(--ink)" text-anchor="middle" stroke="none">Slide Flow</text>
                <line x1="15" y1="46" x2="85" y2="46" stroke="var(--paint-a)" stroke-width="2"/>
                <line x1="15" y1="58" x2="70" y2="58" stroke="var(--paint-a)" stroke-width="2"/>
                <circle cx="50" cy="78" r="6" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="1.5"/>
              </g>

              {/* Text Description */}
              <text x="385" y="390" font-family="Nunito" font-size="13" fill="var(--ink-soft)" text-anchor="middle">
                <tspan x="385" dy="0">Gemini 2.5 Flash</tspan>
                <tspan x="385" dy="18">structures a wobbly</tspan>
                <tspan x="385" dy="18">7-9 slide sequence</tspan>
                <tspan x="385" dy="18">and diagram ideas</tspan>
              </text>
            </g>

            {/* Connection Arrow 2-3 */}
            <path d="M 490 320 Q 505 335 520 320" fill="none" stroke="var(--paint-b)" stroke-width="3.5" marker-end="url(#arr2)" filter="url(#wob2)"/>

            {/* Step 3: Vision QA Checker */}
            <g filter="url(#wob3)">
              <rect x="520" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
              <rect x="540" y="170" width="150" height="28" fill="var(--wash-c)" rx="4" opacity="0.5"/>
              <text x="615" y="190" font-family="Shantell Sans, Kalam" font-size="16" font-weight="bold" fill="var(--ink)" text-anchor="middle">3. SKETCH & QA</text>

              {/* Whiteboard sketch + QA Eye doodle */}
              <g transform="translate(545, 220)" stroke="var(--ink)" stroke-width="2" fill="none">
                {/* Sketch Frame */}
                <rect x="5" y="10" width="110" height="85" rx="3" fill="white"/>
                {/* Visual Chart inside */}
                <circle cx="60" cy="48" r="16" fill="var(--wash-c)" stroke="var(--ink)" stroke-width="1.8"/>
                <line x1="60" y1="48" x2="60" y2="28" stroke="var(--paint-b)" stroke-width="1.8"/>
                <line x1="60" y1="48" x2="72" y2="58" stroke="var(--paint-b)" stroke-width="1.8"/>
                
                {/* Eye scanning overhead */}
                <path d="M 35 110 Q 60 90 85 110 Q 60 120 35 110 Z" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="2" filter="url(#wob2)"/>
                <circle cx="60" cy="107" r="5.5" fill="var(--paint-a)" stroke="var(--ink)" stroke-width="1.5"/>
                <circle cx="62" cy="105" r="1.5" fill="white" stroke="none"/>
                {/* Laser scan lines */}
                <line x1="50" y1="90" x2="55" y2="100" stroke="var(--paint-c)" stroke-width="1.5" stroke-dasharray="2 2" opacity="0.6"/>
                <line x1="70" y1="90" x2="65" y2="100" stroke="var(--paint-c)" stroke-width="1.5" stroke-dasharray="2 2" opacity="0.6"/>
              </g>

              {/* Loop arrow indicating self-correction */}
              <path d="M 685 240 Q 705 210 655 212" fill="none" stroke="var(--paint-b)" stroke-width="2" marker-end="url(#arr2)"/>
              <text x="685" y="210" font-family="Patrick Hand, cursive" font-size="12" fill="var(--paint-b)" text-anchor="middle" font-weight="bold">Typo? Re-draw!</text>

              {/* Text Description */}
              <text x="615" y="390" font-family="Nunito" font-size="13" fill="var(--ink-soft)" text-anchor="middle">
                <tspan x="615" dy="0">Vision spelling QA</tspan>
                <tspan x="615" dy="18">self-corrects typos</tspan>
                <tspan x="615" dy="18">and sketches slides</tspan>
                <tspan x="615" dy="18">up to 3 QA attempts</tspan>
              </text>
            </g>

            {/* Connection Arrow 3-4 */}
            <path d="M 720 320 Q 735 305 750 320" fill="none" stroke="var(--paint-c)" stroke-width="3.5" marker-end="url(#arr2)" filter="url(#wob3)"/>

            {/* Step 4: Export to PDF */}
            <g filter="url(#wob2)">
              <rect x="750" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" stroke-width="3"/>
              <rect x="770" y="170" width="150" height="28" fill="var(--wash-a)" rx="4" opacity="0.5"/>
              <text x="845" y="190" font-family="Shantell Sans, Kalam" font-size="16" font-weight="bold" fill="var(--ink)" text-anchor="middle">4. EXPORT PDF</text>

              {/* Document stack with download arrow doodle */}
              <g transform="translate(785, 235)" stroke="var(--ink)" stroke-width="2" fill="white">
                <rect x="12" y="-12" width="76" height="100" rx="3" fill="var(--paper)" transform="rotate(-6 50 50)"/>
                <rect x="5" y="-5" width="76" height="100" rx="3" fill="var(--paper)" transform="rotate(3 50 50)"/>
                <rect x="0" y="0" width="76" height="100" rx="3" fill="white" filter="url(#wob1)"/>
                
                {/* PDF badge */}
                <rect x="10" y="70" width="24" height="16" rx="2" fill="var(--paint-b)" stroke="var(--ink)" stroke-width="1.8"/>
                <text x="22" y="82" font-family="Shantell Sans, cursive" font-size="9" font-weight="bold" fill="var(--ink)" text-anchor="middle" stroke="none">PDF</text>
                
                {/* Downward Arrow */}
                <g stroke="var(--paint-c)" stroke-width="4.5" stroke-linecap="round" fill="none">
                  <line x1="52" y1="20" x2="52" y2="55"/>
                  <path d="M42 45 L52 55 L62 45"/>
                </g>
              </g>

              {/* Text Description */}
              <text x="845" y="390" font-family="Nunito" font-size="13" fill="var(--ink-soft)" text-anchor="middle">
                <tspan x="845" dy="0">Downloads a compiled</tspan>
                <tspan x="845" dy="18">PDF in 3:4 aspect</tspan>
                <tspan x="845" dy="18">ratio ready to upload</tspan>
                <tspan x="845" dy="18">straight to LinkedIn</tspan>
              </text>
            </g>

            {/* Watermark in bottom corner */}
            <g font-family="Patrick Hand, cursive" font-size="16" fill="var(--ink)" opacity="0.6" transform="translate(810, 520)">
              <text x="0" y="0">Branding initials:</text>
              <text x="0" y="18" font-weight="bold">TD / tdeak67.com</text>
              <path d="M -15 8 Q -5 14 5 10" fill="none" stroke="var(--ink)" stroke-width="1.5"/>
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
              
              {/* Title */}
              <g font-family="Shantell Sans, cursive" fill="var(--ink)">
                <text x="150" y="60" font-size="20" font-weight="bold" text-anchor="middle" transform="rotate(-1.5 150 60)">The Hook Formula</text>
                <path d="M 50 72 Q 150 76 250 72" fill="none" stroke="var(--ink)" stroke-width="2"/>
              </g>

              {/* Connected Funnel Boxes */}
              <g stroke="var(--ink)" stroke-width="2.2" fill="none" filter="url(#wob1)">
                {/* Attention */}
                <rect x="40" y="100" width="220" height="50" rx="6" fill="var(--wash-b)"/>
                {/* Interest */}
                <rect x="60" y="180" width="180" height="50" rx="6" fill="var(--wash-a)"/>
                {/* Action */}
                <rect x="80" y="260" width="140" height="50" rx="6" fill="var(--wash-c)"/>
                
                {/* Connector Arrows */}
                <path d="M 150 150 v 30" marker-end="url(#arr2)"/>
                <path d="M 150 230 v 30" marker-end="url(#arr2)"/>
              </g>

              {/* Slide text details */}
              <g font-family="Patrick Hand, cursive" font-size="14" fill="var(--ink)" stroke="none">
                <text x="150" y="130" text-anchor="middle" font-weight="bold">1. ATTENTION (Bold Hook)</text>
                <text x="150" y="210" text-anchor="middle" font-weight="bold">2. INTEREST (The Secret)</text>
                <text x="150" y="290" text-anchor="middle" font-weight="bold">3. ACTION (Join Us)</text>
                
                {/* Annotations */}
                <g transform="rotate(-8 30 110)">
                  <text x="12" y="105" font-size="11" fill="var(--paint-b)">"Must pop!"</text>
                </g>
                <g transform="rotate(6 220 280)">
                  <text x="210" y="275" font-size="11" fill="var(--paint-c)">"Ask a question"</text>
                </g>

                {/* Corner Branding Watermark */}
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
