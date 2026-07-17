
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
}

export interface UserBranding {
  name: string;
  website: string;
}

export interface AppState {
  postText: string;
  screenshots: string[]; // base64 strings
  branding: UserBranding;
  slides: SlideData[];
  isPlanning: boolean;
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}
