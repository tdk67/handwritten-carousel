import React from 'react';
import { SlideData } from '../types';

interface SlideItemProps {
  slide: SlideData;
  index: number;
  onUpdatePrompt: (id: string, newPrompt: string) => void;
  onRegenerate: (id: string) => void;
}

export const SlideItem: React.FC<SlideItemProps> = ({ slide, index, onUpdatePrompt, onRegenerate }) => {
  return (
    <div className="card-handwritten flex flex-col md:flex-row gap-6 p-6 items-stretch">
      <span className="tape"></span>
      
      {/* Visual Canvas Panel */}
      <div className="w-full md:w-1/2 bg-white flex items-center justify-center min-h-[400px] relative border-2 border-solid border-current rounded-[12px_15px_12px_15px/15px_12px_15px_12px] overflow-hidden">
        {slide.isGenerating ? (
          <div className="flex flex-col items-center gap-3">
            <svg className="w-12 h-12 text-current animate-spin" viewBox="0 0 50 50" stroke="currentColor" strokeWidth="3" fill="none">
              <circle cx="25" cy="25" r="20" strokeDasharray="90 150" strokeLinecap="round" />
            </svg>
            <span className="hand font-bold text-lg animate-pulse">Scribbling diagram...</span>
          </div>
        ) : slide.imageUrl ? (
          <img src={slide.imageUrl} alt={`Slide ${index + 1}`} className="w-full h-full object-contain" />
        ) : (
          <div className="text-center p-8">
            <span className="hand text-lg italic text-gray-500 block">No whiteboard drawing yet</span>
            <span className="text-xs text-gray-400 mt-2 block">Click the button below to draw this slide</span>
          </div>
        )}
      </div>

      {/* Control Panel */}
      <div className="w-full md:w-1/2 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <span className="hand px-3 py-1 bg-[var(--wash-a)] border-2 border-solid border-current text-xs font-bold rounded-[8px_4px_6px_3px/4px_6px_3px_8px] uppercase tracking-wider">
              Slide {index + 1}
            </span>
            <span className="hand font-bold text-sm text-gray-500">{slide.title}</span>
          </div>
          
          <label className="block text-xs font-bold uppercase tracking-wider mb-2">
            Whiteboard Content &amp; Layout Prompt
          </label>
          <textarea
            className="input-handwritten textarea-handwritten w-full h-32 p-3 text-sm resize-none mb-4"
            value={slide.visualPrompt}
            onChange={(e) => onUpdatePrompt(slide.id, e.target.value)}
          />

          {slide.textLabels && slide.textLabels.length > 0 && (
            <div className="mb-6">
              <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                Spelling Check Targets
              </label>
              <div className="flex flex-wrap gap-2">
                {slide.textLabels.map((label, idx) => (
                  <span 
                    key={idx} 
                    className="hand px-2.5 py-1 bg-[var(--wash-c)] text-xs font-bold border-2 border-solid border-current rounded-[6px_3px_5px_2px/3px_5px_2px_6px]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          {slide.error && (
            <div className="mb-3 text-sm text-red-500 font-bold hand">
              ⚠️ Error: {slide.error}
            </div>
          )}
          
          <button
            onClick={() => onRegenerate(slide.id)}
            disabled={slide.isGenerating}
            className="btn-handwritten w-full flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 0 0-3.7-3.7 48.656 48.656 0 0 0-7.324 0 4.006 4.006 0 0 0-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3-3-3M3 12c0 1.232.046 2.453.138 3.662a4.006 4.006 0 0 0 3.7 3.7 48.656 48.656 0 0 0 7.324 0 4.006 4.006 0 0 0 3.7-3.7c.017-.22.032-.441.046-.662M3 12l-3 3m3-3 3 3" />
            </svg>
            {slide.imageUrl ? 'Re-sketch drawing' : 'Sketch drawing'}
          </button>
        </div>
      </div>
    </div>
  );
};
