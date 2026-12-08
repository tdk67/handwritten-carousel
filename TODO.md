# Roadmap & TODO

## Combined `frontend-slides` + `CarouselGen` HTML-to-PDF Workflow
- [x] **Orchestrator Skill (`whiteboard-deck`)**: Chain `CarouselGen` (for spelling-verified handwritten whiteboard diagrams) with `frontend-slides` (for `1920×1080` animated HTML presentations). Implemented in [`.agents/skills/whiteboard-deck/SKILL.md`](./.agents/skills/whiteboard-deck/SKILL.md) with transparent PNG extraction (`make-transparent.py`).
- [x] **HTML-to-PDF Export**: When an HTML presentation is generated from the combined workflow, convert the rendered `1920×1080` HTML slides to a multi-page PDF via [`.agents/skills/whiteboard-deck/scripts/verify-deck.py`](./.agents/skills/whiteboard-deck/scripts/verify-deck.py) (`--pdf`).
- [ ] **Per-Slide PNG Export & Aspect Ratio Option**: Add a per-slide "Download PNG" button in `CarouselGen` and an optional `aspectRatio` (`3:4` LinkedIn vs `16:9` / `4:3` Presentation) in `config.json`.
