import React from 'react';
import { appConfig } from '../config';
import { SlideData } from '../types';

interface SlideItemProps {
  slide: SlideData;
  index: number;
  onUpdatePrompt: (id: string, newPrompt: string) => void;
  onUpdateLabels: (id: string, newLabels: string[]) => void;
  onRegenerate: (id: string) => void;
}

function QaBadge({ status, attempts, feedback }: { status?: SlideData['qaStatus']; attempts?: number; feedback?: string }) {
  if (!status) return null;
  const maxAttempts = appConfig.carousel.maxQaAttempts;
  const styles: Record<NonNullable<SlideData['qaStatus']>, string> = {
    passed: 'bg-[var(--wash-c)] text-[var(--ink)]',
    failed: 'bg-[var(--wash-b)] text-red-800',
    skipped: 'bg-gray-100 text-[var(--ink-soft)]',
  };
  const label: Record<NonNullable<SlideData['qaStatus']>, string> = {
    passed: `✅ Spelling QA Passed (${attempts ?? 1}x)`,
    failed: `⚠️ QA Issues After ${attempts ?? maxAttempts}x`,
    skipped: 'ℹ️ QA Skipped',
  };

  return (
    <div className="mb-4">
      <span className={`hand inline-block px-2.5 py-1 text-xs font-bold border-2 border-current rounded ${styles[status]}`}>
        {label[status]}
      </span>
      {feedback && (
        <p className="text-xs text-[var(--ink-soft)] mt-1">{feedback}</p>
      )}
    </div>
  );
}

export const SlideItem: React.FC<SlideItemProps> = ({
  slide,
  index,
  onUpdatePrompt,
  onUpdateLabels,
  onRegenerate,
}) => {
  const promptId = `slide-prompt-${slide.id}`;
  const labelsId = `slide-labels-${slide.id}`;
  const canonicalLabels = (slide.textLabels || []).join(', ');
  const [labelsDraft, setLabelsDraft] = React.useState(canonicalLabels);

  React.useEffect(() => {
    setLabelsDraft(canonicalLabels);
  }, [slide.id, canonicalLabels]);

  const commitLabels = () => {
    const parsed = labelsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateLabels(slide.id, parsed);
    setLabelsDraft(parsed.join(', '));
  };

  return (
    <div className="card-handwritten flex flex-col md:flex-row gap-6 p-6 items-stretch">
      <span className="tape"></span>

      {/* Visual Canvas Panel */}
      <div
        aria-busy={slide.isGenerating}
        className="w-full md:w-1/2 bg-white flex items-center justify-center min-h-[400px] relative border-2 border-solid border-current rounded-[12px_15px_12px_15px/15px_12px_15px_12px] overflow-hidden"
      >
        {slide.isGenerating ? (
          <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
            <svg className="w-12 h-12 text-current animate-spin" viewBox="0 0 50 50" stroke="currentColor" strokeWidth="3" fill="none" aria-hidden="true">
              <circle cx="25" cy="25" r="20" strokeDasharray="90 150" strokeLinecap="round" />
            </svg>
            <span className="hand font-bold text-lg animate-pulse">Scribbling diagram...</span>
          </div>
        ) : slide.imageUrl ? (
          <img src={slide.imageUrl} alt={`Slide ${index + 1}: ${slide.title}`} className="w-full h-full object-contain" />
        ) : (
          <div className="text-center p-8">
            <span className="hand text-lg italic text-[var(--ink-soft)] block">No whiteboard drawing yet</span>
            <span className="text-xs text-[var(--ink-soft)] mt-2 block">Click the button below to draw this slide</span>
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
            <span className="hand font-bold text-sm text-[var(--ink-soft)]">{slide.title}</span>
          </div>

          <label htmlFor={promptId} className="block text-xs font-bold uppercase tracking-wider mb-2">
            Whiteboard Content &amp; Layout Prompt
          </label>
          <textarea
            id={promptId}
            className="input-handwritten textarea-handwritten w-full h-32 p-3 text-sm resize-none mb-4"
            value={slide.visualPrompt}
            onChange={(e) => onUpdatePrompt(slide.id, e.target.value)}
          />

          <div className="mb-4">
            <label htmlFor={labelsId} className="block text-xs font-bold uppercase tracking-wider mb-2">
              Spelling Check Targets (comma-separated)
            </label>
            <input
              id={labelsId}
              type="text"
              className="input-handwritten w-full text-sm py-2 px-3"
              value={labelsDraft}
              onChange={(e) => setLabelsDraft(e.target.value)}
              onBlur={commitLabels}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitLabels();
                }
              }}
              placeholder="Exact words to verify on the whiteboard"
            />
          </div>

          <QaBadge status={slide.qaStatus} attempts={slide.qaAttempts} feedback={slide.qaFeedback} />
        </div>

        <div>
          {slide.error && (
            <div role="alert" className="mb-3 text-sm text-red-700 font-bold hand">
              ⚠️ Error: {slide.error}
            </div>
          )}

          <button
            type="button"
            onClick={() => onRegenerate(slide.id)}
            disabled={slide.isGenerating}
            className="btn-handwritten w-full"
            style={{
              background: slide.imageUrl ? 'var(--wash-a)' : 'var(--paint-b)',
            }}
          >
            {slide.isGenerating ? 'Drawing...' : slide.imageUrl ? 'Regenerate Whiteboard' : 'Sketch Whiteboard'}
          </button>
        </div>
      </div>
    </div>
  );
};
