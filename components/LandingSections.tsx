import React from 'react';
import { appConfig } from '../config';

export const HeroAndExplainer: React.FC = () => {
  const slideRangeDash = `${appConfig.carousel.minSlides}–${appConfig.carousel.maxSlides}`;
  const slideRangeAscii = `${appConfig.carousel.minSlides}-${appConfig.carousel.maxSlides}`;
  const maxQa = appConfig.carousel.maxQaAttempts;
  const aspectRatio = appConfig.carousel.imageAspectRatio;

  return (
    <header className="wrap py-8 text-center">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-4xl sm:text-6xl font-extrabold mb-6 leading-[1.1] tracking-tight rotate-[-0.4deg]">
          Turn LinkedIn Posts into{' '}
          <span className="relative inline-block px-2 bg-[var(--wash-a)] border-b-4 border-[var(--paint-a)] rounded-sm">
            Whiteboard
          </span>{' '}
          Carousels
        </h1>
        <p className="text-lg sm:text-xl text-[var(--ink-soft)] mb-8 max-w-2xl mx-auto font-medium">
          Automatically structure text or screenshots into {slideRangeDash} hand-drawn slides, self-correct spelling with AI Vision QA, and export to PDF.
        </p>

      <div className="flex flex-wrap justify-center gap-4">
        <a href="#workspace" className="btn-handwritten">
          Start Generating Free
        </a>
        <a href="#how-it-works" className="btn-handwritten secondary">
          See How It Works
        </a>
      </div>
      <span className="hand text-sm text-[var(--ink-soft)] mt-3 block">
        — Bring your own OpenRouter key, saved locally in your browser
      </span>
    </div>

    {/* ================= EXPLAINER SVG ================= */}
    <div className="mt-12 max-w-4xl mx-auto overflow-visible">
      <svg
        className="w-full h-auto drop-shadow-md"
        viewBox="0 0 1000 600"
        role="img"
        aria-label="Illustration showing how CarouselGen transforms LinkedIn posts into 4 steps: input, AI plan, sketch with QA, and PDF export."
      >
        {/* Subtle Paper Background */}
        <rect x="20" y="10" width="960" height="560" rx="18" fill="white" fillOpacity="0.4" stroke="var(--ink)" strokeWidth="2.5" filter="url(#wob1)" />

        {/* Whiteboard Stand / Tray */}
        <g filter="url(#wob2)">
          <rect x="40" y="565" width="920" height="14" rx="4" fill="var(--paint-a)" stroke="var(--ink)" strokeWidth="2.5" />
          <rect x="400" y="567" width="40" height="10" rx="2" fill="var(--paint-b)" />
          <rect x="445" y="567" width="40" height="10" rx="2" fill="var(--paint-c)" />
          <rect x="520" y="567" width="36" height="12" rx="2" fill="var(--paper-card)" />
          <rect x="520" y="575" width="36" height="4" fill="var(--ink)" />
        </g>

        {/* Board Title */}
        <g filter="url(#wob1)">
          <rect x="260" y="32" width="480" height="48" fill="var(--wash-a)" rx="10" />
          <text x="500" y="65" fontFamily="Shantell Sans, Kalam" fontSize="28" fontWeight="800" fill="var(--ink)" textAnchor="middle">
            HOW CAROUSELGEN WORKS
          </text>
          <path d="M 280 88 Q 500 95 720 88" fill="none" stroke="var(--ink)" strokeWidth="2.5" />
          <path d="M 310 93 Q 500 98 690 93" fill="none" stroke="var(--ink)" strokeWidth="1.8" opacity="0.6" />
        </g>

        {/* Step 1: Input Post */}
        <g filter="url(#wob2)">
          <rect x="60" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="3" />
          <rect x="80" y="170" width="150" height="28" fill="var(--wash-b)" rx="4" opacity="0.5" />
          <text x="155" y="190" fontFamily="Shantell Sans, Kalam" fontSize="16" fontWeight="700" fill="var(--ink)" textAnchor="middle">1. INPUT POST</text>

          <rect x="90" y="225" width="130" height="130" rx="4" fill="white" stroke="var(--ink)" strokeWidth="2" />
          <line x1="90" y1="245" x2="220" y2="245" stroke="var(--ink)" strokeWidth="2.2" />
          <line x1="105" y1="265" x2="205" y2="265" stroke="var(--ink)" strokeWidth="1.8" strokeDasharray="100 100" opacity="0.7" />
          <line x1="105" y1="285" x2="190" y2="285" stroke="var(--ink)" strokeWidth="1.8" strokeDasharray="100 100" opacity="0.7" />
          <line x1="105" y1="305" x2="205" y2="305" stroke="var(--ink)" strokeWidth="1.8" strokeDasharray="100 100" opacity="0.7" />
          <line x1="105" y1="325" x2="175" y2="325" stroke="var(--ink)" strokeWidth="1.8" strokeDasharray="100 100" opacity="0.7" />
          <circle cx="195" cy="325" r="14" fill="var(--paint-a)" fillOpacity="0.3" stroke="var(--paint-a)" strokeWidth="1.8" strokeDasharray="3 2" />
          <path d="M190 325 h10 M195 320 v10" stroke="var(--ink)" strokeWidth="2" />

          <text x="155" y="390" fontFamily="Nunito" fontSize="13" fill="var(--ink-soft)" textAnchor="middle">
            <tspan x="155" dy="0">Paste your raw post</tspan>
            <tspan x="155" dy="18">text or drop in data</tspan>
            <tspan x="155" dy="18">concept screenshots</tspan>
          </text>
        </g>

        <path d="M 260 320 Q 275 305 290 320" fill="none" stroke="var(--paint-a)" strokeWidth="3.5" markerEnd="url(#arr2)" filter="url(#wob1)" />

        {/* Step 2: AI Plan & Storyboard */}
        <g filter="url(#wob1)">
          <rect x="290" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="3" />
          <rect x="310" y="170" width="150" height="28" fill="var(--wash-a)" rx="4" opacity="0.5" />
          <text x="385" y="190" fontFamily="Shantell Sans, Kalam" fontSize="16" fontWeight="700" fill="var(--ink)" textAnchor="middle">2. AI PLAN</text>

          <g transform="translate(315, 230)" stroke="var(--ink)" strokeWidth="2" fill="white">
            <rect x="15" y="-10" width="100" height="90" rx="4" transform="rotate(-6 50 45)" fill="var(--paper)" />
            <rect x="8" y="-4" width="100" height="90" rx="4" transform="rotate(4 50 45)" fill="var(--paper)" />
            <rect x="0" y="5" width="100" height="90" rx="4" fill="white" filter="url(#wob3)" />
            <text x="50" y="32" fontFamily="Patrick Hand, cursive" fontSize="15" fontWeight="700" fill="var(--ink)" textAnchor="middle" stroke="none">Slide Flow</text>
            <line x1="15" y1="46" x2="85" y2="46" stroke="var(--paint-a)" strokeWidth="2" />
            <line x1="15" y1="58" x2="70" y2="58" stroke="var(--paint-a)" strokeWidth="2" />
            <circle cx="50" cy="78" r="6" fill="var(--paint-b)" stroke="var(--ink)" strokeWidth="1.5" />
          </g>

          <text x="385" y="390" fontFamily="Nunito" fontSize="13" fill="var(--ink-soft)" textAnchor="middle">
            <tspan x="385" dy="0">Vision-capable LLM</tspan>
            <tspan x="385" dy="18">structures a clean</tspan>
            <tspan x="385" dy="18">{slideRangeAscii} slide sequence</tspan>
            <tspan x="385" dy="18">and diagram ideas</tspan>
          </text>
        </g>

        <path d="M 490 320 Q 505 335 520 320" fill="none" stroke="var(--paint-b)" strokeWidth="3.5" markerEnd="url(#arr2)" filter="url(#wob2)" />

        {/* Step 3: Vision QA Checker */}
        <g filter="url(#wob3)">
          <rect x="520" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="3" />
          <rect x="540" y="170" width="150" height="28" fill="var(--wash-c)" rx="4" opacity="0.5" />
          <text x="615" y="190" fontFamily="Shantell Sans, Kalam" fontSize="16" fontWeight="700" fill="var(--ink)" textAnchor="middle">3. SKETCH &amp; QA</text>

          <g transform="translate(545, 220)" stroke="var(--ink)" strokeWidth="2" fill="none">
            <rect x="5" y="10" width="110" height="85" rx="3" fill="white" />
            <circle cx="60" cy="48" r="16" fill="var(--wash-c)" stroke="var(--ink)" strokeWidth="1.8" />
            <line x1="60" y1="48" x2="60" y2="28" stroke="var(--paint-b)" strokeWidth="1.8" />
            <line x1="60" y1="48" x2="72" y2="58" stroke="var(--paint-b)" strokeWidth="1.8" />

            <path d="M 35 110 Q 60 90 85 110 Q 60 120 35 110 Z" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="2" filter="url(#wob2)" />
            <circle cx="60" cy="107" r="5.5" fill="var(--paint-a)" stroke="var(--ink)" strokeWidth="1.5" />
            <circle cx="62" cy="105" r="1.5" fill="white" stroke="none" />
            <line x1="50" y1="90" x2="55" y2="100" stroke="var(--paint-c)" strokeWidth="1.5" strokeDasharray="2 2" opacity="0.6" />
            <line x1="70" y1="90" x2="65" y2="100" stroke="var(--paint-c)" strokeWidth="1.5" strokeDasharray="2 2" opacity="0.6" />
          </g>

          <path d="M 685 240 Q 705 210 655 212" fill="none" stroke="var(--paint-b)" strokeWidth="2" markerEnd="url(#arr2)" />
          <text x="685" y="210" fontFamily="Patrick Hand, cursive" fontSize="12" fill="var(--paint-b)" textAnchor="middle" fontWeight="700">Typo? Re-draw!</text>

          <text x="615" y="390" fontFamily="Nunito" fontSize="13" fill="var(--ink-soft)" textAnchor="middle">
            <tspan x="615" dy="0">Vision spelling QA</tspan>
            <tspan x="615" dy="18">verifies every pass</tspan>
            <tspan x="615" dy="18">and re-sketches up</tspan>
            <tspan x="615" dy="18">to {maxQa} total attempts</tspan>
          </text>
        </g>

        <path d="M 720 320 Q 735 305 750 320" fill="none" stroke="var(--paint-c)" strokeWidth="3.5" markerEnd="url(#arr2)" filter="url(#wob3)" />

        {/* Step 4: Export to PDF */}
        <g filter="url(#wob2)">
          <rect x="750" y="150" width="190" height="340" rx="8" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="3" />
          <rect x="770" y="170" width="150" height="28" fill="var(--wash-a)" rx="4" opacity="0.5" />
          <text x="845" y="190" fontFamily="Shantell Sans, Kalam" fontSize="16" fontWeight="700" fill="var(--ink)" textAnchor="middle">4. EXPORT PDF</text>

          <g transform="translate(785, 235)" stroke="var(--ink)" strokeWidth="2" fill="white">
            <rect x="12" y="-12" width="76" height="100" rx="3" fill="var(--paper)" transform="rotate(-6 50 50)" />
            <rect x="5" y="-5" width="76" height="100" rx="3" fill="var(--paper)" transform="rotate(3 50 50)" />
            <rect x="0" y="0" width="76" height="100" rx="3" fill="white" filter="url(#wob1)" />

            <rect x="10" y="70" width="24" height="16" rx="2" fill="var(--paint-b)" stroke="var(--ink)" strokeWidth="1.8" />
            <text x="22" y="82" fontFamily="Shantell Sans, cursive" fontSize="9" fontWeight="700" fill="var(--ink)" textAnchor="middle" stroke="none">PDF</text>

            <g stroke="var(--paint-c)" strokeWidth="4.5" strokeLinecap="round" fill="none">
              <line x1="52" y1="20" x2="52" y2="55" />
              <path d="M42 45 L52 55 L62 45" />
            </g>
          </g>

          <text x="845" y="390" fontFamily="Nunito" fontSize="13" fill="var(--ink-soft)" textAnchor="middle">
            <tspan x="845" dy="0">Downloads a compiled</tspan>
            <tspan x="845" dy="18">PDF in {aspectRatio} aspect</tspan>
            <tspan x="845" dy="18">ratio ready to upload</tspan>
            <tspan x="845" dy="18">straight to LinkedIn</tspan>
          </text>
        </g>

        <g fontFamily="Patrick Hand, cursive" fontSize="16" fill="var(--ink)" opacity="0.7" transform="translate(800, 520)">
          <text x="0" y="0">Custom attribution:</text>
          <text x="0" y="18" fontWeight="700">Your Name / Domain</text>
          <path d="M -15 8 Q -5 14 5 10" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
        </g>

        <defs>
          <marker id="arr2" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M1 1 L7 4 L1 7" fill="none" stroke="var(--ink)" strokeWidth="1.6" />
          </marker>
        </defs>
      </svg>
    </div>
  </header>
  );
};

