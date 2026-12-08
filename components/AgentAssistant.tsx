import React from 'react';
import { appConfig } from '../config';
import {
  ActionConfirmItem,
  AgentTraceEntry,
  CrusePresentation,
  streamAgentTurn,
  stripStreamingCruseFences,
  submitAgentAction,
} from '../services/agentService';
import { AgentRichMessage } from './AgentRichMessage';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  turnId?: string;
  presentation?: CrusePresentation | null;
}

interface PendingConfirmation {
  items: ActionConfirmItem[];
  resolve: (approved: boolean) => void;
}

interface AgentAssistantProps {
  apiKey: string;
  textModel: string;
  pendingSlideCount: number;
  isSettingsOpen: boolean;
  onOpenSettings: () => void;
  streamTurn?: typeof streamAgentTurn;
  submitAction?: typeof submitAgentAction;
}

const QUICK_PROMPTS = [
  'Check workspace state',
  'Sketch all pending slides',
  'Export carousel to PDF',
];

const PAID_ACTIONS = new Set(['plan_carousel', 'generate_slide', 'generate_all_slides']);
const MAX_TRACE_ENTRIES = 30;
let fallbackMsgSeq = 0;

function nextMessageId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  fallbackMsgSeq += 1;
  return `${prefix}-${fallbackMsgSeq}`;
}

function isPaidConfirmation(items: ActionConfirmItem[]): boolean {
  return items.some((item) => item.effect === 'irreversible' || PAID_ACTIONS.has(item.action));
}

function estimateCostHint(item: ActionConfirmItem, pendingSlideCount: number): string {
  const maxQa = appConfig.carousel.maxQaAttempts;
  const { minSlides, maxSlides } = appConfig.carousel;
  if (item.action === 'plan_carousel') {
    return `Estimated usage: 1 text/vision LLM completion (${minSlides}–${maxSlides} slides).`;
  }
  if (item.action === 'generate_slide') {
    return `Estimated usage: up to ${maxQa} image + ${maxQa} vision QA calls for 1 slide.`;
  }
  if (item.action === 'generate_all_slides') {
    const count = Math.max(0, pendingSlideCount);
    const maxCallsPerSlide = `${maxQa} image + ${maxQa} vision QA calls`;
    return count > 0
      ? `Estimated usage: up to ${maxCallsPerSlide} per slide × ${count} pending slide${count === 1 ? '' : 's'} (up to ${count * maxQa} image calls max).`
      : `Estimated usage: up to ${maxCallsPerSlide} per pending slide.`;
  }
  return item.effect === 'irreversible'
    ? 'Estimated usage: consumes OpenRouter API credits.'
    : 'Estimated usage: workspace or UI action.';
}

