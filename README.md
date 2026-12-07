# Handwritten Carousel Genius (CarouselGen)

**CarouselGen** is a client-side React web application built by [Tamas Deak](https://tdeak67.com) that transforms LinkedIn posts and screenshots into hand-drawn "whiteboard-style" carousels ready for 3:4 PDF export — usable both by humans in the UI and by AI agents via the **Worldwide Agentic Web MVP Spec (Profile 0.3)**.

---

## Key Features

1. **AI Storyboard Planning**: Breaks down a LinkedIn post (and optional PNG/JPEG/WebP screenshots) into a validated 7–9 slide educational sequence with client-assigned UUIDs.
2. **Whiteboard Rendering & 3-Attempt Vision QA**: Calls OpenRouter `/api/v1/images` (`aspect_ratio: 3:4`) and runs Vision Spelling QA on **every** attempt (up to 3 total attempts), displaying explicit per-slide QA status (`passed`, `failed`, `skipped`) and editable `textLabels`.
3. **Partial or Full PDF Export**: Compiles generated slides into a 3:4 LinkedIn-ready PDF (`my-linkedin-carousel.pdf`) via lazy-loaded `jsPDF` with MIME-aware image embedding (`PNG`, `JPEG`, `WEBP`).
4. **Open Agentic Web (Profile 0.3)**:
   - In-page **Agent Assistant** (`components/AgentAssistant.tsx`) driving the Neuro SAN runtime (`public/runtime/index.js`) with the user's OpenRouter key and an explicit confirmation dialog (`onActionConfirm`) before running costly `irreversible` actions.
   - `public/site-actions.js` exposing `get_app_state`, `set_carousel_inputs`, `plan_carousel`, `update_slide_prompt`, `generate_slide`, `generate_all_slides`, `cancel_generation`, `export_pdf`, and `navigate_to_section`.
   - Cross-origin `public/bridge/action-bridge.html` & `public/bridge/bridge-actions.js` exposing read-only `get_capabilities` and consent-gated `plan_carousel` / `generate_slide_image`.

---

## Architecture & Threat Model

- **Frontend**: React 19 + TypeScript + Vite (dev server on port `3000`).
- **Styling**: Bundled Tailwind CSS v4 (`@tailwindcss/vite`) + custom Storybook Town CSS variables & SVG filters (`index.css`).
- **Configuration**: Centralized in [`config.json`](./config.json) and validated at startup by [`config.ts`](./config.ts).
- **Layered State & AI Client**: `App.tsx` → [`services/useCarousel.ts`](./services/useCarousel.ts) → [`services/openRouterClient.ts`](./services/openRouterClient.ts) (with `AbortController` timeouts, exponential backoff on `429`/`5xx`, no retries on `/images` timeouts, and `/api/v1/images/models` validation).
- **BYOK Security**: OpenRouter API keys and model preferences are stored locally in browser `IndexedDB` (`CarouselGenStore`). Keys are never sent to static hosting, never exposed in `get_capabilities`, and can be deleted via **Forget Stored Key**. Production headers in [`vercel.json`](./vercel.json) enforce a strict CSP (`script-src 'self'`) on app pages and CORS + `frame-ancestors *` on `/bridge/*`.

---

## Development & Verification

```bash
npm install
npm run dev            # Starts Vite on http://localhost:3000
npm test               # Runs Vitest unit & component tests
npm run check:network  # Validates agentic/carouselgen.hocon == public/carouselgen.network.json
npm run lint           # TypeScript type-check (tsc --noEmit)
npm run build          # Runs check:network + vite build -> dist/
```

To regenerate `public/carouselgen.network.json` after editing `agentic/carouselgen.hocon`:

```bash
npm run build:network
```

---

## Deployment

Deploy the repository to Vercel (`https://handwritten-carousel.vercel.app`). [`vercel.json`](./vercel.json) configures CSP, CORS, and `/bridge/*` framing headers automatically.

---

## License

MIT
