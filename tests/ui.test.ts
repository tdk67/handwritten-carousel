// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SettingsModal } from '../components/SettingsModal';
import { SlideItem } from '../components/SlideItem';
import { AgentAssistant } from '../components/AgentAssistant';
import { MarkdownBlock } from '../components/AgentRichMessage';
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

describe('UI component regressions (N2, N3, R3-1..R3-4, R4-1..R4-10)', () => {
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
      initialTextModel: 'google/gemini-3.8-flash',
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

  it('R4-1: MarkdownBlock terminates on bare marker lines and every streaming prefix', () => {
    const edgeCases = [
      '- ',
      '* ',
      '1. ',
      '## ',
      '#',
      'Intro\n- ',
      'Plan:\n1. ',
      '```\nunclosed',
      '| A | B |\n',
    ];

    for (const sample of edgeCases) {
      act(() => {
        root.render(React.createElement(MarkdownBlock, { markdown: sample }));
      });
      expect(container.textContent).not.toBeNull();
    }

    const fullReply = [
      '## Carousel Plan',
      '',
      'Here is your **summary** with *emphasis* and [OpenRouter](https://openrouter.ai):',
      '',
      '- Slide 1: Hook',
      '- Slide 2: Diagram',
      '',
      '1. First step',
      '2. Second step',
      '',
      '| Slide | Status |',
      '| --- | --- |',
      '| 1 | Passed |',
      '',
      '```json',
      '{"ok": true}',
      '```',
    ].join('\n');

    for (let k = 0; k <= fullReply.length; k++) {
      act(() => {
        root.render(React.createElement(MarkdownBlock, { markdown: fullReply.slice(0, k) }));
      });
    }
    expect(container.querySelector('h4')?.textContent).toBe('Carousel Plan');
    expect(container.querySelector('table')?.textContent).toContain('Passed');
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
          textModel: 'google/gemini-3.8-flash',
          pendingSlideCount: 4,
          isSettingsOpen: false,
          onOpenSettings: vi.fn(),
          streamTurn: fakeStreamTurn,
        })
      );
    });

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

    expect(chatInput.disabled).toBe(false);
    expect(chatInput.readOnly).toBe(true);

    const confirmDialog = container.querySelector('[role="alertdialog"]')!;
    expect(confirmDialog).toBeTruthy();
    expect(confirmDialog.textContent).toContain('Confirm OpenRouter Action (Uses API Credits)');
    expect(confirmDialog.textContent).toContain('generate_all_slides');
    expect(confirmDialog.textContent).toContain('Start generating whiteboard drawings');
    expect(confirmDialog.textContent).toContain('https://handwritten-carousel.vercel.app');
    expect(confirmDialog.textContent).toContain('4 pending slides');

    const approveBtn = Array.from(confirmDialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Approve')
    )!;
    expect(document.activeElement).toBe(approveBtn);

    await act(async () => {
      approveBtn.click();
    });
    expect(confirmResult).toBe(true);
    expect(document.activeElement).toBe(chatInput);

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
          textModel: 'google/gemini-3.8-flash',
          pendingSlideCount: 4,
          isSettingsOpen: true,
          onOpenSettings: vi.fn(),
          streamTurn: blockingStream,
        })
      );
    });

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

  it('R4-2, R4-3, R4-6, R4-10 & R5-1: strips cruse-ui fences, renders form + unsupported fallback, shows non-paid title and unique-key trace log', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
    let releaseStream!: () => void;
    const streamGate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });

    const fakeStreamTurn = async function* (
      _msg: string,
      _key: string,
      _model: string,
      _onStatus?: (s: string) => void,
      onActionConfirm?: (items: ActionConfirmItem[]) => Promise<boolean>
    ): AsyncGenerator<AgentStreamEvent, void, unknown> {
      yield {
        type: 'trace',
        entry: { id: 's12', kind: 'tool', name: 'website_get_app_state', status: 'started', timestamp: 1 },
      };
      yield {
        type: 'trace',
        entry: { id: 's12', kind: 'tool', name: 'website_get_app_state', status: 'completed', detail: '{"ok":true}', timestamp: 2 },
      };
      yield { type: 'delta', text: 'Here is your plan.\n\n```cruse-ui\n{"version":1,' };
      await streamGate;
      await onActionConfirm?.([
        {
          action: 'set_carousel_inputs',
          description: 'Update post text',
          origin: 'https://handwritten-carousel.vercel.app',
          effect: 'write',
        },
      ]);
      yield {
        type: 'completed',
        turnId: 'turn-cruse',
        text: 'Clean summary with [Safe Link](https://example.com) and <script>alert(1)</script>',
        presentation: {
          version: 1,
          components: [
            { id: 'info-1', kind: 'info', fields: { Slides: 7, Ready: 'Yes' } },
            { id: 'tbl-1', kind: 'table', columns: ['Slide', 'Status'], rows: [['Hook', 'Passed']] },
            {
              id: 'form-1',
              kind: 'form',
              title: 'Update Slide Target',
              schema: {
                properties: {
                  brandingName: { type: 'string', title: 'Author Name', default: 'TD' },
                },
                required: ['brandingName'],
              },
              submit: {
                label: 'Apply Branding',
                actions: [
                  {
                    action: 'https://handwritten-carousel.vercel.app/carouselgen#set_carousel_inputs',
                    inputs: { brandingName: 'brandingName' },
                  },
                ],
              },
            },
            { id: 'chart-1', kind: 'chart', title: 'Progress' },
          ],
        },
      };
    };

    const fakeSubmitAction = vi.fn(async () => [
      { action: 'https://handwritten-carousel.vercel.app/carouselgen#set_carousel_inputs', status: 'succeeded' },
    ]);

    act(() => {
      root.render(
        React.createElement(AgentAssistant, {
          apiKey: 'sk-or-test',
          textModel: 'google/gemini-3.8-flash',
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

    // While streaming, raw ```cruse-ui fence is hidden (R4-2)
    expect(container.textContent).toContain('Here is your plan.');
    expect(container.textContent).not.toContain('cruse-ui');

    // Trace log disclosure appears with shared span id entries and zero React duplicate-key warnings (R4-10, R5-1)
    const traceSummary = container.querySelector('details summary');
    expect(traceSummary?.textContent).toContain('Agent Activity Log (2)');
    expect(container.querySelector('details')?.textContent).toContain('website_get_app_state');
    const duplicateKeyErrors = consoleErrorSpy.mock.calls.filter((args) =>
      args.some((a) => typeof a === 'string' && a.includes('same key'))
    );
    expect(duplicateKeyErrors).toHaveLength(0);

    await act(async () => {
      releaseStream();
    });

    // Non-paid confirmation title (R4-6)
    const confirmDialog = container.querySelector('[role="alertdialog"]')!;
    expect(confirmDialog.textContent).toContain('Confirm Workspace Action');
    expect(confirmDialog.textContent).not.toContain('Uses API Credits');

    const approveBtn = Array.from(confirmDialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Approve')
    )!;
    await act(async () => {
      approveBtn.click();
    });

    // Completed cleaned text replaces raw streamed text, XSS-safe
    expect(container.textContent).toContain('Clean summary');
    expect(container.textContent).not.toContain('Here is your plan.');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('a')?.getAttribute('href')).toBe('https://example.com/');

    // CRUSE table, info, form & unsupported fallback rendered (R4-3)
    expect(container.querySelector('table')?.textContent).toContain('Hook');
    expect(container.querySelector('dl')?.textContent).toContain('Slides:');
    expect(container.textContent).toContain('unsupported “chart” widget');

    const formInput = document.getElementById('cruse-form-form-1-brandingName') as HTMLInputElement;
    expect(formInput).toBeTruthy();
    await act(async () => {
      setReactInputValue(formInput, 'Tamas');
    });

    const formSubmitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Apply Branding')
    )!;
    await act(async () => {
      formSubmitBtn.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(fakeSubmitAction).toHaveBeenCalledWith(
      'turn-cruse',
      'form-1',
      'sk-or-test',
      'google/gemini-3.8-flash',
      expect.any(Function),
      expect.any(Function),
      { brandingName: 'Tamas' }
    );
    expect(container.textContent).toContain('set_carousel_inputs: succeeded');
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('R4-4: activating a quick-prompt button keeps focus on the button while busy', async () => {
    let finishTurn!: () => void;
    const blockingStream = async function* (): AsyncGenerator<AgentStreamEvent, void, unknown> {
      await new Promise<void>((resolve) => {
        finishTurn = resolve;
      });
      yield { type: 'completed', turnId: 't-busy', text: 'Done.' };
    };

    act(() => {
      root.render(
        React.createElement(AgentAssistant, {
          apiKey: 'sk-or-test',
          textModel: 'google/gemini-3.8-flash',
          pendingSlideCount: 0,
          isSettingsOpen: false,
          onOpenSettings: vi.fn(),
          streamTurn: blockingStream,
        })
      );
    });

    act(() => {
      (container.querySelector('button[aria-label="Open CarouselGen Agent Assistant"]') as HTMLButtonElement).click();
    });

    const quickBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Check workspace state')
    )!;

    await act(async () => {
      quickBtn.focus();
      quickBtn.click();
    });

    expect(quickBtn.disabled).toBe(false);
    expect(quickBtn.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(quickBtn);

    await act(async () => {
      finishTurn();
    });
    expect(quickBtn.getAttribute('aria-disabled')).toBe('false');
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
        textModel: 'google/gemini-3.8-flash',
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
