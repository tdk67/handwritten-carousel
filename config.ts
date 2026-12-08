import rawConfig from './config.json';

export interface AppConfig {
  appName: string;
  siteUrl: string;
  contactEmail: string;
  openRouter: {
    baseUrl: string;
    defaultTextModel: string;
    defaultImageModel: string;
    requestTimeoutMs: number;
    imageTimeoutMs: number;
    maxRetries: number;
    retryBaseDelayMs: number;
  };
  agent: {
    runtimeUrl: string;
    sandboxWorkerUrl: string;
    maxActionTimeoutMs: number;
    planActionTimeoutMs: number;
    generateSlideActionTimeoutMs: number;
  };
  carousel: {
    minSlides: number;
    maxSlides: number;
    maxQaAttempts: number;
    imageAspectRatio: string;
    maxScreenshotBytes: number;
    allowedScreenshotMimeTypes: string[];
    defaultBranding: {
      name: string;
      website: string;
    };
    pdf: {
      widthPx: number;
      heightPx: number;
      defaultFilename: string;
    };
  };
}

function assertNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Configuration error: "${path}" must be a non-empty string.`);
  }
  return value;
}

function assertPositiveNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Configuration error: "${path}" must be a positive number.`);
  }
  return value;
}

function assertPositiveInteger(value: unknown, path: string): number {
  const num = assertPositiveNumber(value, path);
  if (!Number.isInteger(num)) {
    throw new Error(`Configuration error: "${path}" must be a positive integer.`);
  }
  return num;
}

function validateConfig(cfg: AppConfig): AppConfig {
  assertNonEmptyString(cfg.appName, 'appName');
  assertNonEmptyString(cfg.siteUrl, 'siteUrl');
  assertNonEmptyString(cfg.contactEmail, 'contactEmail');
  assertNonEmptyString(cfg.openRouter?.baseUrl, 'openRouter.baseUrl');
  assertNonEmptyString(cfg.openRouter?.defaultTextModel, 'openRouter.defaultTextModel');
  assertNonEmptyString(cfg.openRouter?.defaultImageModel, 'openRouter.defaultImageModel');
  assertPositiveNumber(cfg.openRouter?.requestTimeoutMs, 'openRouter.requestTimeoutMs');
  assertPositiveNumber(cfg.openRouter?.imageTimeoutMs, 'openRouter.imageTimeoutMs');
  assertNonEmptyString(cfg.agent?.runtimeUrl, 'agent.runtimeUrl');
  assertNonEmptyString(cfg.agent?.sandboxWorkerUrl, 'agent.sandboxWorkerUrl');
  const maxActionTimeout = assertPositiveInteger(cfg.agent?.maxActionTimeoutMs, 'agent.maxActionTimeoutMs');
  if (maxActionTimeout < 100 || maxActionTimeout > 300000) {
    throw new Error('Configuration error: "agent.maxActionTimeoutMs" must be between 100 and 300000.');
  }
  const planActionTimeout = assertPositiveInteger(cfg.agent?.planActionTimeoutMs, 'agent.planActionTimeoutMs');
  if (planActionTimeout < 100 || planActionTimeout > maxActionTimeout) {
    throw new Error(
      `Configuration error: "agent.planActionTimeoutMs" must be between 100 and ${maxActionTimeout}.`
    );
  }
  const generateSlideActionTimeout = assertPositiveInteger(
    cfg.agent?.generateSlideActionTimeoutMs,
    'agent.generateSlideActionTimeoutMs'
  );
  if (generateSlideActionTimeout < 100 || generateSlideActionTimeout > maxActionTimeout) {
    throw new Error(
      `Configuration error: "agent.generateSlideActionTimeoutMs" must be between 100 and ${maxActionTimeout}.`
    );
  }
  const minSlides = assertPositiveInteger(cfg.carousel?.minSlides, 'carousel.minSlides');
  const maxSlides = assertPositiveInteger(cfg.carousel?.maxSlides, 'carousel.maxSlides');
  if (maxSlides < minSlides) {
    throw new Error('Configuration error: "carousel.maxSlides" must be >= "carousel.minSlides".');
  }
  assertPositiveInteger(cfg.carousel?.maxQaAttempts, 'carousel.maxQaAttempts');
  assertNonEmptyString(cfg.carousel?.imageAspectRatio, 'carousel.imageAspectRatio');
  assertPositiveInteger(cfg.carousel?.maxScreenshotBytes, 'carousel.maxScreenshotBytes');
  assertPositiveNumber(cfg.carousel?.pdf?.widthPx, 'carousel.pdf.widthPx');
  assertPositiveNumber(cfg.carousel?.pdf?.heightPx, 'carousel.pdf.heightPx');
  assertNonEmptyString(cfg.carousel?.pdf?.defaultFilename, 'carousel.pdf.defaultFilename');
  return cfg;
}

export const appConfig: AppConfig = validateConfig(rawConfig as AppConfig);
