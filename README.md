# Handwritten Carousel Genius 🎨✍️

**Handwritten Carousel Genius** (also known as **CarouselGen**) is a specialized tool designed for LinkedIn content creators, educators, and thought leaders. It transforms standard text-based posts or screenshots into visually engaging, professional "whiteboard-style" carousels ready for PDF export.

---

## 💡 The Idea

LinkedIn carousels are one of the most engaging content formats on the platform. However, creating them manually—especially the popular "hand-drawn whiteboard" aesthetic—is time-consuming and requires design skills.

This app automates that process by:
1.  **Analyzing Content**: Using AI to break down a complex post into a logical 7-9 slide educational flow.
2.  **Visualizing Concepts**: Generating unique, high-quality "hand-drawn" diagrams for every slide using the **Gemini 3.1 Flash Image Preview** (Nano Banana 2) model on OpenRouter.
3.  **Spelling Self-Correction QA**: Running a vision spelling check using the text/vision model, automatically self-correcting spelling and layout prompts up to 3 times to prevent corrupted letters or gibberish.
4.  **Branding**: Automatically injecting your name and website into the "handwritten" drawings to ensure your content is always attributed to you.

---

## 🚀 How It Works

### 1. Input & Planning
Paste your LinkedIn post text or upload screenshots of data/concepts. The app uses **Gemini 2.5 Flash** via OpenRouter to:
*   Extract the core message.
*   Draft a slide-by-slide storyboard.
*   Write specific visual prompts for each slide that maintain a consistent "whiteboard" style.

### 2. Image Generation & QA
The app leverages the **google/gemini-3.1-flash-image-preview** model. 
*   **Style**: Every image is prompted to look like a clean whiteboard with black, blue, and red markers, plus highlighter accents.
*   **QA Spelling Checker**: The app runs a multimodal vision QA check using the text/vision model. If it detects typos, illegible text, or scrambled characters, it updates the layout prompt and re-sketches the slide.
*   **Initials**: Your branding initials and website are written directly into the "ink" of the drawing.

### 3. Review & Refine
You can see the AI's plan before generating images. 
*   **Edit Prompts**: If you want a specific diagram (e.g., "draw a funnel" instead of "draw a cycle"), you can edit the visual prompt manually.
*   **Regenerate**: Don't like a specific slide? Hit regenerate to get a fresh drawing.

### 4. Export
Once all slides are ready, the app compiles them into a high-quality **PDF**. This PDF is optimized for LinkedIn's document upload feature (3:4 aspect ratio), ensuring your carousel looks crisp on all devices.

---

## 🛠 Technical Stack

*   **Frontend**: React 19 + TypeScript + Vite.
*   **Styling**: Custom Vanilla CSS (Storybook Town Design System) with HSL tailored variables, wobbly borders, paper-pressing buttons, and wobbly SVG filters.
*   **AI Engine**: Direct HTTPS `fetch` calls to OpenRouter (`/chat/completions` and `/images`).
*   **Image Model**: `google/gemini-3.1-flash-image-preview` (Nano Banana 2).
*   **Text Model**: `google/gemini-2.5-flash`.
*   **Key Storage**: Browser-local IndexedDB.
*   **PDF Engine**: `jsPDF` for client-side document generation.

---

## 🔑 Setup & Requirements

### API Key (Bring Your Own Key)
Because this app runs client-side in the browser, it requires an **OpenRouter API Key**. 
*   The key is stored securely in your browser's local **IndexedDB** database.
*   The key is handled strictly as a secret (never logged or transmitted anywhere other than OpenRouter's API endpoints).
*   Use the **Validate Setup** button in the Settings panel to confirm that your key is valid and both text and image models are active on your account.

### Running Locally
1.  Install dependencies: `npm install`
2.  Start the dev server: `npm run dev`
3.  Open `http://localhost:5173` (or the port specified by Vite) in your browser.
