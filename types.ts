export type QaStatus = 'passed' | 'failed' | 'skipped';

export interface SlidePlan {
  id: string;
  title: string;
  content: string;
  visualPrompt: string;
  textLabels: string[];
}

export interface SlideData extends SlidePlan {
  imageUrl?: string;
  isGenerating: boolean;
  error?: string;
  qaStatus?: QaStatus;
  qaFeedback?: string;
  qaAttempts?: number;
}

export interface UserBranding {
  name: string;
  website: string;
}

export interface AppState {
  postText: string;
  screenshots: string[]; // base64 data URIs
  branding: UserBranding;
  slides: SlideData[];
  isPlanning: boolean;
}

export interface CarouselAgentBridge {
  getState: () => {
    hasApiKey: boolean;
    textModel: string;
    imageModel: string;
    postText: string;
    branding: UserBranding;
    screenshotCount: number;
    isPlanning: boolean;
    isGeneratingAny: boolean;
    slides: Array<{
      id: string;
      slideNumber: number;
      title: string;
      content: string;
      visualPrompt: string;
      textLabels: string[];
      hasImage: boolean;
      isGenerating: boolean;
      qaStatus?: QaStatus;
      qaFeedback?: string;
      error?: string;
    }>;
  };
  setInputs: (args: {
    postText?: string;
    brandingName?: string;
    brandingWebsite?: string;
  }) => { ok: boolean; postText: string; branding: UserBranding };
  planCarousel: (args?: {
    postText?: string;
    brandingName?: string;
    brandingWebsite?: string;
  }) => Promise<{
    ok: boolean;
    slideCount?: number;
    slides?: Array<{ id: string; slideNumber: number; title: string }>;
    reason?: string;
  }>;
  updateSlidePrompt: (args: {
    slideId?: string;
    slideNumber?: number;
    visualPrompt: string;
    textLabels?: string[];
  }) => { ok: boolean; slideId?: string; slideNumber?: number; reason?: string };
  generateSlide: (args: {
    slideId?: string;
    slideNumber?: number;
  }) => Promise<{
    ok: boolean;
    slideId?: string;
    slideNumber?: number;
    hasImage?: boolean;
    qaStatus?: QaStatus;
    qaFeedback?: string;
    reason?: string;
  }>;
  generateAllSlides: () => Promise<{
    ok: boolean;
    started?: boolean;
    pendingCount?: number;
    totalSlides?: number;
    reason?: string;
  }>;
  cancelGeneration: () => { ok: boolean; cancelled: boolean };
  exportPdf: () => Promise<{
    ok: boolean;
    exportedCount?: number;
    filename?: string;
    reason?: string;
  }>;
  openSettings: () => void;
}

declare global {
  interface Window {
    __CAROUSEL_AGENT_BRIDGE__?: CarouselAgentBridge;
  }
}
