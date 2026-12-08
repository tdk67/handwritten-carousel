import { QaStatus, SlidePlan, UserBranding } from '../types';

export interface SlideGenerationResult {
  imageUrl: string;
  qaStatus: QaStatus;
  qaFeedback?: string;
  attemptsUsed: number;
}

export interface ValidationResult {
  keyValid: boolean;
  textModelValid: boolean;
  imageModelValid: boolean;
  imageRegistryChecked: boolean;
  error?: string;
}

export interface SlideImageOptions {
  aspectRatio?: string;
  transparentFriendly?: boolean;
}

export interface CarouselProviderPort {
  planCarousel: (
    postText: string,
    screenshots: string[],
    branding: UserBranding,
    apiKey: string,
    textModel: string,
    signal?: AbortSignal
  ) => Promise<SlidePlan[]>;
  generateSlideImage: (
    visualPrompt: string,
    branding: UserBranding,
    textLabels: string[],
    apiKey: string,
    textModel: string,
    imageModel: string,
    signal?: AbortSignal,
    options?: SlideImageOptions
  ) => Promise<SlideGenerationResult>;
  validateConfig: (
    apiKey: string,
    textModel: string,
    imageModel: string,
    signal?: AbortSignal
  ) => Promise<ValidationResult>;
}
