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

function validateConfig(cfg: AppConfig): AppConfig {
  assertNonEmptyString(cfg.appName, 'appName');
  assertNonEmptyString(cfg.siteUrl, 'siteUrl');
  assertNonEmptyString(cfg.contactEmail, 'contactEmail');
  assertNonEmptyString(cfg.openRouter?.baseUrl, 'openRouter.baseUrl');
  assertNonEmptyString(cfg.openRouter?.defaultTextModel, 'openRouter.defaultTextModel');
  assertNonEmptyString(cfg.openRouter?.defaultImageModel, 'openRouter.defaultImageModel');
  assertPositiveNumber(cfg.openRouter?.requestTimeoutMs, 'openRouter.requestTimeoutMs');
  assertPositiveNumber(cfg.openRouter?.imageTimeoutMs, 'openRouter.imageTimeoutMs');
  assertPositiveNumber(cfg.carousel?.maxQaAttempts, 'carousel.maxQaAttempts');
  assertNonEmptyString(cfg.carousel?.imageAspectRatio, 'carousel.imageAspectRatio');
  assertPositiveNumber(cfg.carousel?.pdf?.widthPx, 'carousel.pdf.widthPx');
  assertPositiveNumber(cfg.carousel?.pdf?.heightPx, 'carousel.pdf.heightPx');
  return cfg;
}

export const appConfig: AppConfig = validateConfig(rawConfig as AppConfig);
