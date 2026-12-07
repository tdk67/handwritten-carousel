interface RuntimeTurnEvent {
  type: string;
  visibility?: string;
  delta?: string;
  tool?: { name?: string };
  source?: { agent?: string };
  result?: { text?: string };
}

interface RuntimeEngine {
  onConsent: ((info: { peerOrigin?: string }) => Promise<string>) | null;
  onLinkRequired: (() => Promise<string | null>) | null;
  top?: { base?: string; network?: { name?: string; findFrontMan?: () => string } };
  actions?: { catalog?: (arg: { base?: string; network?: string }) => Array<{ name: string }> };
  loadTop: () => Promise<unknown>;
  streamTurn: (userText: string) => AsyncIterable<RuntimeTurnEvent>;
}

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

let cachedKey = '';
let cachedEngine: RuntimeEngine | null = null;

export function resetAgentEngine(): void {
  cachedKey = '';
  cachedEngine = null;
}

async function getOrCreateEngine(
  apiKey: string,
  textModel: string,
  onStatus?: (statusText: string) => void
): Promise<RuntimeEngine> {
  const cleanKey = apiKey.trim();
  const cleanModel = textModel.trim();
  if (!cleanModel) {
    throw new Error('Text model is not configured in Settings.');
  }
  const cacheSignature = `${cleanModel}::${cleanKey}`;

  if (cachedEngine && cachedKey === cacheSignature) {
    return cachedEngine;
  }

  const runtimeUrl = '/runtime/index.js';
  const runtimeMod = (await import(/* @vite-ignore */ runtimeUrl)) as {
    Engine: new (opts: Record<string, unknown>) => RuntimeEngine;
    TraceBus: new () => unknown;
  };

  const trace = new runtimeMod.TraceBus();
  const engine = new runtimeMod.Engine({
    originUrl: window.location.origin,
    trace,
    sandboxWorkerUrl: '/runtime/sandbox-worker.js',
    byokKey: cleanKey,
    routerOverride: OPENROUTER_BASE_URL,
    modelOverride: cleanModel,
  });

  engine.onConsent = async ({ peerOrigin }) => {
    onStatus?.(`Declined external peer request to ${peerOrigin || 'unknown origin'}.`);
    return 'decline';
  };
  engine.onLinkRequired = async () => null;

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
  onStatus?: (statusText: string) => void
): AsyncGenerator<string, void, unknown> {
  if (!apiKey.trim()) {
    throw new Error('OpenRouter API key is not connected yet. Click "Connect OpenRouter" first.');
  }

  const engine = await getOrCreateEngine(apiKey, textModel, onStatus);
  let streamedAny = false;

  try {
    onStatus?.('Thinking…');
    for await (const ev of engine.streamTurn(userMessage)) {
      if (ev.type === 'agent.started' && ev.source?.agent && ev.source.agent !== 'carousel_concierge') {
        onStatus?.(`Consulting ${ev.source.agent.replace(/_/g, ' ')}…`);
      } else if (ev.type === 'tool.started') {
        const label = (ev.tool?.name || 'action').replace(/^website_/, '').replace(/_/g, ' ');
        onStatus?.(`Running ${label}…`);
      } else if (ev.type === 'agent.output.delta' && ev.visibility === 'user' && ev.delta) {
        streamedAny = true;
        yield ev.delta;
      } else if (ev.type === 'turn.completed' && !streamedAny && ev.result?.text) {
        streamedAny = true;
        yield ev.result.text;
      }
    }
  } finally {
    onStatus?.('');
  }
}
