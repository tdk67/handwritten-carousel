# Handwritten Carousel Genius (CarouselGen)

LinkedIn creators and educators struggle to turn dense posts into engaging, hand-drawn whiteboard carousels without hours of manual sketching or illegible AI-generated text. **CarouselGen** is a client-side React web app (and Open Agentic Web Profile 0.3 site) built by [Tamas Deak](https://tdeak67.com) that converts posts and screenshots into 7–9 slide whiteboard storyboards, runs a 3-attempt Vision Spelling QA loop, and exports LinkedIn-ready 3:4 PDFs using your own OpenRouter key.

![CI](https://img.shields.io/github/actions/workflow/status/tdk67/handwritten-carousel/ci.yml?branch=main&label=CI)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Open Agentic Web](https://img.shields.io/badge/Open%20Agentic%20Web-Profile%200.3-teal.svg)

---

## Design & Architecture

CarouselGen separates the UI, stateful carousel orchestration, OpenRouter provider port/adapter, and Open Agentic Web runtime so both human visitors and cross-origin/in-page agents execute the exact same domain logic, validation, Vision QA, and timeouts:

```mermaid
flowchart TD
  User["Human Visitor"] --> App["React UI - App.tsx"]
  Agent["In-Page Agent"] --> Runtime["Neuro SAN Runtime"]
  ExtAgent["External Agent"] --> Bridge["Action Bridge"]
  Runtime -->|"onActionConfirm"| SiteActions["Site Actions"]
  SiteActions --> BridgeHook["Agent Bridge Hook"]
  App --> Hook["useCarousel Hook"]
  BridgeHook --> Hook
  Hook -->|"CarouselProviderPort"| Client["OpenRouter Client"]
  Hook -->|"Lazy Export"| PDF["jsPDF Exporter"]
  App -->|"Local Secrets"| IDB["IndexedDB Store"]
  Bridge -->|"Compiled Store"| BridgeStore["public/carousel-bridge-store.js"]
  BridgeStore --> Client
  BridgeStore --> IDB
  Client -->|"HTTPS + BYOK"| OpenRouter["OpenRouter API"]
```

### Component Map

| Component | Responsibility | Source |
|---|---|---|
| **UI & Accessible Dialogs** | Landing page, controlled input form, editable slide cards & QA badges, transactional Settings modal, safe Markdown/CRUSE Agent drawer | [`App.tsx`](./App.tsx), [`components/`](./components) |
| **Carousel Orchestration** | Lifted state, per-slide concurrency guard, `AbortController` set cancellation, partial/full PDF export, and error banner state | [`services/useCarousel.ts`](./services/useCarousel.ts) |
| **Provider Port & OpenRouter Adapter** | Hexagonal `CarouselProviderPort`, `{ slides }` schema validation, client UUIDs, `/images` (`3:4`) + `/images/models` check, 3-attempt Vision QA, timeouts & `429`-only image retry | [`services/providerPort.ts`](./services/providerPort.ts), [`services/openRouterClient.ts`](./services/openRouterClient.ts) |
| **Unified Bridge Store** | TypeScript headless bridge compiled via Vite into `public/carousel-bridge-store.js` so bridge actions share `config.json`, `keyStore`, validation, and Vision QA | [`services/carouselBridgeStore.ts`](./services/carouselBridgeStore.ts), [`scripts/build-bridge.mjs`](./scripts/build-bridge.mjs) |
| **Configuration & Storage** | Fail-fast typed config, cached IndexedDB secret store (with *Forget Stored Key*), and self-hosted `@fontsource` fonts | [`config.json`](./config.json), [`config.ts`](./config.ts), [`keyStore.ts`](./keyStore.ts) |
| **Open Agentic Web** | HOCON network, compiled network JSON, in-page actions, cross-origin bridge, and Vercel strict CSP/CORS headers | [`agentic/`](./agentic), [`public/`](./public), [`vercel.json`](./vercel.json) |

### BYOK Threat Model
- OpenRouter API keys and model selections are stored strictly in browser-local `IndexedDB` (`CarouselGenStore`) and can be deleted anytime via **Settings → Forget Stored Key**.
- Keys are never sent to static hosting, never logged, never returned by `get_capabilities`, and never placed in agent prompts.
- Display fonts (`Nunito`, `Shantell Sans`, `Patrick Hand`, `Kalam`) are self-hosted via `@fontsource/*` (`latin` subsets) with zero external font requests; [`vercel.json`](./vercel.json) enforces `script-src 'self'` and `font-src 'self'` CSP on app pages while allowing CORS and `frame-ancestors *` on `/bridge/*`.

---

## How to Install

### Prerequisites
- **Node.js 22+** and **npm**
- An **OpenRouter API key** (configured in the browser UI; `.env` is only needed if you run the optional local `npm run smoke:live` script — see [`.env.example`](./.env.example))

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
Click **Agent Assistant** (bottom-right) to drive the workspace in natural language. Costly actions (`plan_carousel`, `generate_slide`, `generate_all_slides`) prompt for explicit confirmation (`onActionConfirm`) showing the action name, description, origin, arguments, and estimated OpenRouter call count before spending credits.

| Endpoint | Purpose |
|---|---|
| `/agent-manifest.json` | Profile 0.3 manifest declaring the `carouselgen` network and `site-actions.js` |
| `/carouselgen.network.json` | Compiled two-agent Neuro SAN network (`carousel_concierge` → `storyboard_specialist`) |
| `/site-actions.js` | In-page actions (`get_app_state`, `set_carousel_inputs`, `plan_carousel`, `update_slide_prompt`, `generate_slide`, `generate_all_slides`, `cancel_generation`, `export_pdf`, `navigate_to_section`) |
| `/bridge/action-bridge.html` | Cross-origin iframe bridge exposing `get_capabilities` and consent-gated `plan_carousel` / `generate_slide_image` |
| `/llms.txt` & `/privacy.html` | Machine-readable site summary and client-side privacy policy |

### 3. Install the `whiteboard-deck` Agent Skill (`skills.sh`)
This repository also ships a self-contained, cross-agent skill at [`.agents/skills/whiteboard-deck/`](./.agents/skills/whiteboard-deck/SKILL.md) that pairs spelling-verified transparent whiteboard infographics with `frontend-slides` `1920×1080` HTML presentations and PDF export:

```bash
# Install into your current project (Antigravity, Claude Code, Cursor, Codex, etc.)
npx skills add tdk67/handwritten-carousel@whiteboard-deck

# Or install globally across projects
npx skills add tdk67/handwritten-carousel --skill whiteboard-deck -g
```

Prerequisites for standalone skill usage: **Node.js 22+**, `OPENROUTER_API_KEY` (env or `.env`), **Python 3** (`pip install pillow numpy playwright`), and the companion `frontend-slides` skill. See [`presentation/index.html`](./presentation/index.html) for an example 10-slide deck generated with it.

### 4. Testing, Linting & Configuration
All operational defaults (OpenRouter base URL, default models, `7–9` slide bounds, `3` QA attempts, request/action timeouts including `planActionTimeoutMs` and `generateSlideActionTimeoutMs`, agent runtime URLs, and PDF dimensions) live in [`config.json`](./config.json) and are validated at startup by [`config.ts`](./config.ts).

```bash
npm test               # Run Vitest unit, hook, and jsdom component tests
npm run lint           # TypeScript type-check (tsc --noEmit) + ESLint (including react-hooks)
npm run check:network  # Verify agentic/carouselgen.hocon, manifest, llms.txt, and index.html match config.json
npm run check:bridge   # Verify public/carousel-bridge-store.js matches services/carouselBridgeStore.ts
npm run build          # Run check:network + check:bridge + production Vite build into dist/
npm run build:network  # Recompile public/carouselgen.network.json after editing agentic/carouselgen.hocon
npm run build:bridge   # Recompile public/carousel-bridge-store.js after editing services/carouselBridgeStore.ts
npm run smoke:deploy   # Verify live production endpoints, CSP, and CORS headers
```

---

## Status, Limitations & Cost

- **Production Deployment:** Live at [https://handwritten-carousel.vercel.app](https://handwritten-carousel.vercel.app). Post-deploy smoke verification runs via [`.github/workflows/smoke-live.yml`](./.github/workflows/smoke-live.yml) (`npm run smoke:deploy`).
- **OpenRouter API Calls & Cost:**
  - Storyboard planning (`plan_carousel`): 1 chat/vision completion.
  - Per slide (`generate_slide`): 1–3 image generation calls (`/images`) + 1–3 vision QA calls (`/chat/completions`). Paid `/images` POSTs never retry on `5xx`, timeouts, or network errors (only HTTP `429` rate limits).
  - Full deck (`generate_all_slides`, 7–9 slides): 7–27 image calls + 7–27 vision QA calls depending on QA pass rate.
- **Latency & Browser Memory:**
  - `generate_all_slides` runs sequentially to stay within OpenRouter rate limits (~20–60 s per slide; ~2–8 min for a full 7–9 slide carousel).
  - Generated slide images and uploaded screenshots are held in browser memory until PDF export.

---

## TODO / Roadmap

- [x] **Combined `frontend-slides` + `CarouselGen` Skill (`whiteboard-deck`)**: Chain `CarouselGen`'s spelling-verified transparent whiteboard diagrams with `frontend-slides` `1920×1080` animated HTML presentations ([`.agents/skills/whiteboard-deck/`](./.agents/skills/whiteboard-deck/SKILL.md); sample deck in [`presentation/`](./presentation/index.html)).
- [x] **HTML-to-PDF Export**: Convert combined `1920×1080` HTML slide decks into multi-page PDFs via [`verify-deck.py`](./.agents/skills/whiteboard-deck/scripts/verify-deck.py).
- [ ] **Per-Slide PNG Export & Aspect Ratio Selector**: Add individual PNG downloads and selectable `3:4` vs. `16:9` / `4:3` aspect ratios in [`config.json`](./config.json).

---

## Further Documentation & License

- [docs/requirements.md](./docs/requirements.md) — Current functional & non-functional requirements and verification matrix
- [TODO.md](./TODO.md) — Planned combined HTML-to-PDF presentation workflow
- [PRD.md](./PRD.md) — Original v1 product specification (historical baseline)
- [vercel.json](./vercel.json) — Production CSP, CORS, and bridge framing headers
- **License:** [MIT](./LICENSE)
