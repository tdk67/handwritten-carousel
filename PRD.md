# Product Requirements Document (PRD) — LinkedIn Carousel Generator (CarouselGen)

> **Note (Historical Baseline):** This document captures the original v1 product specification. For the current architecture, bundled Tailwind/jsPDF stack, OpenRouter `/images` + `/images/models` integration, 3-attempt Vision QA (`qaStatus`), `config.json`, and Open Agentic Web (Profile 0.3) endpoints, see [README.md](./README.md).

---

## 1. Executive Summary & Core Concept

**CarouselGen** is a client-side React web application that transforms standard LinkedIn text posts or screenshots into wobbly, hand-drawn "whiteboard-style" educational slide carousels. The app is themed around the **Storybook Town Design System**—drawing the application elements and page scenery as a whimsical mechanical workshop where tiny animals construct and paint whiteboard slides.

### Key Value Propositions
*   **Narrative Layout Structuring**: Converts long posts into logical 7-9 slide educational storyboards.
*   **Whimsical Hand-Drawn Style**: Applies wobbly filters, paper-pressing buttons, and wobbly cards to deliver a premium, sketch-art layout.
*   **Local Secret Key Management**: Utilizes OpenRouter endpoints with bring-your-own-key authentication, storing the credential strictly locally in browser IndexedDB.
*   **Automated Spelling QA Loop**: Employs a vision-completion check to scan generated whiteboard images for typos or corrupted letters, automatically self-correcting the prompt and re-sketching up to 3 times.
*   **High-Quality PDF Compiler**: Bundles generated slides in 3:4 aspect ratio into a PDF optimized for LinkedIn.

---

## 2. Technology Stack & Prerequisites

*   **Framework**: React 19 + TypeScript + Vite.
*   **Styling**: Custom Vanilla CSS (configured via `index.css`) + Tailwind CSS (used primarily for grid structure and layout positioning, with wobbly overrides).
*   **PDF Compiler**: `jsPDF` library (typically loaded client-side via CDN).
*   **API Intermediary**: OpenRouter API (direct HTTPS `fetch` calls, bypasses external SDK dependencies).
*   **Local Storage**: Browser-native IndexedDB API (zero-dependency key-value store).
*   **Primary Fonts (Google Fonts)**:
    *   *Display / Headers*: `Shantell Sans` (fallback: `Kalam`, cursive).
    *   *Body / UI text*: `Nunito` (sans-serif).
    *   *Annotations / Hand labels*: `Patrick Hand` (cursive).

---

## 3. Design System & Style Guide (Storybook Town)

The visual style is a watercolor folk art world combined with clean modern UI controls.

### 3.1 Color Palette
The color scheme is derived programmatically from a primary **brand blue** hue ($H = 215$):

| Parameter | CSS Variable | Formula / Color | Purpose |
|---|---|---|---|
| **Paper Ground** | `--paper` | `hsl(43, 50%, 96%)` | Warm cream page background |
| **Card Ground** | `--paper-card` | `hsl(43, 55%, 98%)` | Slightly lighter cream for cards |
| **Ink** | `--ink` | `hsl(215, 30%, 22%)` | All text, borders, and drawing lines |
| **Muted Ink** | `--ink-soft` | `hsl(215, 30%, 22%, 0.72)` | Subtitles, labels, secondary details |
| **Paint A (Primary)** | `--paint-a` | `hsl(215, 60%, 60%)` | Soft brand blue wash / accents |
| **Paint B (CTA/Coral)** | `--paint-b` | `hsl(15, 75%, 65%)` | Warm coral/peach for buttons |
| **Paint C (Support)** | `--paint-c` | `hsl(155, 35%, 55%)` | Muted sage/teal green |

*Note: All Paint colors have equivalent wash variables (`--wash-a`, `--wash-b`, `--wash-c`) at 20-25% opacity for fill overlays.*

### 3.2 Visual Language & Geometry
1.  **Wobbly Displacement Filters**: To achieve the hand-drawn look, the page must define an SVG displacement filter at the top of the body:
    ```xml
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <defs>
        <filter id="wob1" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="7" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="4"/>
        </filter>
        <filter id="wob2" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="23" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5"/>
        </filter>
        <filter id="wob3" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="41" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3"/>
        </filter>
      </defs>
    </svg>
    ```
