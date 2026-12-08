import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  extractJSON,
  validateCarouselPlan,
  generateSlideImage,
} from '../services/openRouterClient';
import { detectPdfImageFormat } from '../utils';
import {
  getStoredApiKey,
  storeApiKey,
  resetKeyStoreCache,
} from '../keyStore';
import {
  getReadinessStatus,
  headlessPlanCarousel,
} from '../services/carouselBridgeStore';

function makeSlide(title: string) {
  return {
    id: 'duplicate-id',
    title,
    content: `${title} body`,
    visualPrompt: `Diagram for ${title}`,
    textLabels: [title],
  };
}

describe('extractJSON', () => {
  it('parses raw JSON and strips markdown code fences', () => {
    expect(extractJSON('{"slides": []}')).toEqual({ slides: [] });
    expect(extractJSON('```json\n{"hasErrors": false, "feedback": ""}\n```')).toEqual({
      hasErrors: false,
      feedback: '',
    });
  });

  it('throws on invalid JSON', () => {
    expect(() => extractJSON('not-json')).toThrow();
  });
});

describe('validateCarouselPlan', () => {
  it('accepts { slides: [...] }, enforces count bounds, and assigns unique client IDs', () => {
    const raw = {
      slides: [1, 2, 3, 4, 5, 6, 7].map((n) => makeSlide(`Slide ${n}`)),
    };
    const plan = validateCarouselPlan(raw);
    expect(plan).toHaveLength(7);
    const ids = new Set(plan.map((s) => s.id));
    expect(ids.size).toBe(7);
    expect(ids.has('duplicate-id')).toBe(false);
  });

  it('rejects out-of-range slide counts and missing required fields', () => {
    expect(() => validateCarouselPlan({ slides: [makeSlide('Only One')] })).toThrow(/expected between/i);
    expect(() =>
      validateCarouselPlan({
        slides: [1, 2, 3, 4, 5, 6, 7].map((n) => (n === 3 ? { title: 'No prompt' } : makeSlide(`S${n}`))),
      })
    ).toThrow(/missing required/i);
  });
});

describe('detectPdfImageFormat', () => {
  it('detects PNG, JPEG, and WEBP data URLs', () => {
    expect(detectPdfImageFormat('data:image/png;base64,AAA')).toBe('PNG');
    expect(detectPdfImageFormat('data:image/jpeg;base64,AAA')).toBe('JPEG');
    expect(detectPdfImageFormat('data:image/webp;base64,AAA')).toBe('WEBP');
  });
});

describe('generateSlideImage QA loop and retry policy', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('returns MIME-aware data URL and passed QA on attempt 1', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [{ b64_json: 'ZmFrZQ==', media_type: 'image/jpeg' }] }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: '{"hasErrors": false, "feedback": ""}' } }] }),
          { status: 200 }
        )
      );

    const res = await generateSlideImage(
      'Draw a funnel',
      { name: 'TD', website: '' },
      ['Funnel'],
      'sk-or-test',
      'google/gemini-2.5-flash',
      'google/gemini-3.1-flash-image-preview'
    );

    expect(res.imageUrl).toBe('data:image/jpeg;base64,ZmFrZQ==');
    expect(res.qaStatus).toBe('passed');
    expect(res.attemptsUsed).toBe(1);
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(firstBody.aspect_ratio).toBe('3:4');
  });

  it('supports custom aspectRatio and transparentFriendly prompt options', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ data: [{ b64_json: 'ZmFrZQ==', media_type: 'image/png' }] }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: '{"hasErrors": false, "feedback": ""}' } }] }),
          { status: 200 }
        )
      );

    const res = await generateSlideImage(
      'Draw an architecture flow',
      { name: '', website: '' },
      ['Flow'],
      'sk-or-test',
      'google/gemini-3.8-flash',
      'google/gemini-3.1-flash-image-preview',
      undefined,
      { aspectRatio: '16:9', transparentFriendly: true }
    );

    expect(res.qaStatus).toBe('passed');
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(firstBody.aspect_ratio).toBe('16:9');
    expect(firstBody.prompt).toContain('#FFFFFF');
    expect(firstBody.prompt).toContain('zero drop shadows');
  });

  it('checks all 3 attempts and reports qaStatus=failed when attempt 3 still has errors', async () => {
    const imgResp = () =>
      new Response(JSON.stringify({ data: [{ b64_json: 'ZmFrZQ==' }] }), { status: 200 });
    const qaFailResp = () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"hasErrors": true, "feedback": "Typo on board"}' } }],
        }),
        { status: 200 }
      );

    fetchMock
      .mockResolvedValueOnce(imgResp())
      .mockResolvedValueOnce(qaFailResp())
      .mockResolvedValueOnce(imgResp())
      .mockResolvedValueOnce(qaFailResp())
      .mockResolvedValueOnce(imgResp())
      .mockResolvedValueOnce(qaFailResp());

    const res = await generateSlideImage(
      'Draw a funnel',
      { name: '', website: '' },
      ['Funnel'],
      'sk-or-test',
      'google/gemini-2.5-flash',
      'google/gemini-3.1-flash-image-preview'
    );

    expect(fetchMock).toHaveBeenCalledTimes(6);
    expect(res.qaStatus).toBe('failed');
    expect(res.attemptsUsed).toBe(3);
    expect(res.qaFeedback).toContain('Typo on board');
  });

  it('marks qaStatus=skipped instead of passed if QA endpoint fails', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ url: 'https://example.com/img.png' }] }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response('Bad Request', { status: 400 }));

    const res = await generateSlideImage(
      'Draw a funnel',
      { name: '', website: '' },
      ['Funnel'],
      'sk-or-test',
      'google/gemini-2.5-flash',
      'google/gemini-3.1-flash-image-preview'
    );

    expect(res.qaStatus).toBe('skipped');
    expect(res.qaFeedback).toContain('400');
  });

  it('does NOT retry paid /images POST on 502/504 gateway errors', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }));

    await expect(
      generateSlideImage(
        'Draw a funnel',
        { name: '', website: '' },
        ['Funnel'],
        'sk-or-test',
        'google/gemini-2.5-flash',
        'google/gemini-3.1-flash-image-preview'
      )
    ).rejects.toThrow(/502/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries /images POST on 429 rate limit and cancels the 429 body before retrying', async () => {
    const rateLimitRes = new Response('Too Many Requests', { status: 429 });
    const cancelSpy = vi.spyOn(rateLimitRes.body!, 'cancel');

    fetchMock
      .mockResolvedValueOnce(rateLimitRes)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ b64_json: 'ZmFrZQ==' }] }), { status: 200 })
      );

    const res = await generateSlideImage(
      'Draw a funnel',
      { name: '', website: '' },
      [],
      'sk-or-test',
      'google/gemini-2.5-flash',
      'google/gemini-3.1-flash-image-preview'
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(res.imageUrl).toBe('data:image/png;base64,ZmFrZQ==');
  });
});

