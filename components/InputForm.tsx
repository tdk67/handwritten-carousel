import React from 'react';
import { UserBranding } from '../types';
import { fileToBase64 } from '../utils';

interface InputFormProps {
  postText: string;
  screenshots: string[];
  branding: UserBranding;
  isLoading: boolean;
  onChangePostText: (val: string) => void;
  onChangeScreenshots: React.Dispatch<React.SetStateAction<string[]>>;
  onChangeBranding: (val: UserBranding) => void;
  onError: (message: string) => void;
  onPlan: () => void;
}

export const InputForm: React.FC<InputFormProps> = ({
  postText,
  screenshots,
  branding,
  isLoading,
  onChangePostText,
  onChangeScreenshots,
  onChangeBranding,
  onError,
  onPlan,
}) => {
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    try {
      const base64s = await Promise.all(files.map(fileToBase64));
      onChangeScreenshots((prev) => [...prev, ...base64s]);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to load screenshot image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim()) return;
    onPlan();
  };

  return (
    <form onSubmit={handleSubmit} className="card-handwritten space-y-6">
      <span className="tape"></span>

      <div>
        <label htmlFor="linkedin-post-input" className="block text-sm font-bold uppercase tracking-wide mb-2">
          LinkedIn Post Content
        </label>
        <textarea
          id="linkedin-post-input"
          className="input-handwritten textarea-handwritten w-full h-40 p-4 resize-none"
          placeholder="Paste your LinkedIn post here..."
          value={postText}
          onChange={(e) => onChangePostText(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="screenshots-input" className="block text-sm font-bold uppercase tracking-wide mb-2">
          Screenshots (Optional · PNG, JPEG, WebP up to 5 MB)
        </label>
        <input
          id="screenshots-input"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="block w-full text-sm text-[var(--ink-soft)] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-2 file:border-solid file:border-current file:text-sm file:font-semibold file:bg-transparent file:text-inherit hover:opacity-80 cursor-pointer"
        />
        {screenshots.length > 0 && (
          <div className="flex gap-2 mt-4 overflow-x-auto pb-2 items-center">
            {screenshots.map((s, idx) => (
              <img
                key={idx}
                src={s}
                alt={`Uploaded screenshot ${idx + 1}`}
                className="h-16 w-16 object-cover rounded border-2 border-current"
              />
            ))}
            <button
              type="button"
              onClick={() => onChangeScreenshots([])}
              className="text-xs text-red-700 hover:underline font-bold"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="branding-name-input" className="block text-sm font-bold uppercase tracking-wide mb-2">
            Initials / Branding Name (Optional)
          </label>
          <input
            id="branding-name-input"
            type="text"
            className="input-handwritten"
            placeholder="e.g. Your Name or Initials"
            value={branding.name}
            onChange={(e) => onChangeBranding({ ...branding, name: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="branding-website-input" className="block text-sm font-bold uppercase tracking-wide mb-2">
            Website (Optional)
          </label>
          <input
            id="branding-website-input"
            type="text"
            className="input-handwritten"
            placeholder="e.g. yoursite.com"
            value={branding.website}
            onChange={(e) => onChangeBranding({ ...branding, website: e.target.value })}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !postText.trim()}
        aria-busy={isLoading}
        className="btn-handwritten w-full mt-4"
      >
        {isLoading ? 'Designing Storyboard...' : 'Plan Carousel Slides'}
      </button>
    </form>
  );
};