export const HowItWorksAndFeatures: React.FC = () => {
  const slideRangeDash = `${appConfig.carousel.minSlides}–${appConfig.carousel.maxSlides}`;
  const maxQa = appConfig.carousel.maxQaAttempts;
  const aspectRatio = appConfig.carousel.imageAspectRatio;

  return (
  <>
    <svg className="divider" viewBox="0 0 560 22" preserveAspectRatio="none" aria-hidden="true">
      <path d="M6 12 Q 76 4 146 12 T 286 12 T 426 12 T 554 11" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" opacity="0.5" filter="url(#wob2)" />
    </svg>

    <section id="how-it-works" className="py-12">
      <div className="wrap">
        <span className="hand block text-center text-lg text-[var(--ink-soft)] mb-2 rotate-[-1.4deg]">zero design skills required</span>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-center mb-12 rotate-[-0.5deg]">Three Small Steps</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative">
          <div className="text-center relative px-4 flex flex-col items-center">
            <svg className="w-40 h-32 mb-4" viewBox="0 0 160 130" aria-hidden="true">
              <g filter="url(#wob2)">
                <rect x="48" y="30" width="64" height="80" rx="3" fill="var(--wash-a)" stroke="var(--ink)" strokeWidth="3" />
                <line x1="58" y1="46" x2="102" y2="46" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
                <line x1="58" y1="58" x2="94" y2="58" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
                <line x1="58" y1="70" x2="102" y2="70" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
                <line x1="58" y1="82" x2="90" y2="82" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
                <line x1="58" y1="94" x2="102" y2="94" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
                <path d="M116 26 L124 38 L114 44 Z" fill="var(--paint-b)" stroke="var(--ink)" strokeWidth="1.8" />
                <line x1="108" y1="50" x2="116" y2="38" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>
            </svg>
            <span className="hand inline-block border-2 border-solid border-current rounded-full w-10 h-10 leading-9 font-bold bg-[var(--wash-b)] text-lg mb-4 rotate-[-3deg]">1</span>
            <h3 className="text-xl font-bold mb-2">Drop in your post</h3>
            <p className="text-[var(--ink-soft)] text-sm">Paste standard LinkedIn text or upload charts/concept screenshots.</p>
          </div>

          <div className="text-center relative px-4 flex flex-col items-center">
            <svg className="w-40 h-32 mb-4" viewBox="0 0 160 130" aria-hidden="true">
              <g filter="url(#wob3)">
                <line x1="50" y1="90" x2="40" y2="120" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
                <line x1="110" y1="90" x2="120" y2="120" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
                <line x1="80" y1="30" x2="80" y2="115" stroke="var(--ink)" strokeWidth="3.2" strokeLinecap="round" opacity="0.6" />
                <rect x="42" y="30" width="76" height="60" rx="4" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="3" />
                <circle cx="70" cy="55" r="14" fill="var(--wash-b)" stroke="var(--ink)" strokeWidth="2.2" />
                <line x1="84" y1="55" x2="98" y2="55" stroke="var(--ink)" strokeWidth="2" markerEnd="url(#arr2)" />
                <circle cx="102" cy="55" r="4" fill="var(--paint-c)" />
                <path d="M70 75 Q 80 82 92 78" stroke="var(--ink)" strokeDasharray="2 3" strokeWidth="1.8" fill="none" />
              </g>
            </svg>
            <span className="hand inline-block border-2 border-solid border-current rounded-full w-10 h-10 leading-9 font-bold bg-[var(--wash-b)] text-lg mb-4 rotate-[2deg]">2</span>
            <h3 className="text-xl font-bold mb-2">Machine Scribbles</h3>
            <p className="text-[var(--ink-soft)] text-sm">AI outlines a slide flow, designs whiteboard diagrams, and checks spelling automatically.</p>
          </div>

          <div className="text-center relative px-4 flex flex-col items-center">
            <svg className="w-40 h-32 mb-4" viewBox="0 0 160 130" aria-hidden="true">
              <g filter="url(#wob1)">
                <rect x="52" y="26" width="60" height="74" rx="3" fill="var(--wash-a)" stroke="var(--ink)" strokeWidth="2" transform="rotate(-6 82 63)" />
                <rect x="48" y="32" width="60" height="74" rx="3" fill="var(--paper-card)" stroke="var(--ink)" strokeWidth="3" />
                <rect x="58" y="72" width="24" height="14" rx="1.5" fill="var(--paint-b)" stroke="var(--ink)" strokeWidth="2" />
                <text x="61" y="82" fontFamily="Shantell Sans, Kalam" fontSize="9" fontWeight="700" fill="var(--ink)">PDF</text>
                <g stroke="var(--paint-c)" strokeWidth="4" strokeLinecap="round" fill="none">
                  <line x1="90" y1="46" x2="90" y2="76" />
                  <path d="M82 68 l8 8 l8 -8" />
                </g>
              </g>
            </svg>
            <span className="hand inline-block border-2 border-solid border-current rounded-full w-10 h-10 leading-9 font-bold bg-[var(--wash-b)] text-lg mb-4 rotate-[-1deg]">3</span>
            <h3 className="text-xl font-bold mb-2">Export to PDF</h3>
            <p className="text-[var(--ink-soft)] text-sm">Download your compiled slide documents, ready for high-performing LinkedIn posts.</p>
          </div>
        </div>
      </div>
    </section>

    <svg className="divider" viewBox="0 0 560 22" preserveAspectRatio="none" aria-hidden="true">
      <path d="M6 10 Q 76 18 146 10 T 286 10 T 426 10 T 554 11" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" opacity="0.5" filter="url(#wob3)" />
    </svg>

    <section id="features" className="py-12">
      <div className="wrap">
        <span className="hand block text-center text-lg text-[var(--ink-soft)] mb-2 rotate-[-1.2deg]">everything the contraption handles</span>
        <h2 className="text-3xl sm:text-5xl font-extrabold text-center mb-12 rotate-[-0.3deg]">Slide-Gen Talents</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div className="card-handwritten">
            <span className="tape"></span>
            <h3 className="text-lg font-bold mb-2 mt-2">AI Slide Breakdown</h3>
            <p className="text-[var(--ink-soft)] text-xs">Converts long posts into structured, narrative whiteboard outline flows of {slideRangeDash} slides.</p>
          </div>

          <div className="card-handwritten">
            <span className="tape"></span>
            <h3 className="text-lg font-bold mb-2 mt-2">Self-Correction QA</h3>
            <p className="text-[var(--ink-soft)] text-xs">Verifies whiteboard labels with Vision QA on every pass, self-correcting up to {maxQa} attempts.</p>
          </div>

          <div className="card-handwritten">
            <span className="tape"></span>
            <h3 className="text-lg font-bold mb-2 mt-2">Handwritten Branding</h3>
            <p className="text-[var(--ink-soft)] text-xs">Injects your chosen initials and website domain neatly into the corners of the whiteboard canvas.</p>
          </div>

          <div className="card-handwritten">
            <span className="tape"></span>
            <h3 className="text-lg font-bold mb-2 mt-2">LinkedIn Optimized</h3>
            <p className="text-[var(--ink-soft)] text-xs">Downloads a document PDF formatted in {aspectRatio} aspect ratio to maximize mobile feed engagement.</p>
          </div>
        </div>
      </div>
    </section>

    <svg className="divider" viewBox="0 0 560 22" preserveAspectRatio="none" aria-hidden="true">
      <path d="M6 12 Q 76 4 146 12 T 286 12 T 426 12 T 554 11" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" opacity="0.5" filter="url(#wob1)" />
    </svg>

    <section className="py-12 bg-[var(--wash-a)] border-t-2 border-b-2 border-solid border-current">
      <div className="wrap text-center">
        <span className="hand text-lg text-[var(--ink-soft)] mb-2 block rotate-[-1.5deg]">previewing the drawing boards</span>
        <h2 className="text-3xl sm:text-5xl font-extrabold mb-10">Hand-Drawn Previews</h2>

        <div className="polaroid-frame">
          <svg className="w-full h-auto bg-white border-b-2 border-solid border-current" viewBox="0 0 300 400" role="img" aria-label="Sample polaroid whiteboard illustration">
            <rect x="10" y="10" width="280" height="380" fill="none" stroke="var(--ink)" strokeWidth="3" filter="url(#wob2)" />

            <g fontFamily="Shantell Sans, cursive" fill="var(--ink)">
              <text x="150" y="60" fontSize="20" fontWeight="700" textAnchor="middle" transform="rotate(-1.5 150 60)">The Hook Formula</text>
              <path d="M 50 72 Q 150 76 250 72" fill="none" stroke="var(--ink)" strokeWidth="2" />
            </g>

            <g stroke="var(--ink)" strokeWidth="2.2" fill="none" filter="url(#wob1)">
              <rect x="40" y="100" width="220" height="50" rx="6" fill="var(--wash-b)" />
              <rect x="60" y="180" width="180" height="50" rx="6" fill="var(--wash-a)" />
              <rect x="80" y="260" width="140" height="50" rx="6" fill="var(--wash-c)" />
              <path d="M 150 150 v 30" markerEnd="url(#arr2)" />
              <path d="M 150 230 v 30" markerEnd="url(#arr2)" />
            </g>

            <g fontFamily="Patrick Hand, cursive" fontSize="14" fill="var(--ink)" stroke="none">
              <text x="150" y="130" textAnchor="middle" fontWeight="700">1. ATTENTION (Bold Hook)</text>
              <text x="150" y="210" textAnchor="middle" fontWeight="700">2. INTEREST (The Secret)</text>
              <text x="150" y="290" textAnchor="middle" fontWeight="700">3. ACTION (Join Us)</text>

              <g transform="rotate(-8 30 110)">
                <text x="12" y="105" fontSize="11" fill="var(--paint-b)">&quot;Must pop!&quot;</text>
              </g>
              <g transform="rotate(6 220 280)">
                <text x="210" y="275" fontSize="11" fill="var(--paint-c)">&quot;Ask a question&quot;</text>
              </g>

              <text x="260" y="370" fontSize="10" fontWeight="700" textAnchor="end" opacity="0.65">YOUR BRAND</text>
            </g>
          </svg>
          <div className="pt-4 text-left">
            <div className="font-bold text-sm">Sample Carousel Slide #1</div>
            <div className="hand text-xs text-[var(--ink-soft)]">Generated with marker-style layouts &amp; Vision QA</div>
          </div>
        </div>
      </div>
    </section>
  </>
  );
};

export const SiteFooter: React.FC = () => (
  <footer className="bg-[var(--wash-a)] border-t-2 border-solid border-current mt-12 py-10 text-center">
    <div className="wrap flex flex-col items-center gap-4">
      <svg className="w-full max-w-sm h-12 text-current opacity-40 mb-2" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M 0 40 L 0 30 L 15 30 L 15 20 L 30 20 L 30 40 L 45 40 L 45 15 L 65 15 L 65 40 L 80 40 L 80 25 L 110 25 L 110 40 L 130 40 L 130 10 L 150 10 L 150 40 L 170 40 L 170 30 L 195 30 L 195 40 L 220 40 L 220 20 L 245 20 L 245 40 L 265 40 L 265 15 L 285 15 L 285 40 L 300 40"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinecap="round"
          filter="url(#wob1)"
        />
      </svg>
      <p className="text-xs text-[var(--ink-soft)] max-w-xl">
        Built by{' '}
        <a href="https://tdeak67.com" target="_blank" rel="noreferrer" className="font-bold underline">
          Tamas Deak
        </a>{' '}
        · Open Agentic Web (Profile 0.3) · Client-side BYOK via OpenRouter
      </p>
      <div className="flex flex-wrap justify-center gap-6">
        <a className="hand font-bold text-lg text-[var(--ink)] hover:underline" href="/privacy.html">
          privacy
        </a>
        <a className="hand font-bold text-lg text-[var(--ink)] hover:underline" href="/agent-manifest.json">
          agent manifest
        </a>
        <a
          className="hand font-bold text-lg text-[var(--ink)] hover:underline"
          href="https://github.com/tdk67/handwritten-carousel"
          target="_blank"
          rel="noreferrer"
        >
          github
        </a>
        <a className="hand font-bold text-lg text-[var(--ink)] hover:underline" href={`mailto:${appConfig.contactEmail}`}>
          contact
        </a>
      </div>
      <span className="hand text-sm text-[var(--ink-soft)] mt-2">
        © {new Date().getFullYear()} CarouselGen. Hand-scribbled with AI.
      </span>
    </div>
  </footer>
);
