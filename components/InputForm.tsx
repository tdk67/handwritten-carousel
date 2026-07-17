import React from 'react';
import { UserBranding } from '../types';
import { fileToBase64 } from '../utils';

interface InputFormProps {
  onPlan: (postText: string, screenshots: string[], branding: UserBranding) => void;
  isLoading: boolean;
}

export const InputForm: React.FC<InputFormProps> = ({ onPlan, isLoading }) => {
  const [postText, setPostText] = React.useState('');
  const [screenshots, setScreenshots] = React.useState<string[]>([]);
  const [branding, setBranding] = React.useState<UserBranding>({ name: 'TD', website: 'tdeak67.com' });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const base64s = await Promise.all(files.map(fileToBase64));
      setScreenshots(prev => [...prev, ...base64s]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim()) return;
    onPlan(postText, screenshots, branding);
  };

  return (
    <form onSubmit={handleSubmit} className="card-handwritten space-y-6">
      <span className="tape"></span>
      
      <div>
        <label className="block text-sm font-bold uppercase tracking-wide mb-2">
          LinkedIn Post Content
        </label>
        <textarea
          className="input-handwritten textarea-handwritten w-full h-40 p-4 resize-none"
          placeholder="Paste your LinkedIn post here..."
          value={postText}
          onChange={(e) => setPostText(e.target.value)}
        />
      </div>

      <div>
        <label className="block text-sm font-bold uppercase tracking-wide mb-2">
          Screenshots (Optional)
        </label>
        <input
          type="file"
          multiple
          accept="image/*"
          onChange={handleFileChange}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-2 file:border-solid file:border-current file:text-sm file:font-semibold file:bg-transparent file:text-inherit hover:opacity-80 cursor-pointer"
        />
        {screenshots.length > 0 && (
          <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
            {screenshots.map((s, idx) => (
              <img key={idx} src={s} alt="Preview" className="h-16 w-16 object-cover rounded border-2 border-current" />
            ))}
            <button 
              type="button" 
              onClick={() => setScreenshots([])}
              className="text-xs text-red-500 hover:underline font-bold"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-bold uppercase tracking-wide mb-2">
            Initials / Branding Name
          </label>
          <input
            type="text"
            className="input-handwritten"
            value={branding.name}
            onChange={(e) => setBranding({ ...branding, name: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm font-bold uppercase tracking-wide mb-2">
            Website
          </label>
          <input
            type="text"
            className="input-handwritten"
            value={branding.website}
            onChange={(e) => setBranding({ ...branding, website: e.target.value })}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !postText.trim()}
        className="btn-handwritten w-full mt-4"
      >
        {isLoading ? 'Planning Carousel...' : 'Generate Carousel Plan'}
      </button>
    </form>
  );
};
