---
name: whiteboard-deck
description: Combine CarouselGen-style spelling-verified handwritten whiteboard diagrams with frontend-slides 1920x1080 animated HTML presentations and PDF export. Use when the user asks for a presentation or slide deck featuring hand-drawn whiteboard infographics, transparent diagram overlays, or a combined CarouselGen + frontend-slides workflow.
---

# Whiteboard Deck

Create interactive `1920×1080` animated HTML presentations (and matching PDFs) that weave **Vision-QA-verified handwritten whiteboard infographics** seamlessly onto custom-designed slides using **clean transparent PNG extraction**.

Throughout this guide, `<skill-dir>` refers to the directory containing this `SKILL.md` file (for example `.agents/skills/whiteboard-deck`, `.claude/skills/whiteboard-deck`, `.cursor/skills/whiteboard-deck`, or `~/.agents/skills/whiteboard-deck`). Resolve all scripts and config paths relative to `<skill-dir>`.

## Architecture at a Glance

```
Topic / Post / Brief
  ├──► Text Slides ──────────► frontend-slides (1920×1080 fixed stage, CSS/JS animations)
  └──► Infographic Specs ────► <skill-dir>/scripts/generate-infographic.mjs (OpenRouter + 3× Vision QA)
                                  └──► <skill-dir>/scripts/make-transparent.py (white-matte alpha + halo removal)
                                          └──► presentation/assets/*.png
                                                  └──► presentation/index.html ──► verify-deck.py ──► .pdf
```

## Prerequisites

- **Node.js 22+**: Runs `<skill-dir>/scripts/generate-infographic.mjs` with zero external npm dependencies.
- **`OPENROUTER_API_KEY`**: Provided via environment variable, `--env-file <path>`, or `.env.local` / `.env` in the current project (search stops at the git root or `package.json`). Never hardcode or print keys.
- **Operational Config**: `<skill-dir>/config.json` defines `openRouter.*` models/timeouts/retries and `infographic.*` defaults (validated fail-fast; pass `--config <path>` to override).
- **Python 3**: Requires `Pillow`, `numpy`, and `playwright` (`pip install pillow numpy playwright`) plus a local Chrome/Edge/Chromium browser.
- **Companion Skill**: Pair with `frontend-slides` (`npx skills add ...` or any compatible `frontend-slides` install) for Phase 2 style discovery and `viewport-base.css`.

---

## Phase 1: Plan the Mixed Deck

1. **Clarify Deck Structure** (only ask if unspecified):
   - Purpose, slide count, density mode (`Low density / speaker-led` vs `High density / reading-first`), and the balance of **text slides** vs **whiteboard infographic slides**.
2. **Design Infographic Slots Intentionally**:
   - Each infographic slide needs:
     - `filename` (e.g. `infographic-01-pipeline.png`)
     - `aspectRatio` (`4:3` for two-column split slides, `16:9` for full-stage diagrams)
     - `visualPrompt`: concrete spatial layout, nodes, icons, and arrows (avoid mentioning background color—`--transparent-friendly` injects pure `#FFFFFF` studio rules)
     - `textLabels`: 3–6 **exact short labels** to draw on the board so the 3-attempt Vision Spelling QA verifies legibility.

---

## Phase 2: Style Discovery (Light vs. Dark Canvas)

Follow `frontend-slides` **Phase 2 (Show, Don't Tell)**: generate 3 distinct single-slide style previews when the user has not chosen a visual direction.

- **Light / Warm Paper Canvases (Recommended Default)**: Cream, drafting paper, bone, or pastel backgrounds let native black, cobalt-blue, and vermilion dry-erase ink blend naturally with zero color inversion.
- **Dark Canvases**: Pass `--invert-dark` to `make-transparent.py` so dark neutral marker ink converts to crisp chalk-white while bright marker accents stay vivid.
- **Anti-Slop Rule**: Never place a transparent infographic inside an opaque `#FFFFFF` box. Place it directly over the slide's dot-grid, warm paper, or tinted drafting panel so the transparent cutout feels integrated into the slide.

---

## Phase 3: Generate & Cut Out Transparent Infographics

1. Write a manifest JSON file (e.g., in a scratch directory) or call single-image mode:
   ```bash
   node "<skill-dir>/scripts/generate-infographic.mjs" --manifest path/to/manifest.json
   ```
   Single-image example:
   ```bash
   node "<skill-dir>/scripts/generate-infographic.mjs" \
     --prompt "Left-to-right 3-step flow: Input -> Vision QA -> PDF" \
     --labels "Input,Vision QA,PDF" \
     --aspect-ratio 16:9 \
     --transparent-friendly \
     --output raw/diagram.png
   ```
   *Never prompt the image model for a "transparent background" or checkerboard—always use `--transparent-friendly` so the generator paints onto flat `#FFFFFF`.*

2. Extract clean RGBA transparency with halo decontamination:
   ```bash
   python "<skill-dir>/scripts/make-transparent.py" \
     --dir raw/ --out-dir presentation/assets/ --trim --pad 24
   ```
   (Add `--invert-dark` if targeting a dark theme.)

3. **Verify Spelling QA & Inspect Every Transparent PNG** before building the deck:
   - Confirm `qaStatus === "passed"` for every labeled infographic (by default, `generate-infographic.mjs` returns `ok: false` and exits non-zero if any labeled diagram fails or skips QA unless `--allow-unverified-qa` is passed).
   - Confirm `transparent_pct` is healthy (typically `35%–85%`).
   - Visually inspect each PNG to confirm all `textLabels` are spelled accurately and no background artifacts remain. Regenerate any flawed image individually.

---

## Phase 4: Build the `frontend-slides` HTML Deck

Follow the `frontend-slides` layout rules (`viewport-base.css`, `html-template.md`, `animation-patterns.md`) with these non-negotiable invariants:

1. **Include the full `viewport-base.css`** inside `<style>` and keep the `1920×1080` `.deck-stage` scaled uniformly inside `.deck-viewport`.
2. **Never put `display: flex` or `display: grid` on `.slide`**: wrap layout inside `<div class="slide-inner">` inside each `<section class="slide">` so `.slide.active` / `.slide.visible` visibility rules never leak.
3. **Use relative asset paths** (`src="assets/infographic-01.png"`)—never machine-specific absolute paths.
4. **Keep presentation copy scannable**: for speaker-led decks, aim for 1 core idea per slide, large display typography, generous negative space, and short bullet phrases.
5. **Include navigation & inline editing**: keyboard (`ArrowLeft`/`ArrowRight`/`Space`/`Home`/`End`), touch swipe, mouse wheel, `.deck-controls` outside `.deck-stage`, and JS-driven 400ms hotzone inline editing (`E` key + `localStorage` autosave).

---

## Phase 5: Closed-Loop Verification & PDF Export

Run the verification script against the finished HTML file:

```bash
python "<skill-dir>/scripts/verify-deck.py" \
  presentation/index.html \
  --screenshots-dir .verify-screenshots \
  --pdf presentation/deck.pdf
```

(When `--screenshots-dir` is omitted, `--pdf` captures frames in a temporary OS directory and cleans it up automatically. Note: the exported PDF is built from raster `1920×1080` screenshots, so PDF text is not selectable or searchable; the HTML presentation remains text-selectable and keyboard-accessible.)

Confirm:
- `ok: true` (zero broken images, zero scroll/bounding-box overflow, valid `16:9` ratio at `1280×720` and `390×844`).
- Visually inspect the rendered slide screenshots to verify transparent PNG integration, typography contrast, and clean alignment before delivering to the user.
