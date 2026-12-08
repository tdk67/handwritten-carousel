import { appConfig } from '../config';

export interface ActionConfirmItem {
  action: string;
  description?: string;
  origin?: string;
  effect?: string;
  arguments?: Record<string, unknown>;
}

export interface CruseTableComponent {
  id: string;
  kind: 'table';
  columns: string[];
  rows: Array<Array<string | number | boolean | null>>;
}

export interface CruseInfoComponent {
  id: string;
  kind: 'info';
  fields: Record<string, string | number | boolean | null>;
}

export interface CruseReportComponent {
  id: string;
  kind: 'report';
  markdown: string;
}

export interface CruseActionComponent {
  id: string;
  kind: 'action';
  action: string;
  label?: string;
  arguments?: Record<string, unknown>;
}

export interface CruseChoiceComponent {
  id: string;
  kind: 'choice';
  options: Array<{ label?: string; value?: string; description?: string }>;
}

export interface CruseConfirmComponent {
  id: string;
  kind: 'confirm';
  confirmText: string;
  confirmLabel?: string;
}

export interface CruseFormFieldSchema {
  type?: 'string' | 'number' | 'integer' | 'boolean' | 'array';
  title?: string;
  description?: string;
  enum?: Array<string | number | boolean>;
  default?: unknown;
}

export interface CruseFormComponent {
  id: string;
  kind: 'form';
  title?: string;
  submitLabel?: string;
  schema: {
    properties: Record<string, CruseFormFieldSchema>;
    required?: string[];
  };
  submit?: {
    label?: string;
    actions?: Array<{
      action: string;
      arguments?: Record<string, unknown>;
      inputs?: Record<string, string>;
    }>;
  };
}

export interface CruseUnsupportedComponent {
  id: string;
  kind: string;
  title?: string;
}

export type CruseComponent =
  | CruseTableComponent
  | CruseInfoComponent
  | CruseReportComponent
  | CruseActionComponent
  | CruseChoiceComponent
  | CruseConfirmComponent
  | CruseFormComponent
  | CruseUnsupportedComponent;

export interface CrusePresentation {
  version: number;
  components: CruseComponent[];
}

export interface AgentTraceEntry {
  id: string;
  kind: 'agent' | 'tool';
  name: string;
  status: 'started' | 'completed' | 'failed';
  detail?: string;
  timestamp: number;
}

export type AgentStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'trace'; entry: AgentTraceEntry }
  | {
      type: 'completed';
      turnId?: string;
      text?: string;
      presentation?: CrusePresentation | null;
    };

export interface ActionReceipt {
  action: string;
  requestId?: string;
  status: string;
  result?: unknown;
  error?: string;
}

interface RuntimeTurnEvent {
  type: string;
  id?: string;
  seq?: number;
  timestamp?: number;
  turnId?: string;
  visibility?: string;
  delta?: string;
  tool?: { name?: string };
  source?: { agent?: string };
  resultPreview?: string;
  error?: string;
  result?: {
    turnId?: string;
    text?: string;
    presentation?: CrusePresentation | null;
  };
}

interface RuntimeEngine {
  onConsent: ((info: { peerOrigin?: string }) => Promise<string>) | null;
  onLinkRequired: (() => Promise<string | null>) | null;
  onActionConfirm: ((items: ActionConfirmItem[]) => Promise<boolean>) | null;
  top?: { base?: string; network?: { name?: string; findFrontMan?: () => string } };
  actions?: { catalog?: (arg: { base?: string; network?: string }) => Array<{ name: string }> };
  loadTop: () => Promise<unknown>;
  streamTurn: (userText: string) => AsyncIterable<RuntimeTurnEvent>;
  submitActions?: (args: {
    turnId: string;
    componentId: string;
    values?: Record<string, unknown>;
  }) => Promise<ActionReceipt[] | null>;
}

let cachedKey = '';
let cachedEngine: RuntimeEngine | null = null;

export function resetAgentEngine(): void {
  cachedKey = '';
  cachedEngine = null;
}