2.  **Uneven Component Radii**: Borders must be wobbly. Apply asymmetric, uneven border-radii formulas:
    *   *Radii 1*: `border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;`
    *   *Radii 2*: `border-radius: 15px 225px 15px 255px / 255px 15px 225px 15px;`
    *   *Radii 3*: `border-radius: 225px 15px 255px 15px / 15px 255px 15px 225px;`
3.  **Buttons (Paper Shadows)**: Primary buttons use `--paint-b`, an ink border (`2px solid var(--ink)`), and an offset ink shadow:
    `box-shadow: 3px 4px 0 var(--ink);`
    *   *Hover*: Translate `2px` right/down, reduce shadow to `1px 2px 0`.
    *   *Active*: Translate `3px` right/down, reduce shadow to `0 0 0`.
4.  **Cards (Scrapbook Look)**: Cream background, ink border, wobbly radius, and a shadow at 15% opacity. Stagger cards slightly with a rotation (e.g. `rotate(-0.5deg)`, `rotate(0.4deg)`). Add a wobbly, translucent rectangle overlapping the top edge (representing scrapbook tape).
5.  **Focus States**: Wobbly offset dashed ink outline (`2px offset dashed var(--ink)`) resembling a pencil sketch box.

---

## 4. Local Settings & IndexedDB

To enable a secure "bring-your-own-key" approach, all configurations are saved in the browser's IndexedDB.

### 4.1 Database Design
*   **Database Name**: `CarouselGenStore` (Version 1).
*   **Object Store Name**: `secrets` (no auto-increment, keys are string names).

### 4.2 Key-Value Mappings
The following keys are stored:
1.  `openrouter_api_key` (String): The masked OpenRouter key (treated as secret, input type `password`).
2.  `text_model` (String): The LLM used for planning and Vision QA (default: `google/gemini-2.5-flash`).
3.  `image_model` (String): The TTI model used for sketches (default: `google/gemini-3.1-flash-image-preview`).

---

## 5. OpenRouter API & Service Layer

The application interacts with the OpenRouter API directly via HTTPS fetch requests.

### 5.1 Endpoint 1: Key Metadata Validation
*   **URL**: `GET https://openrouter.ai/api/v1/key`
*   **Header**: `Authorization: Bearer <API_KEY>`
*   **Success Conditions**: Returns HTTP `200 OK` with metadata JSON if the key is valid.

### 5.2 Endpoint 2: Models List Validation
*   **URL**: `GET https://openrouter.ai/api/v1/models`
*   **Usage**: Fetches all available models to verify if the text/image models exist in the registry.

### 5.3 Endpoint 3: Text Outline Planning
*   **URL**: `POST https://openrouter.ai/api/v1/chat/completions`
*   **Body**:
    ```json
    {
      "model": "<text_model>",
      "messages": [
        { "role": "system", "content": "System Instruction" },
        { "role": "user", "content": [
          { "type": "text", "text": "LinkedIn Post text contents" },
          { "type": "image_url", "image_url": { "url": "data:image/png;base64,..." } }
        ]}
      ],
      "response_format": { "type": "json_object" }
    }
    ```
*   **System Instruction**: Instructs the model to split the content into 7-9 slides. Each slide must contain:
    *   `id`: unique string.
    *   `title`: slide theme.
    *   `content`: main body text.
    *   `visualPrompt`: description of diagrams/layout on whiteboard (e.g. "three connected circles labeled A, B, C").
    *   `textLabels`: string array of exact text labels that are written on the whiteboard drawing.
*   **Markdown Stripping**: Responses must be checked for markdown wrapper patterns (e.g. ` ```json ... ``` `) and regex-stripped to guarantee robust JSON parsing.

### 5.4 Endpoint 4: Image Sketch Generation
*   **URL**: `POST https://openrouter.ai/api/v1/images`
*   **Body**:
    ```json
    {
      "model": "<image_model>",
      "prompt": "<fullPrompt>",
      "size": "768x1024"
    }
    ```
