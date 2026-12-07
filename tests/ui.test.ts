// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SettingsModal } from '../components/SettingsModal';
import { SlideItem } from '../components/SlideItem';
import { ActionRegistry } from '../public/runtime/actions.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

describe('N2 & N3: UI component regressions', () => {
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

  it('N2: SettingsModal keeps focus in #settings-text-model while typing', () => {
    act(() => {
      root.render(
        React.createElement(SettingsModal, {
          isOpen: true,
          initialApiKey: 'sk-or-test',
          initialTextModel: 'google/gemini-2.5-flash',
          initialImageModel: 'google/gemini-3.1-flash-image-preview',
          hasStoredKey: true,
          onValidateConfig: vi.fn(),
          onSave: vi.fn(),
          onForgetKey: vi.fn(),
          onClose: vi.fn(),
        })
      );
    });

    const textModelInput = document.getElementById('settings-text-model') as HTMLInputElement;
    expect(textModelInput).toBeTruthy();

    act(() => {
      textModelInput.focus();
    });
    expect(document.activeElement).toBe(textModelInput);

    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      nativeSetter.call(textModelInput, 'openai/gpt-4o');
      textModelInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(document.activeElement).toBe(textModelInput);
    expect(textModelInput.value).toBe('openai/gpt-4o');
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

    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      labelsInput.focus();
      nativeSetter.call(labelsInput, 'Data Flow, Key Point');
      labelsInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(labelsInput.value).toBe('Data Flow, Key Point');

    act(() => {
      labelsInput.blur();
    });

    expect(onUpdateLabels).toHaveBeenCalledWith('slide-1', ['Data Flow', 'Key Point']);
  });
});
