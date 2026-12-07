import { bridgeConfig, getLiveBridge, getReadinessStatus } from './carousel-bridge-store.js';

const SECTIONS = ['top', 'workspace', 'how-it-works', 'features', 'settings'];
const SLIDE_RANGE = `${bridgeConfig.minSlides}-${bridgeConfig.maxSlides}`;

function requireBridge() {
  const bridge = getLiveBridge();
  if (!bridge) {
    return {
      ok: false,
      reason: 'CarouselGen UI bridge is not mounted yet. Please wait for the page to finish loading.',
    };
  }
  return { ok: true, bridge };
}

function preferredScrollBehavior() {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 'auto';
  }
  return 'smooth';
}

export function registerActions(actions) {
  actions.register({
    name: 'get_app_state',
    description:
      'Read the current CarouselGen workspace state: OpenRouter readiness (never the secret key), configured models, postText, branding, screenshotCount, planning/generation status, and all slides (id, slideNumber, title, visualPrompt, textLabels, hasImage, isGenerating, qaStatus, qaFeedback, error).',
    effect: 'read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const readiness = await getReadinessStatus();
      const bridge = getLiveBridge();
      if (!bridge) {
        return { ok: true, mounted: false, readiness, slides: [] };
      }
      return {
        ok: true,
        mounted: true,
        readiness,
        ...bridge.getState(),
      };
    },
  });

  actions.register({
    name: 'set_carousel_inputs',
    description:
      'Set the LinkedIn post text and/or branding (name/initials and website) in the CarouselGen input form.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      properties: {
        postText: {
          type: 'string',
          description: 'LinkedIn post text or topic notes to turn into a carousel.',
        },
        brandingName: {
          type: 'string',
          description: 'Short initials or author name shown on slides.',
        },
        brandingWebsite: {
          type: 'string',
          description: 'Website domain shown on slides.',
        },
      },
      additionalProperties: false,
    },
    execute: async (args) => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.setInputs(args);
    },
  });

  actions.register({
    name: 'plan_carousel',
    description:
      `Analyze postText (or the current postText in the form, plus any uploaded screenshots) with OpenRouter and generate a ${SLIDE_RANGE} slide whiteboard storyboard in the workspace. Requires an OpenRouter API key configured in settings.`,
    effect: 'irreversible',
    timeoutMs: bridgeConfig.planActionTimeoutMs,
    inputSchema: {
      type: 'object',
      properties: {
        postText: {
          type: 'string',
          description: 'Optional post text. If omitted, uses the current postText in the form.',
        },
        brandingName: {
          type: 'string',
          description: 'Optional branding initials/name override.',
        },
        brandingWebsite: {
          type: 'string',
          description: 'Optional branding website override.',
        },
      },
      additionalProperties: false,
    },
    execute: async (args) => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.planCarousel(args);
    },
  });

  actions.register({
    name: 'update_slide_prompt',
    description:
      'Update the visualPrompt (whiteboard diagram & layout instructions) and optionally textLabels for a specific slide by slideId or 1-based slideNumber.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      required: ['visualPrompt'],
      properties: {
        slideId: {
          type: 'string',
          description: 'Exact slide ID from get_app_state.',
        },
        slideNumber: {
          type: 'integer',
          minimum: 1,
          description: '1-based slide number (e.g. 1 for Slide 1). Used if slideId is omitted.',
        },
        visualPrompt: {
          type: 'string',
          minLength: 3,
          description: 'New whiteboard diagram and layout prompt for the slide.',
        },
        textLabels: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional updated list of exact text labels for Vision Spelling QA.',
        },
      },
      additionalProperties: false,
    },
    execute: async (args) => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.updateSlidePrompt(args);
    },
  });

  actions.register({
    name: 'generate_slide',
    description:
      `Generate or regenerate the whiteboard drawing (with Vision Spelling QA up to ${bridgeConfig.maxQaAttempts} attempts) for a single slide by slideId or 1-based slideNumber. Do not call this on a slide where isGenerating is true in get_app_state.`,
    effect: 'irreversible',
    timeoutMs: bridgeConfig.generateSlideActionTimeoutMs,
    inputSchema: {
      type: 'object',
      properties: {
        slideId: {
          type: 'string',
          description: 'Exact slide ID from get_app_state.',
        },
        slideNumber: {
          type: 'integer',
          minimum: 1,
          description: '1-based slide number (e.g. 1 for Slide 1). Used if slideId is omitted.',
        },
      },
      additionalProperties: false,
    },
    execute: async (args) => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.generateSlide(args);
    },
  });

  actions.register({
    name: 'generate_all_slides',
    description:
      'Start generating whiteboard drawings (with Vision Spelling QA) in the background for all planned slides that do not yet have an image. Poll get_app_state to monitor per-slide progress and qaStatus.',
    effect: 'irreversible',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.generateAllSlides();
    },
  });

  actions.register({
    name: 'cancel_generation',
    description: 'Cancel any in-flight carousel planning or slide image generation.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.cancelGeneration();
    },
  });

  actions.register({
    name: 'export_pdf',
    description:
      `Compile all generated slide images into a ${bridgeConfig.imageAspectRatio} LinkedIn-ready PDF (${bridgeConfig.pdfDefaultFilename}) and trigger browser download.`,
    effect: 'write',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const check = requireBridge();
      if (!check.ok) return check;
      return check.bridge.exportPdf();
    },
  });

  actions.register({
    name: 'navigate_to_section',
    description:
      'Scroll the page to a section (top, workspace, how-it-works, features) or open the OpenRouter settings modal (settings).',
    effect: 'write',
    inputSchema: {
      type: 'object',
      required: ['section'],
      properties: {
        section: {
          type: 'string',
          enum: SECTIONS,
          description: 'Target section or modal to open.',
        },
      },
      additionalProperties: false,
    },
    execute: async ({ section }) => {
      if (section === 'settings') {
        const bridge = getLiveBridge();
        if (!bridge) return { ok: false, reason: 'CarouselGen UI bridge is not mounted.' };
        bridge.openSettings();
        return { ok: true, opened: 'settings' };
      }
      const behavior = preferredScrollBehavior();
      if (section === 'top') {
        window.scrollTo({ top: 0, behavior });
        return { ok: true, navigatedTo: '#top' };
      }
      const el = document.getElementById(section);
      if (!el) {
        return { ok: false, reason: `Section '#${section}' is not currently visible on the page.` };
      }
      el.scrollIntoView({ behavior, block: 'start' });
      return { ok: true, navigatedTo: `#${section}` };
    },
  });
}

export default { registerActions };
