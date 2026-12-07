import React from 'react';
import { ValidationResult } from '../services/openRouterClient';

interface SettingsModalProps {
  isOpen: boolean;
  apiKeyInput: string;
  textModel: string;
  imageModel: string;
  hasStoredKey: boolean;
  isValidating: boolean;
  validationResult: (ValidationResult & { checked: boolean }) | null;
  onChangeApiKey: (val: string) => void;
  onChangeTextModel: (val: string) => void;
  onChangeImageModel: (val: string) => void;
  onValidate: () => void;
  onSave: (e: React.FormEvent) => void;
  onForgetKey: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  apiKeyInput,
  textModel,
  imageModel,
  hasStoredKey,
  isValidating,
  validationResult,
  onChangeApiKey,
  onChangeTextModel,
  onChangeImageModel,
  onValidate,
  onSave,
  onForgetKey,
  onClose,
}) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const keyInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    keyInputRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevFocused?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="card-handwritten max-w-md w-full p-8 relative"
      >
        <span className="tape"></span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close OpenRouter Settings"
          className="absolute top-4 right-4 hand text-2xl font-bold hover:scale-110 transition-transform"
        >
          ✕
        </button>

        <h2 id="settings-modal-title" className="text-2xl font-bold mb-2">
          OpenRouter Settings
        </h2>
        <p className="text-sm text-[var(--ink-soft)] mb-6">
          Your API key and model preferences are stored locally in your browser&apos;s IndexedDB and sent only to OpenRouter.
        </p>

        <form onSubmit={onSave} className="space-y-4">
          <div>
            <label htmlFor="settings-api-key" className="block text-xs font-bold uppercase tracking-wider mb-2">
              OpenRouter API Key
            </label>
            <input
              ref={keyInputRef}
              id="settings-api-key"
              type="password"
              className="input-handwritten w-full"
              placeholder="sk-or-v1-..."
              value={apiKeyInput}
              onChange={(e) => onChangeApiKey(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="settings-text-model" className="block text-xs font-bold uppercase tracking-wider mb-2">
              Text &amp; QA Model
            </label>
            <input
              id="settings-text-model"
              type="text"
              className="input-handwritten w-full"
              value={textModel}
              onChange={(e) => onChangeTextModel(e.target.value)}
              required
            />
            <span className="text-xs text-[var(--ink-soft)] block mt-1">
              Must support vision for slide spelling QA.
            </span>
          </div>

          <div>
            <label htmlFor="settings-image-model" className="block text-xs font-bold uppercase tracking-wider mb-2">
              Image Generation Model
            </label>
            <input
              id="settings-image-model"
              type="text"
              className="input-handwritten w-full"
              value={imageModel}
              onChange={(e) => onChangeImageModel(e.target.value)}
              required
            />
          </div>

          {validationResult && (
            <div
              role="status"
              aria-live="polite"
              className={`p-3 rounded border-2 border-current text-xs space-y-1 ${
                validationResult.keyValid && validationResult.textModelValid && validationResult.imageModelValid
                  ? 'bg-[var(--wash-c)]'
                  : 'bg-[var(--wash-b)]'
              }`}
            >
              <div className="font-bold flex items-center gap-1">
                <span>{validationResult.keyValid ? '✅' : '❌'}</span>
                <span>API Key {validationResult.keyValid ? 'Valid' : 'Invalid'}</span>
              </div>
              {validationResult.keyValid && (
                <>
                  <div className="flex items-center gap-1">
                    <span>{validationResult.textModelValid ? '✅' : '❌'}</span>
                    <span>Text/QA Model {validationResult.textModelValid ? 'Available' : 'Not Found'}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span>{validationResult.imageModelValid ? '✅' : '❌'}</span>
                    <span>
                      Image Model {validationResult.imageModelValid ? 'Available' : 'Not Found'}{' '}
                      {validationResult.imageRegistryChecked ? '(Image Registry)' : '(Model Catalog)'}
                    </span>
                  </div>
                </>
              )}
              {validationResult.error && (
                <div className="text-red-700 font-semibold mt-1">{validationResult.error}</div>
              )}
            </div>
          )}

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onValidate}
              disabled={isValidating || !apiKeyInput.trim()}
              className="btn-handwritten secondary flex-1 text-sm py-2"
            >
              {isValidating ? 'Checking…' : 'Validate Setup'}
            </button>
            <button type="submit" className="btn-handwritten flex-1 text-sm py-2">
              Save &amp; Connect
            </button>
          </div>

          {hasStoredKey && (
            <div className="pt-2 border-t border-dashed border-current flex justify-end">
              <button
                type="button"
                onClick={onForgetKey}
                className="hand text-sm font-bold text-red-700 hover:underline"
              >
                Forget Stored Key
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
