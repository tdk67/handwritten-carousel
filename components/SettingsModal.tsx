import React from 'react';
import { ValidationResult } from '../services/openRouterClient';

interface SettingsModalProps {
  isOpen: boolean;
  initialApiKey: string;
  initialTextModel: string;
  initialImageModel: string;
  hasStoredKey: boolean;
  onValidateConfig: (
    apiKey: string,
    textModel: string,
    imageModel: string
  ) => Promise<ValidationResult>;
  onSave: (apiKey: string, textModel: string, imageModel: string) => Promise<void>;
  onForgetKey: () => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  initialApiKey,
  initialTextModel,
  initialImageModel,
  hasStoredKey,
  onValidateConfig,
  onSave,
  onForgetKey,
  onClose,
}) => {
  const [draftKey, setDraftKey] = React.useState(initialApiKey);
  const [draftTextModel, setDraftTextModel] = React.useState(initialTextModel);
  const [draftImageModel, setDraftImageModel] = React.useState(initialImageModel);
  const [isValidating, setIsValidating] = React.useState(false);
  const [validationResult, setValidationResult] = React.useState<(ValidationResult & { checked: boolean }) | null>(null);

  const dialogRef = React.useRef<HTMLDivElement>(null);
  const keyInputRef = React.useRef<HTMLInputElement>(null);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const wasOpenRef = React.useRef(false);

  // Sync transactional draft values strictly on closed -> open transition
  React.useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraftKey(initialApiKey);
      setDraftTextModel(initialTextModel);
      setDraftImageModel(initialImageModel);
      setValidationResult(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialApiKey, initialTextModel, initialImageModel]);

  // Manage initial focus, Escape key, and focus trap strictly on open/close transitions
  React.useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    keyInputRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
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
  }, [isOpen]);

  if (!isOpen) return null;

  const handleValidate = async () => {
    setIsValidating(true);
    setValidationResult(null);
    try {
      const res = await onValidateConfig(draftKey, draftTextModel, draftImageModel);
      setValidationResult({ ...res, checked: true });
    } catch (e: unknown) {
      setValidationResult({
        keyValid: false,
        textModelValid: false,
        imageModelValid: false,
        imageRegistryChecked: false,
        checked: true,
        error: e instanceof Error ? e.message : 'Failed to validate configuration.',
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(draftKey, draftTextModel, draftImageModel);
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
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
          onClick={() => onCloseRef.current()}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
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
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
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
              value={draftTextModel}
              onChange={(e) => setDraftTextModel(e.target.value)}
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
              value={draftImageModel}
              onChange={(e) => setDraftImageModel(e.target.value)}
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
              onClick={() => void handleValidate()}
              disabled={isValidating || !draftKey.trim()}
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
                onClick={() => {
                  setDraftKey('');
                  void onForgetKey();
                }}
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
