// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SettingsModal } from '../components/SettingsModal';
import { SlideItem } from '../components/SlideItem';
import { AgentAssistant } from '../components/AgentAssistant';
import { ActionRegistry } from '../public/runtime/actions.js';
import { useCarousel } from '../services/useCarousel';
import { CarouselProviderPort } from '../services/providerPort';
import { ActionConfirmItem, AgentStreamEvent } from '../services/agentService';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setReactInputValue(input: HTMLInputElement, value: string) {
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  nativeSetter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('N1: irreversible action confirmation gate', () => {
  it('cancels irreversible action when onActionConfirm returns false and executes when true', async () => {
    const registry = new ActionRegistry();
    const executeSpy = vi.fn(async () => ({ ok: true }));
    const ref = registry.register(
      { base: 'https://handwritten-carousel.vercel.app', network: 'carouselgen' },
      {
        name: 'plan_carousel',
        description: 'Plan carousel',
        effect: 'irreversible',
        inputSchema: {
          type: 'object',
          properties: { postText: { type: 'string' } },
          additionalProperties: false,
        },
        execute: executeSpy,
      }
    );

    const plan = registry.prepare({ kind: 'action', action: ref, arguments: { postText: 'Hello world' } });

    const declined = await registry.execute(plan, async () => false, 'inv-1');
    expect(declined).toBeNull();
    expect(executeSpy).not.toHaveBeenCalled();

    const approved = await registry.execute(plan, async () => true, 'inv-2');
    expect(approved).toMatchObject([{ action: ref, status: 'succeeded', result: { ok: true } }]);
    expect(executeSpy).toHaveBeenCalledTimes(1);
  });
});

describe('UI component regressions (N2, N3, R3-1, R3-2, R3-3, R3-4)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('N2: SettingsModal keeps focus in #settings-text-model while typing and preserves draft models on Forget Key', () => {
    const onForgetKey = vi.fn(async () => undefined);
    const props = {
      isOpen: true,
      initialApiKey: 'sk-or-test',
      initialTextModel: 'google/gemini-2.5-flash',
      initialImageModel: 'google/gemini-3.1-flash-image-preview',
      hasStoredKey: true,
      onValidateConfig: vi.fn(),
      onSave: vi.fn(),
      onForgetKey,
      onClose: vi.fn(),
    };

    act(() => {
      root.render(React.createElement(SettingsModal, props));
    });

    const textModelInput = document.getElementById('settings-text-model') as HTMLInputElement;
    expect(textModelInput).toBeTruthy();

    act(() => {
      textModelInput.focus();
      setReactInputValue(textModelInput, 'openai/gpt-4o');
    });

    expect(document.activeElement).toBe(textModelInput);
    expect(textModelInput.value).toBe('openai/gpt-4o');

    const forgetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Forget Stored Key')
    )!;
    act(() => {
      forgetBtn.click();
    });
    expect(onForgetKey).toHaveBeenCalledTimes(1);

    // Simulate parent updating initialApiKey='' & hasStoredKey=false while modal stays open
    act(() => {
      root.render(
        React.createElement(SettingsModal, {
          ...props,
          initialApiKey: '',
          hasStoredKey: false,
        })
      );
    });

    expect((document.getElementById('settings-text-model') as HTMLInputElement).value).toBe('openai/gpt-4o');
  });

  it('N3: SlideItem Spelling Check Targets input preserves spaces and commas and commits on blur', () => {
    const onUpdateLabels = vi.fn();
    act(() => {
      root.render(
        React.createElement(SlideItem, {
          slide: {
            id: 'slide-1',
            title: 'Intro',
            content: 'Body',
            visualPrompt: 'Draw box',
            textLabels: ['Initial'],
            isGenerating: false,
          },
          index: 0,
          onUpdatePrompt: vi.fn(),
          onUpdateLabels,
          onRegenerate: vi.fn(),
        })
      );
    });

    const labelsInput = document.getElementById('slide-labels-slide-1') as HTMLInputElement;
    expect(labelsInput).toBeTruthy();

    act(() => {
      labelsInput.focus();
      setReactInputValue(labelsInput, 'Data Flow, Key Point');
    });

    expect(labelsInput.value).toBe('Data Flow, Key Point');

    act(() => {
      labelsInput.blur();
    });

    expect(onUpdateLabels).toHaveBeenCalledWith('slide-1', ['Data Flow', 'Key Point']);
  });

  it('R3-1 & R3-3: AgentAssistant renders action/description/origin/cost, focuses Approve, restores focus, and declines on close', async () => {
    let confirmResult: boolean | undefined;
    const fakeStreamTurn = async function* (
      _msg: string,
      _key: string,
      _model: string,
      _onStatus?: (s: string) => void,
      onActionConfirm?: (items: ActionConfirmItem[]) => Promise<boolean>
    ): AsyncGenerator<AgentStreamEvent, void, unknown> {
      confirmResult = await onActionConfirm?.([
        {
          action: 'generate_all_slides',
          description: 'Start generating whiteboard drawings for all pending slides.',
          origin: 'https://handwritten-carousel.vercel.app',
          effect: 'irreversible',
          arguments: {},
        },
      ]);
      yield {
        type: 'completed',
        turnId: 'turn-1',
        text: confirmResult ? 'Started all pending slides.' : 'Declined.',
      };
    };

    act(() => {
      root.render(
        React.createElement(AgentAssistant, {
          apiKey: 'sk-or-test',
          textModel: 'google/gemini-2.5-flash',
          pendingSlideCount: 4,
          isSettingsOpen: false,
          onOpenSettings: vi.fn(),
          streamTurn: fakeStreamTurn,
        })
      );
    });

    // Open drawer
    const launcher = container.querySelector('button[aria-label="Open CarouselGen Agent Assistant"]') as HTMLButtonElement;
    act(() => {
      launcher.click();
    });

    const chatInput = container.querySelector('input[aria-label="Ask the CarouselGen Agent"]') as HTMLInputElement;
    expect(document.activeElement).toBe(chatInput);

    await act(async () => {
      setReactInputValue(chatInput, 'Sketch all pending slides');
    });

    const form = container.querySelector('form')!;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Input remains in focus while busy (uses readOnly, not disabled)
    expect(chatInput.disabled).toBe(false);
    expect(chatInput.readOnly).toBe(true);

    // Confirmation dialog shows action, description, origin, and cost estimate (R3-1)
    const confirmDialog = container.querySelector('[role="alertdialog"]')!;
    expect(confirmDialog).toBeTruthy();
    expect(confirmDialog.textContent).toContain('generate_all_slides');
    expect(confirmDialog.textContent).toContain('Start generating whiteboard drawings');
    expect(confirmDialog.textContent).toContain('https://handwritten-carousel.vercel.app');
    expect(confirmDialog.textContent).toContain('4 pending slides');

    // Approve button receives keyboard focus (R3-3)
    const approveBtn = Array.from(confirmDialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Approve')
    )!;
    expect(document.activeElement).toBe(approveBtn);

    // Approve and check focus returns to input
    await act(async () => {
      approveBtn.click();
    });
    expect(confirmResult).toBe(true);
    expect(document.activeElement).toBe(chatInput);

    // Verify closing via X declines pending confirmation and Esc is ignored when isSettingsOpen=true
    let secondResult: boolean | undefined;
    const blockingStream = async function* (
      _msg: string,
      _key: string,
      _model: string,
      _onStatus?: (s: string) => void,
      onActionConfirm?: (items: ActionConfirmItem[]) => Promise<boolean>
    ): AsyncGenerator<AgentStreamEvent, void, unknown> {
      secondResult = await onActionConfirm?.([
        { action: 'plan_carousel', description: 'Plan storyboard', origin: 'https://handwritten-carousel.vercel.app', effect: 'irreversible' },
      ]);
      yield { type: 'completed', turnId: 'turn-2', text: 'Cancelled.' };
    };

    act(() => {
      root.render(
        React.createElement(AgentAssistant, {
          apiKey: 'sk-or-test',
          textModel: 'google/gemini-2.5-flash',
          pendingSlideCount: 4,
          isSettingsOpen: true,
          onOpenSettings: vi.fn(),
          streamTurn: blockingStream,
        })
      );
    });

    // Esc while Settings is open should not close AgentAssistant
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(container.querySelector('[role="region"]')).toBeTruthy();

    await act(async () => {
      setReactInputValue(chatInput, 'Plan it');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('[role="alertdialog"]')).toBeTruthy();

    const closeBtn = container.querySelector('button[aria-label="Close Agent Assistant"]') as HTMLButtonElement;
    await act(async () => {
      closeBtn.click();
    });
    expect(secondResult).toBe(false);
    expect(container.querySelector('[role="region"]')).toBeNull();
  });

  it('R3-2: AgentAssistant renders sanitised Markdown and CRUSE table/info/action components', async () => {
    const fakeStreamTurn = async function* (): AsyncGenerator<AgentStreamEvent, void, unknown> {
      yield {
        type: 'completed',
        turnId: 'turn-cruse',
        text: '**Summary** with [Safe Link](https://example.com) and <script>alert(1)</script>',
        presentation: {
          version: 1,
          components: [
            { id: 'info-1', kind: 'info', fields: { Slides: 7, Ready: 'Yes' } },
            { id: 'tbl-1', kind: 'table', columns: ['Slide', 'Status'], rows: [['Hook', 'Passed']] },
            { id: 'act-1', kind: 'action', action: 'https://handwritten-carousel.vercel.app/carouselgen#export_pdf', label: 'Export PDF Now' },
          ],
        },
      };
    };

    const fakeSubmitAction = vi.fn(async () => [
      { action: 'https://handwritten-carousel.vercel.app/carouselgen#export_pdf', status: 'succeeded' },
    ]);

    act(() => {
      root.render(
        React.createElement(AgentAssistant, {
          apiKey: 'sk-or-test',
          textModel: 'google/gemini-2.5-flash',
          pendingSlideCount: 0,
          isSettingsOpen: false,
          onOpenSettings: vi.fn(),
          streamTurn: fakeStreamTurn,
          submitAction: fakeSubmitAction,
        })
      );
    });

    act(() => {
      (container.querySelector('button[aria-label="Open CarouselGen Agent Assistant"]') as HTMLButtonElement).click();
    });

    const chatInput = container.querySelector('input[aria-label="Ask the CarouselGen Agent"]') as HTMLInputElement;
    await act(async () => {
      setReactInputValue(chatInput, 'Show slides');
    });
    await act(async () => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    // Sanitised Markdown: bold rendered as <strong>, no <script> tag injected
    expect(container.querySelector('strong')?.textContent).toBe('Summary');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('a')?.getAttribute('href')).toBe('https://example.com/');

    // CRUSE table & info rendered
    expect(container.querySelector('table')?.textContent).toContain('Hook');
    expect(container.querySelector('dl')?.textContent).toContain('Slides:');

    // CRUSE action button invokes submitAction
    const actionBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Export PDF Now')
    )!;
    await act(async () => {
      actionBtn.click();
    });
    expect(fakeSubmitAction).toHaveBeenCalledWith(
      'turn-cruse',
      'act-1',
      'sk-or-test',
      'google/gemini-2.5-flash',
      expect.any(Function),
      expect.any(Function)
    );
    expect(container.textContent).toContain('export_pdf: succeeded');
  });

  it('R3-4: useCarousel.runGenerateSlide refuses concurrent generation of the same slide', async () => {
    let resolveImg!: (val: { imageUrl: string; qaStatus: 'passed'; attemptsUsed: number }) => void;
    const generateSlideImage = vi.fn(
      () =>
        new Promise<{ imageUrl: string; qaStatus: 'passed'; attemptsUsed: number }>((resolve) => {
          resolveImg = resolve;
        })
    );

    const fakeProvider: CarouselProviderPort = {
      planCarousel: vi.fn(async () => [
        { id: 's-1', title: 'S1', content: 'C1', visualPrompt: 'Draw S1', textLabels: ['S1'] },
      ]),
      generateSlideImage,
      validateConfig: vi.fn(),
    };

    let hookApi!: ReturnType<typeof useCarousel>;
    const Harness: React.FC = () => {
      hookApi = useCarousel({
        apiKey: 'sk-or-test',
        textModel: 'google/gemini-2.5-flash',
        imageModel: 'google/gemini-3.1-flash-image-preview',
        onRequireKey: vi.fn(),
        provider: fakeProvider,
      });
      return null;
    };

    act(() => {
      root.render(React.createElement(Harness));
    });

    await act(async () => {
      await hookApi.runPlan({ postText: 'LinkedIn post content for testing' });
    });

    let firstPromise!: ReturnType<typeof hookApi.runGenerateSlide>;
    let secondResult!: Awaited<ReturnType<typeof hookApi.runGenerateSlide>>;

    act(() => {
      firstPromise = hookApi.runGenerateSlide('s-1');
    });

    await act(async () => {
      secondResult = await hookApi.runGenerateSlide('s-1');
    });

    expect(secondResult.ok).toBe(false);
    expect(secondResult.reason).toBe('Slide is already being generated.');
    expect(generateSlideImage).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveImg({ imageUrl: 'data:image/png;base64,AAA', qaStatus: 'passed', attemptsUsed: 1 });
      const firstResult = await firstPromise;
      expect(firstResult.ok).toBe(true);
    });
  });
});
