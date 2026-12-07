import React from 'react';
import { ActionConfirmItem, streamAgentTurn } from '../services/agentService';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface PendingConfirmation {
  items: ActionConfirmItem[];
  resolve: (approved: boolean) => void;
}

interface AgentAssistantProps {
  apiKey: string;
  textModel: string;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  'Check workspace state',
  'Sketch all pending slides',
  'Export carousel to PDF',
];

export const AgentAssistant: React.FC<AgentAssistantProps> = ({
  apiKey,
  textModel,
  onOpenSettings,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [input, setInput] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [isBusy, setIsBusy] = React.useState(false);
  const [pendingConfirm, setPendingConfirm] = React.useState<PendingConfirmation | null>(null);
  const [messages, setMessages] = React.useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am the CarouselGen Agent. Ask me to check your workspace, plan a carousel from a post, edit a slide prompt, sketch slides, or export your PDF.',
    },
  ]);

  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const launcherRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pendingConfirm) {
          pendingConfirm.resolve(false);
          setPendingConfirm(null);
        } else {
          setIsOpen(false);
          launcherRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, pendingConfirm]);

  React.useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, status, isOpen, pendingConfirm]);

  const requestActionConfirmation = React.useCallback((items: ActionConfirmItem[]): Promise<boolean> => {
    return new Promise((resolve) => {
      setPendingConfirm({ items, resolve });
    });
  }, []);

  const handleConfirmDecision = (approved: boolean) => {
    if (!pendingConfirm) return;
    pendingConfirm.resolve(approved);
    setPendingConfirm(null);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isBusy) return;

    if (!apiKey.trim()) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: trimmed },
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Please connect your OpenRouter API key in Settings first so I can run the agent network.',
        },
      ]);
      setInput('');
      return;
    }

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const assistantId = `a-${Date.now() + 1}`;
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: 'assistant', text: '' }]);
    setInput('');
    setIsBusy(true);

    try {
      let accumulated = '';
      for await (const chunk of streamAgentTurn(
        trimmed,
        apiKey,
        textModel,
        setStatus,
        requestActionConfirmation
      )) {
        accumulated += chunk;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: accumulated } : m))
        );
      }
      if (!accumulated.trim()) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: 'Done. Check the workspace for updates.' } : m
          )
        );
      }
    } catch (err: unknown) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, text: `⚠️ ${err instanceof Error ? err.message : 'Agent request failed.'}` }
            : m
        )
      );
    } finally {
      setIsBusy(false);
      setStatus('');
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!isOpen ? (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setIsOpen(true)}
          className="btn-handwritten flex items-center gap-2 shadow-lg"
          aria-label="Open CarouselGen Agent Assistant"
        >
          <span aria-hidden="true">🤖</span>
          <span>Agent Assistant</span>
        </button>
      ) : (
        <div
          role="region"
          aria-label="CarouselGen Agent Assistant"
          className="card-handwritten w-[calc(100vw-2rem)] sm:w-[400px] max-h-[540px] flex flex-col p-4 relative shadow-2xl"
          style={{ background: 'var(--paper-card)' }}
        >
          <span className="tape"></span>

          <div className="flex items-center justify-between pb-3 border-b-2 border-dashed border-current">
            <div>
              <h3 className="text-lg font-extrabold leading-tight">CarouselGen Agent</h3>
              <span className="hand text-xs text-[var(--ink-soft)]">
                Open Agentic Web · {apiKey ? 'OpenRouter Ready' : 'Key Needed'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!apiKey && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="hand text-xs font-bold px-2 py-1 border-2 border-current rounded bg-[var(--wash-b)]"
                >
                  Connect Key
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  launcherRef.current?.focus();
                }}
                className="hand text-lg font-bold px-2 hover:scale-110 transition-transform"
                aria-label="Close Agent Assistant"
              >
                ✕
              </button>
            </div>
          </div>

          <div ref={listRef} aria-live="polite" className="flex-1 overflow-y-auto py-3 space-y-3 min-h-[220px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 text-sm whitespace-pre-wrap border-2 border-current rounded-[10px_4px_8px_5px/4px_8px_5px_10px] ${
                  m.role === 'user'
                    ? 'ml-6 bg-[var(--wash-a)] font-semibold'
                    : 'mr-4 bg-white'
                }`}
              >
                {m.text || (isBusy ? '…' : '')}
              </div>
            ))}

            {pendingConfirm && (
              <div
                role="alertdialog"
                aria-modal="false"
                aria-labelledby="agent-confirm-title"
                className="p-3 border-2 border-current rounded bg-[var(--wash-b)] space-y-2"
              >
                <div id="agent-confirm-title" className="font-bold text-xs uppercase tracking-wider">
                  Confirm OpenRouter Action (Uses API Credits)
                </div>
                {pendingConfirm.items.map((item, idx) => (
                  <div key={idx} className="text-xs bg-white/80 p-2 rounded border border-current">
                    <div className="font-bold">{item.name || 'Action'}</div>
                    {item.arguments && Object.keys(item.arguments).length > 0 && (
                      <pre className="mt-1 text-[11px] overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(item.arguments, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleConfirmDecision(true)}
                    className="btn-handwritten text-xs py-1 px-3 flex-1"
                  >
                    Approve &amp; Run
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmDecision(false)}
                    className="btn-handwritten secondary text-xs py-1 px-3 flex-1"
                  >
                    Decline
                  </button>
                </div>
              </div>
            )}

            {status && (
              <div role="status" className="hand text-xs font-bold text-[var(--ink-soft)] animate-pulse px-1">
                ⚙️ {status}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 pb-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isBusy}
                onClick={() => sendMessage(q)}
                className="hand text-xs font-bold px-2 py-1 border border-current rounded bg-[var(--wash-c)] hover:opacity-80 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2 pt-2 border-t-2 border-dashed border-current"
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Ask the CarouselGen Agent"
              className="input-handwritten flex-1 text-sm py-2 px-3"
              placeholder="Ask the agent to plan, edit, or sketch…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isBusy}
            />
            <button
              type="submit"
              disabled={isBusy || !input.trim()}
              className="btn-handwritten text-sm py-2 px-4"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