*   **Prompt Construction**: The image generator prompt is constructed dynamically:
    ```
    A direct, flat, perfectly front-on straight camera view of a clean, white whiteboard. 
    The whiteboard fills the entire frame. No tilt, no perspective angles. Just the flat 2D surface.
    On the whiteboard is a neat, hand-drawn diagram and clear, readable handwritten text:
    [visualPrompt]
    [Correction feedback from previous failed QA attempt, if any]
    Style guidelines:
    - Hand-drawn neatly with professional black, blue, and red markers.
    - Highlighter accents in yellow/pink.
    - Neat line-art icons and flow arrows.
    - Bottom right corner, handwrite initials: "[branding.name]" and "[branding.website]".
    ```
*   **Response Extraction**: Extracts the image from `data[0].url` or `data[0].b64_json`.

### 5.5 Vision QA Spelling Self-Correction Loop
1.  Generate image using TTI.
2.  If `textLabels` is not empty, send a Vision QA check to `/chat/completions` (passing the generated slide image):
    *   **Prompt**: "Verify if the whiteboard image correctly spells the target labels: [labels]. Return JSON: `{ hasErrors: boolean, feedback: string }`."
3.  If `hasErrors` is true and attempts < 3:
    *   Append `feedback` to `fullPrompt`.
    *   Run step 1 again.

---

## 6. Functional Pages & Step-by-Step Flow

### 6.1 Landing Page
The landing page greets the user and establishes the storybook style:
*   **Wobbly Navbar**: Includes the wobbly pencil logo, "How it works" anchor links, and the **API Settings** button (triggering the config modal).
*   **Hero Section**: Headline ("Turn any post into a wobbly whiteboard masterpiece") with a primary CTA scroll-link ("Start Scribbling").
*   **Whiteboard Explainer SVG**: A wobbly, hand-drawn dry-erase whiteboard slide diagram on the right showing the 4-step pipeline:
    *   *Step 1 (Input Post)*: Notepad doodle showing text/screenshot upload.
    *   *Step 2 (AI Plan)*: Storyboard sheets displaying Gemini 2.5 slide planning.
    *   *Step 3 (Sketch & QA)*: Drawing board with Vision QA checking eyes and spelling correction loops.
    *   *Step 4 (Export PDF)*: Finished document paper stack with download indicator.
    *   *Dry-Erase Accents*: Red, blue, and black markers and an eraser sitting on a wobbly pen tray at the bottom of the board stand.
*   **How it Works**: 3 document-centric step doodles connected by dotted paths:
    1.  Notepad and pencil (Upload post).
    2.  whiteboard easel with a flowchart (Sketching slides & QA).
    3.  PDF paper stack with download arrow (Download compiled slides).
*   **Features**: Staggered cards detailing features (QA checking, customized initials branding).
*   **Showcase Polaroid**: A whiteboard slide mock preview framed inside a hand-drawn easel frame.
*   **Playground Studio**: The interactive workshop.

### 6.2 Playground Studio (The Generator App)
*   **Input Stage**:
    *   Textarea for post content (hand-drawn wobbly outlines).
    *   Branding inputs (Initials, website link).
    *   Upload field for screenshots.
    *   *Pre-requisite validation*: If the user submits without an API key configured, the settings modal automatically opens.
*   **Storyboard Stage**:
    *   Shows list of planned slides.
    *   Slide Card has a 1:1 preview panel (3:4 canvas aspect ratio) and editing panel.
    *   Allows manually editing `visualPrompt` for any slide.
    *   Includes individual **Sketch Drawing** buttons and a global **Sketch All Pending Slides** button.
    *   Display wobbly loading spinner and cute loading messages (e.g. "Scribbling diagram...") during generation.
*   **PDF Generation & Export**:
    *   Builds the document PDF using `jsPDF` at size `800 x 1066px` (3:4 aspect ratio) to perfectly match whiteboard slide proportions.
    *   Packs each slide consecutively as a separate page and saves the file.
