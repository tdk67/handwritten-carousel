# Handwritten Carousel Genius (CarouselGen)

LinkedIn creators and educators struggle to turn dense posts into engaging, hand-drawn whiteboard carousels without hours of manual sketching or illegible AI-generated text. **CarouselGen** is a client-side React web app (and Open Agentic Web Profile 0.3 site) built by [Tamas Deak](https://tdeak67.com) that converts posts and screenshots into 7–9 slide whiteboard storyboards, runs a 3-attempt Vision Spelling QA loop, and exports LinkedIn-ready 3:4 PDFs using your own OpenRouter key.

![CI](https://img.shields.io/github/actions/workflow/status/tdk67/handwritten-carousel/ci.yml?branch=main&label=CI)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Open Agentic Web](https://img.shields.io/badge/Open%20Agentic%20Web-Profile%200.3-teal.svg)

---

## Design & Architecture

CarouselGen separates the UI, stateful carousel orchestration, OpenRouter API adapter, and Open Agentic Web runtime so both human visitors and AI agents drive the exact same domain logic:

```mermaid
flowchart TD
  User["Human Visitor"] --> App["React UI - App.tsx"]
  Agent["In-Page Agent"] --> Runtime["Neuro SAN Runtime"]
  ExtAgent["External Agent"] --> Bridge["Action Bridge"]
  Runtime -->|"onActionConfirm"| SiteActions["Site Actions"]
  SiteActions --> BridgeHook["Agent Bridge Hook"]
  App --> Hook["useCarousel Hook"]
  BridgeHook --> Hook
  Hook -->|"Plan / Image / QA"| Client["OpenRouter Client"]
  Hook -->|"Lazy Export"| PDF["jsPDF Exporter"]
  App -->|"Local Secrets"| IDB["IndexedDB Store"]
  Bridge -->|"Headless"| BridgeStore["Bridge Store"]
  Client -->|"HTTPS + BYOK"| OpenRouter["OpenRouter API"]
  BridgeStore -->|"HTTPS + BYOK"| OpenRouter
```

### Component Map

| Component | Responsibility | Source |
|---|---|---|
| **UI & Accessible Dialogs** | Landing page, controlled input form, editable slide cards & QA badges, transactional Settings modal, and Agent Assistant drawer | [`App.tsx`](./App.tsx), [`components/`](./components) |
| **Carousel Orchestration** | Lifted state, `AbortController` set cancellation, partial/full PDF export, and error banner state | [`services/useCarousel.ts`](./services/useCarousel.ts) |
| **OpenRouter Adapter** | `{ slides }` schema validation, client UUIDs, `/images` (`3:4`) + `/images/models` check, 3-attempt Vision QA, timeouts & backoff | [`services/openRouterClient.ts`](./services/openRouterClient.ts) |
| **Configuration & Storage** | Fail-fast typed config and browser-local IndexedDB secret store (with *Forget Stored Key*) | [`config.json`](./config.json), [`config.ts`](./config.ts), [`keyStore.ts`](./keyStore.ts) |
| **Open Agentic Web** | HOCON network, compiled network JSON, in-page actions, cross-origin bridge, and Vercel CSP/CORS headers | [`agentic/`](./agentic), [`public/`](./public), [`vercel.json`](./vercel.json) |

### BYOK Threat Model
- OpenRouter API keys and model selections are stored strictly in browser-local `IndexedDB` (`CarouselGenStore`) and can be deleted anytime via **Settings → Forget Stored Key**.
- Keys are never sent to static hosting, never logged, never returned by `get_capabilities`, and never placed in agent prompts.
- [`vercel.json`](./vercel.json) enforces `script-src 'self'` CSP on app pages while allowing CORS and `frame-ancestors *` on `/bridge/*`.

---

## How to Install

### Prerequisites
- **Node.js 22+** and **npm**
- An **OpenRouter API key** (configured in the browser UI; no server `.env` file is required)

### Local Setup

```bash
git clone https://github.com/tdk67/handwritten-carousel.git
cd handwritten-carousel
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## How to Use

### 1. Human UI Workflow
1. Click **Connect OpenRouter** in the top bar, enter your OpenRouter API key, and optionally click **Validate Setup** (verifies your key, text/QA model, and `/images/models` image model).
2. Paste your LinkedIn post text, optionally attach PNG/JPEG/WebP screenshots (up to 5 MB each), and add your initials/website branding.
3. Click **Plan Carousel Slides** to generate a validated 7–9 slide storyboard.
4. Refine any slide's **Whiteboard Prompt** or **Spelling Check Targets**, then click **Sketch Whiteboard** (or **Sketch All Pending Slides**).
5. Review each slide's QA badge (`Spelling QA Passed`, `QA Issues`, or `QA Skipped`) and click **Download Compiled PDF** (supports partial or full export).

### 2. In-Page Agent & Open Agentic Web Endpoints
Click **Agent Assistant** (bottom-right) to drive the workspace in natural language. Costly actions (`plan_carousel`, `generate_slide`, `generate_all_slides`) prompt for explicit confirmation (`onActionConfirm`) before spending OpenRouter credits.

| Endpoint | Purpose |
|---|---|
| `/agent-manifest.json` | Profile 0.3 manifest declaring the `carouselgen` network and `site-actions.js` |
| `/carouselgen.network.json` | Compiled two-agent Neuro SAN network (`carousel_concierge` → `storyboard_specialist`) |
| `/site-actions.js` | In-page actions (`get_app_state`, `set_carousel_inputs`, `plan_carousel`, `update_slide_prompt`, `generate_slide`, `generate_all_slides`, `cancel_generation`, `export_pdf`, `navigate_to_section`) |
| `/bridge/action-bridge.html` | Cross-origin iframe bridge exposing `get_capabilities` and consent-gated `plan_carousel` / `generate_slide_image` |
| `/llms.txt` & `/privacy.html` | Machine-readable site summary and client-side privacy policy |

### 3. Testing, Linting & Configuration
All operational defaults (OpenRouter base URL, default models, `7–9` slide bounds, `3` QA attempts, timeouts, and PDF dimensions) live in [`config.json`](./config.json) and are validated at startup by [`config.ts`](./config.ts).

```bash
npm test               # Run Vitest unit & jsdom component tests (11 tests)
npm run check:network  # Verify agentic/carouselgen.hocon matches public/carouselgen.network.json
npm run lint           # TypeScript type-check (tsc --noEmit)
npm run build          # Run check:network + production Vite build into dist/
npm run build:network  # Recompile public/carouselgen.network.json after editing agentic/carouselgen.hocon
```

---

## TODO / Roadmap

- [ ] **Combined `frontend-slides` + `CarouselGen` Skill (`whiteboard-deck`)**: Chain `CarouselGen`'s spelling-verified handwritten diagrams with `frontend-slides` `1920×1080` animated HTML presentations.
- [ ] **HTML-to-PDF Export**: Convert combined HTML slide decks into multi-page PDFs so every workflow produces a LinkedIn-ready PDF.
- [ ] **Per-Slide PNG Export & Aspect Ratio Selector**: Add individual PNG downloads and selectable `3:4` vs. `16:9` / `4:3` aspect ratios in [`config.json`](./config.json).
- [ ] **Post-Deploy Smoke Check**: Verify live `https://handwritten-carousel.vercel.app` agentic endpoints and CSP/CORS headers in CI after deployment.

---

## Further Documentation & License

- [TODO.md](./TODO.md) — Planned combined HTML-to-PDF presentation workflow
- [PRD.md](./PRD.md) — Original v1 product specification (historical baseline)
- [vercel.json](./vercel.json) — Production CSP, CORS, and bridge framing headers
- **License:** MIT