export function stripStreamingCruseFences(raw: string): string {
  if (!raw) return '';
  let out = raw.replace(/```cruse-ui[\s\S]*?```/gi, '').trim();
  const incompleteIdx = out.search(/```cruse-ui/i);
  if (incompleteIdx >= 0) {
    out = out.slice(0, incompleteIdx).trim();
  }
  return out;
}

async function getOrCreateEngine(
  apiKey: string,
  textModel: string,
  onStatus?: (statusText: string) => void,
  onActionConfirm?: (items: ActionConfirmItem[]) => Promise<boolean>
): Promise<RuntimeEngine> {
  const cleanKey = apiKey.trim();
  const cleanModel = textModel.trim();
  if (!cleanModel) {
    throw new Error('Text model is not configured in Settings.');
  }
  const cacheSignature = `${cleanModel}::${cleanKey}`;

  if (cachedEngine && cachedKey === cacheSignature) {
    if (onActionConfirm) {
      cachedEngine.onActionConfirm = onActionConfirm;
    }
    return cachedEngine;
  }

  const runtimeUrl = appConfig.agent.runtimeUrl;
  const runtimeMod = (await import(/* @vite-ignore */ runtimeUrl)) as {
    Engine: new (opts: Record<string, unknown>) => RuntimeEngine;
    TraceBus: new () => unknown;
  };

  const trace = new runtimeMod.TraceBus();
  const engine = new runtimeMod.Engine({
    originUrl: window.location.origin,
    trace,
    sandboxWorkerUrl: appConfig.agent.sandboxWorkerUrl,
    byokKey: cleanKey,
    routerOverride: appConfig.openRouter.baseUrl,
    modelOverride: cleanModel,
  });

  engine.onConsent = async ({ peerOrigin }) => {
    onStatus?.(`Declined external peer request to ${peerOrigin || 'unknown origin'}.`);
    return 'decline';
  };
  engine.onLinkRequired = async () => null;
  engine.onActionConfirm = onActionConfirm ?? (async () => false);

  await engine.loadTop();

  const netName = engine.top?.network?.name || '';
  const frontMan = engine.top?.network?.findFrontMan?.() || '';
  const actionNames = (
    engine.actions?.catalog?.({ base: engine.top?.base, network: netName }) || []
  ).map((a) => a.name);

  (window as unknown as { __carouselAgentMeta?: unknown }).__carouselAgentMeta = Object.freeze({
    networkName: netName,
    frontMan,
    actionNames: Object.freeze(actionNames),
  });

  cachedEngine = engine;
  cachedKey = cacheSignature;
  return engine;
}

export async function* streamAgentTurn(
  userMessage: string,
  apiKey: string,
  textModel: string,
  onStatus?: (statusText: string) => void,
  onActionConfirm?: (items: ActionConfirmItem[]) => Promise<boolean>
): AsyncGenerator<AgentStreamEvent, void, unknown> {
  if (!apiKey.trim()) {
    throw new Error('OpenRouter API key is not connected yet. Click "Connect OpenRouter" first.');
  }

  const engine = await getOrCreateEngine(apiKey, textModel, onStatus, onActionConfirm);

  try {
    onStatus?.('Thinking…');
    for await (const ev of engine.streamTurn(userMessage)) {
      const ts = typeof ev.timestamp === 'number' ? ev.timestamp : Date.now();
      if ((ev.type === 'agent.started' || ev.type === 'agent.completed' || ev.type === 'agent.failed') && ev.source?.agent) {
        if (ev.type === 'agent.started' && ev.source.agent !== 'carousel_concierge') {
          onStatus?.(`Consulting ${ev.source.agent.replace(/_/g, ' ')}…`);
        }
        const agentStatus: AgentTraceEntry['status'] =
          ev.type === 'agent.failed' ? 'failed' : ev.type === 'agent.completed' ? 'completed' : 'started';
        yield {
          type: 'trace',
          entry: {
            id: ev.id ? `${ev.id}:${ev.type}` : `agent-${agentStatus}-${ev.seq ?? ts}`,
            kind: 'agent',
            name: ev.source.agent,
            status: agentStatus,
            detail: ev.error,
            timestamp: ts,
          },
        };
      } else if (ev.type === 'tool.started') {
        const rawTool = ev.tool?.name || 'action';
        const label = rawTool.replace(/^website_/, '').replace(/_/g, ' ');
        onStatus?.(`Running ${label}…`);
        yield {
          type: 'trace',
          entry: {
            id: ev.id ? `${ev.id}:${ev.type}` : `tool-start-${ev.seq ?? ts}`,
            kind: 'tool',
            name: rawTool,
            status: 'started',
            timestamp: ts,
          },
        };
      } else if (ev.type === 'tool.completed' || ev.type === 'tool.failed') {
        const rawTool = ev.tool?.name || 'action';
        yield {
          type: 'trace',
          entry: {
            id: ev.id ? `${ev.id}:${ev.type}` : `tool-end-${ev.seq ?? ts}`,
            kind: 'tool',
            name: rawTool,
            status: ev.type === 'tool.failed' ? 'failed' : 'completed',
            detail: ev.error || ev.resultPreview,
            timestamp: ts,
          },
        };
      } else if (ev.type === 'agent.output.delta' && ev.visibility === 'user' && ev.delta) {
        yield { type: 'delta', text: ev.delta };
      } else if (ev.type === 'turn.completed') {
        yield {
          type: 'completed',
          turnId: ev.turnId || ev.result?.turnId,
          text: ev.result?.text,
          presentation: ev.result?.presentation ?? null,
        };
      }
    }
  } finally {
    onStatus?.('');
  }
}

export async function submitAgentAction(
  turnId: string,
  componentId: string,
  apiKey: string,
  textModel: string,
  onStatus?: (statusText: string) => void,
  onActionConfirm?: (items: ActionConfirmItem[]) => Promise<boolean>,
  values?: Record<string, unknown>
): Promise<ActionReceipt[] | null> {
  if (!apiKey.trim()) {
    throw new Error('OpenRouter API key is not connected yet. Click "Connect OpenRouter" first.');
  }
  const engine = await getOrCreateEngine(apiKey, textModel, onStatus, onActionConfirm);
  if (typeof engine.submitActions !== 'function') {
    throw new Error('Runtime engine does not support CRUSE action submissions.');
  }
  onStatus?.('Running selected action…');
  try {
    return await engine.submitActions({
      turnId,
      componentId,
      ...(values ? { values } : {}),
    });
  } finally {
    onStatus?.('');
  }
}
