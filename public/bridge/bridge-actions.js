import {
  bridgeConfig,
  getCapabilities,
  headlessPlanCarousel,
  headlessGenerateSlideImage,
} from '../carousel-bridge-store.js';

const EVERY_SITE = ['*'];
const SLIDE_RANGE = `${bridgeConfig.minSlides}-${bridgeConfig.maxSlides}`;

export function registerActions(actions) {
  actions.register({
    name: 'get_capabilities',
    description:
      'Inspect CarouselGen public capabilities, supported workflow, and authentication model.',
    effect: 'read',
    availability: 'bridge',
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: getCapabilities,
  });

  actions.register({
    name: 'plan_carousel',
    description:
      `Plan a ${SLIDE_RANGE} slide educational whiteboard LinkedIn carousel from a post text using the visitor’s locally configured OpenRouter key.`,
    effect: 'write',
    availability: 'bridge',
    callerOrigins: EVERY_SITE,
    timeoutMs: bridgeConfig.planActionTimeoutMs,
    inputSchema: {
      type: 'object',
      required: ['postText'],
      properties: {
        postText: {
          type: 'string',
          minLength: 10,
          description: 'The LinkedIn post text or topic outline to turn into slides.',
        },
        branding: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Author initials or short name.' },
            website: { type: 'string', description: 'Author website domain.' },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
    execute: headlessPlanCarousel,
  });

  actions.register({
    name: 'generate_slide_image',
    description:
      `Generate a single ${bridgeConfig.imageAspectRatio} hand-drawn whiteboard slide image (with up to ${bridgeConfig.maxQaAttempts} Vision Spelling QA attempts) from a visualPrompt and optional textLabels using the visitor’s locally configured OpenRouter key.`,
    effect: 'write',
    availability: 'bridge',
    callerOrigins: EVERY_SITE,
    timeoutMs: bridgeConfig.generateSlideActionTimeoutMs,
    inputSchema: {
      type: 'object',
      required: ['visualPrompt'],
      properties: {
        visualPrompt: {
          type: 'string',
          minLength: 5,
          description: 'Specific whiteboard diagram and layout description.',
        },
        textLabels: {
          type: 'array',
          items: { type: 'string' },
          description: 'Exact short text labels to draw on the whiteboard.',
        },
        branding: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Author initials or short name.' },
            website: { type: 'string', description: 'Author website domain.' },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
    execute: headlessGenerateSlideImage,
  });
}

export default { registerActions };