export const AgentAssistant: React.FC<AgentAssistantProps> = ({
  apiKey,
  textModel,
  pendingSlideCount,
  isSettingsOpen,
  onOpenSettings,
  streamTurn = streamAgentTurn,
  submitAction = submitAgentAction,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [input, setInput] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [isBusy, setIsBusy] = React.useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState('');
  const [pendingConfirm, setPendingConfirm] = React.useState<PendingConfirmation | null>(null);
  const [submittedActionIds, setSubmittedActionIds] = React.useState<Record<string, boolean>>({});
  const [traceEntries, setTraceEntries] = React.useState<AgentTraceEntry[]>([]);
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
  const approveBtnRef = React.useRef<HTMLButtonElement>(null);
  const pendingConfirmRef = React.useRef<PendingConfirmation | null>(null);
  pendingConfirmRef.current = pendingConfirm;

  const hadPendingConfirmRef = React.useRef(false);

  const closePanel = React.useCallback(() => {
    if (pendingConfirmRef.current) {
      pendingConfirmRef.current.resolve(false);
      setPendingConfirm(null);
    }
    setIsOpen(false);
    launcherRef.current?.focus();
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    if (!pendingConfirmRef.current) {
      inputRef.current?.focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSettingsOpen) return;
        e.preventDefault();
        if (pendingConfirmRef.current) {
          pendingConfirmRef.current.resolve(false);
          setPendingConfirm(null);
        } else {
          closePanel();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSettingsOpen, closePanel]);

  React.useEffect(() => {
    if (pendingConfirm) {
      hadPendingConfirmRef.current = true;
      approveBtnRef.current?.focus();
    } else if (hadPendingConfirmRef.current) {
      hadPendingConfirmRef.current = false;
      if (isOpen) {
        inputRef.current?.focus();
      }
    }
  }, [pendingConfirm, isOpen]);

  React.useEffect(() => {
    return () => {
      if (pendingConfirmRef.current) {
        pendingConfirmRef.current.resolve(false);
      }
    };
  }, []);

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
      const replyText = 'Please connect your OpenRouter API key in Settings first so I can run the agent network.';
      setMessages((prev) => [
        ...prev,
        { id: nextMessageId('u'), role: 'user', text: trimmed },
        { id: nextMessageId('a'), role: 'assistant', text: replyText },
      ]);
      setLiveAnnouncement(replyText);
      setInput('');
      return;
    }

    const userMsg: Message = { id: nextMessageId('u'), role: 'user', text: trimmed };
    const assistantId = nextMessageId('a');
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: 'assistant', text: '' }]);
    setInput('');
    setIsBusy(true);

    try {
      let accumulated = '';
      let visibleText = '';
      let finalTurnId: string | undefined;
      let finalPresentation: CrusePresentation | null | undefined;

      for await (const ev of streamTurn(
        trimmed,
        apiKey,
        textModel,
        setStatus,
        requestActionConfirmation
      )) {
        if (ev.type === 'trace') {
          setTraceEntries((prev) => [...prev, ev.entry].slice(-MAX_TRACE_ENTRIES));
        } else if (ev.type === 'delta') {
          accumulated += ev.text;
          visibleText = stripStreamingCruseFences(accumulated);
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, text: visibleText } : m))
          );
        } else if (ev.type === 'completed') {
          visibleText =
            typeof ev.text === 'string'
              ? ev.text
              : stripStreamingCruseFences(accumulated);
          finalTurnId = ev.turnId;
          finalPresentation = ev.presentation ?? null;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    text: visibleText,
                    turnId: finalTurnId,
                    presentation: finalPresentation,
                  }
                : m
            )
          );
        }
      }

      const finalText = visibleText.trim()
        ? visibleText
        : finalPresentation?.components?.length
          ? ''
          : 'Done. Check the workspace for updates.';

      if (finalText !== visibleText) {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, text: finalText } : m))
        );
      }
      setLiveAnnouncement(finalText || 'Agent reply complete with interactive widgets.');
    } catch (err: unknown) {
      const errText = `⚠️ ${err instanceof Error ? err.message : 'Agent request failed.'}`;
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, text: errText } : m))
      );
      setLiveAnnouncement(errText);
    } finally {
      setIsBusy(false);
      setStatus('');
    }
  };

  const handleCruseSubmission = async (
    turnId: string,
    componentId: string,
    label: string,
    values?: Record<string, unknown>
  ) => {
    if (isBusy) return;
    setIsBusy(true);
    const key = `${turnId}:${componentId}`;
    try {
      const receipts = await submitAction(
        turnId,
        componentId,
        apiKey,
        textModel,
        setStatus,
        requestActionConfirmation,
        values
      );
      if (!receipts) {
        setMessages((prev) => [
          ...prev,
          { id: nextMessageId('a'), role: 'assistant', text: `Cancelled "${label}".` },
        ]);
        setLiveAnnouncement(`Cancelled ${label}.`);
        return;
      }
      setSubmittedActionIds((prev) => ({ ...prev, [key]: true }));
      const summary = receipts
        .map((r) => `${r.action.split('#').pop() || r.action}: ${r.status}${r.error ? ` (${r.error})` : ''}`)
        .join('; ');
      const receiptText = `Action "${label}" completed (${summary}).`;
      setMessages((prev) => [
        ...prev,
        { id: nextMessageId('a'), role: 'assistant', text: receiptText },
      ]);
      setLiveAnnouncement(receiptText);
    } catch (err: unknown) {
      const errText = `⚠️ ${err instanceof Error ? err.message : 'Action failed.'}`;
      setMessages((prev) => [
        ...prev,
        { id: nextMessageId('a'), role: 'assistant', text: errText },
      ]);
      setLiveAnnouncement(errText);
    } finally {
      setIsBusy(false);
      setStatus('');
    }
  };

  const sendBlocked = isBusy || !input.trim();
  const confirmTitle = pendingConfirm && isPaidConfirmation(pendingConfirm.items)
    ? 'Confirm OpenRouter Action (Uses API Credits)'
    : 'Confirm Workspace Action';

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
              <h2 className="text-lg font-extrabold leading-tight">CarouselGen Agent</h2>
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
                onClick={closePanel}
                className="hand text-lg font-bold px-2 hover:scale-110 transition-transform"
                aria-label="Close Agent Assistant"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {liveAnnouncement}
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto py-3 space-y-3 min-h-[220px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 text-sm border-2 border-current rounded-[10px_4px_8px_5px/4px_8px_5px_10px] ${
                  m.role === 'user'
                    ? 'ml-6 bg-[var(--wash-a)] font-semibold whitespace-pre-wrap'
                    : 'mr-4 bg-white'
                }`}
              >
                {m.role === 'user' ? (
                  m.text
                ) : (
                  <AgentRichMessage
                    text={m.text}
                    turnId={m.turnId}
                    presentation={m.presentation}
                    isBusy={isBusy}
                    submittedActionIds={submittedActionIds}
                    onActionClick={(turnId, componentId, label) =>
                      void handleCruseSubmission(turnId, componentId, label)
                    }
                    onFormSubmit={(turnId, componentId, values, label) =>
                      void handleCruseSubmission(turnId, componentId, label, values)
                    }
                    onChoiceSelect={(choiceText) => void sendMessage(choiceText)}
                  />
                )}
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
                  {confirmTitle}
                </div>
                {pendingConfirm.items.map((item, idx) => (
                  <div key={idx} className="text-xs bg-white/90 p-2 rounded border border-current space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold font-mono">{item.action || 'Action'}</span>
                      {item.effect && (
                        <span className="hand text-[11px] uppercase px-1.5 py-0.5 rounded bg-[var(--wash-a)] border border-current">
                          {item.effect}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-[var(--ink-soft)] leading-snug">{item.description}</p>
                    )}
                    {item.origin && (
                      <div className="text-[11px] text-[var(--ink-soft)]">
                        Origin: <span className="font-mono">{item.origin}</span>
                      </div>
                    )}
                    <div className="text-[11px] font-semibold text-[var(--ink)]">
                      {estimateCostHint(item, pendingSlideCount)}
                    </div>
                    {item.arguments && Object.keys(item.arguments).length > 0 && (
                      <pre className="mt-1 text-[11px] overflow-x-auto whitespace-pre-wrap bg-[var(--paper)] p-1.5 rounded border border-current/20">
                        {JSON.stringify(item.arguments, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <button
                    ref={approveBtnRef}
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

          {traceEntries.length > 0 && (
            <details className="pb-2 text-xs">
              <summary className="hand font-bold text-[var(--ink-soft)] cursor-pointer select-none">
                Agent Activity Log ({traceEntries.length})
              </summary>
              <ul className="mt-1 max-h-24 overflow-y-auto space-y-0.5 pl-3 text-[11px] text-[var(--ink-soft)] border-l-2 border-current/30">
                {traceEntries.map((entry, idx) => (
                  <li key={`${entry.id}:${entry.status}:${idx}`}>
                    <span className="font-mono font-semibold">{entry.name}</span> · {entry.status}
                    {entry.detail ? ` — ${entry.detail.slice(0, 80)}` : ''}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap gap-1.5 pb-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                aria-disabled={isBusy}
                onClick={() => {
                  if (!isBusy) void sendMessage(q);
                }}
                className={`hand text-xs font-bold px-2 py-1 border border-current rounded bg-[var(--wash-c)] hover:opacity-80 ${
                  isBusy ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!sendBlocked) void sendMessage(input);
            }}
            className="flex gap-2 pt-2 border-t-2 border-dashed border-current"
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Ask the CarouselGen Agent"
              aria-disabled={isBusy}
              readOnly={isBusy}
              className={`input-handwritten flex-1 text-sm py-2 px-3 ${isBusy ? 'opacity-70' : ''}`}
              placeholder="Ask the agent to plan, edit, or sketch…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              aria-disabled={sendBlocked}
              className={`btn-handwritten text-sm py-2 px-4 ${sendBlocked ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
