import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  extractJSON,
  validateCarouselPlan,
  generateSlideImage,
} from '../services/openRouterClient';
import { detectPdfImageFormat } from '../utils';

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

describe('generateSlideImage QA loop', () => {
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
});