describe('keyStore and carouselBridgeStore IndexedDB behavior', () => {
  beforeEach(() => {
    resetKeyStoreCache();
  });

  afterEach(() => {
    resetKeyStoreCache();
    vi.unstubAllGlobals();
  });

  it('caches the IndexedDB connection across operations', async () => {
    const store = new Map<string, string>();
    const fakeDb = {
      objectStoreNames: { contains: () => true },
      createObjectStore: vi.fn(),
      close: vi.fn(),
      onclose: null as null | (() => void),
      onversionchange: null as null | (() => void),
      transaction: () => ({
        objectStore: () => ({
          get: (k: string) => {
            const req = { result: store.get(k), onsuccess: null as null | (() => void), onerror: null };
            queueMicrotask(() => req.onsuccess?.());
            return req;
          },
          put: (v: string, k: string) => {
            store.set(k, v);
            const req = { onsuccess: null as null | (() => void), onerror: null };
            queueMicrotask(() => req.onsuccess?.());
            return req;
          },
          delete: (k: string) => {
            store.delete(k);
            const req = { onsuccess: null as null | (() => void), onerror: null };
            queueMicrotask(() => req.onsuccess?.());
            return req;
          },
        }),
      }),
    };

    const openSpy = vi.fn(() => {
      const req = {
        result: fakeDb,
        error: null,
        onupgradeneeded: null as null | (() => void),
        onsuccess: null as null | (() => void),
        onerror: null as null | (() => void),
      };
      queueMicrotask(() => req.onsuccess?.());
      return req;
    });

    vi.stubGlobal('indexedDB', { open: openSpy });

    await storeApiKey('sk-or-cached');
    const fetched = await getStoredApiKey();

    expect(fetched).toBe('sk-or-cached');
    expect(openSpy).toHaveBeenCalledTimes(1);
  });

  it('surfaces IndexedDB errors explicitly in keyStore and carouselBridgeStore', async () => {
    const openFailSpy = vi.fn(() => {
      const req = {
        result: null,
        error: new Error('IndexedDB blocked by private mode'),
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null as null | (() => void),
      };
      queueMicrotask(() => req.onerror?.());
      return req;
    });

    vi.stubGlobal('indexedDB', { open: openFailSpy });

    await expect(getStoredApiKey()).rejects.toThrow(/private mode/i);

    const readiness = await getReadinessStatus();
    expect(readiness.hasApiKey).toBe(false);
    expect(readiness.storageError).toMatch(/private mode/i);

    const planRes = await headlessPlanCarousel({ postText: 'Testing IndexedDB error propagation' });
    expect(planRes.ok).toBe(false);
    expect(planRes.reason).toMatch(/private mode/i);
  });
});
