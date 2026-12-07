# Roadmap & TODO

## Combined `frontend-slides` + `CarouselGen` HTML-to-PDF Workflow
- [ ] **Orchestrator Skill (`whiteboard-deck`)**: Chain `CarouselGen` (for spelling-verified handwritten whiteboard diagrams) with `frontend-slides` (for `1920×1080` animated HTML presentations).
- [ ] **HTML-to-PDF Export**: When an HTML presentation is generated from the combined workflow, convert the rendered `1920×1080` HTML slides to a multi-page PDF so the final deliverable matches CarouselGen's PDF output format (e.g., via Playwright/Chromium headless print-to-PDF or client-side slide capture).
- [ ] **Per-Slide PNG Export & Aspect Ratio Option**: Add a per-slide "Download PNG" button in `CarouselGen` and an optional `aspectRatio` (`3:4` LinkedIn vs `16:9` / `4:3` Presentation) in `config.json`.
