import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  loadSkillConfig,
  buildWhiteboardPrompt,
  buildJobs,
  generateInfographic,
} from '../.agents/skills/whiteboard-deck/scripts/generate-infographic.mjs';

describe('whiteboard-deck standalone skill', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('loads skill-local config.json and fails fast when required keys are missing', () => {
    const cfg = loadSkillConfig();
    expect(cfg.openRouter.baseUrl).toBe('https://openrouter.ai/api/v1');
    expect(cfg.infographic.maxQaAttempts).toBe(3);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-cfg-'));
    const badCfgPath = path.join(tmpDir, 'bad-config.json');
    fs.writeFileSync(badCfgPath, JSON.stringify({ appName: 'Test', siteUrl: 'https://x.test' }));
    try {
      expect(() => loadSkillConfig(badCfgPath)).toThrow(/openRouter/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('builds pure #FFFFFF transparent-friendly prompts vs standard prompts', () => {
    const standard = buildWhiteboardPrompt('Draw pipeline', { name: '', website: '' }, '', false);
    const transparent = buildWhiteboardPrompt('Draw pipeline', { name: '', website: '' }, '', true);
    expect(standard).not.toContain('#FFFFFF');
    expect(transparent).toContain('#FFFFFF');
    expect(transparent).toContain('zero drop shadows');
  });

  it('passes Vision QA on attempt 1 with custom aspectRatio and transparentFriendly', async () => {
    const cfg = loadSkillConfig();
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

    const res = await generateInfographic({
      visualPrompt: 'Draw flow',
      textLabels: ['Flow'],
      apiKey: 'sk-or-test',
      config: cfg,
      aspectRatio: '16:9',
      transparentFriendly: true,
    });

    expect(res.qaStatus).toBe('passed');
    expect(res.attemptsUsed).toBe(1);
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(firstBody.aspect_ratio).toBe('16:9');
    expect(firstBody.prompt).toContain('#FFFFFF');
  });

  it('never retries paid /images POST on 502 and retries on 429 rate limit', async () => {
    const cfg = loadSkillConfig();
    cfg.openRouter.retryBaseDelayMs = 1;

    fetchMock.mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }));
    await expect(
      generateInfographic({
        visualPrompt: 'Draw flow',
        textLabels: ['Flow'],
        apiKey: 'sk-or-test',
        config: cfg,
      })
    ).rejects.toThrow(/502/);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(new Response('Rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ b64_json: 'ZmFrZQ==' }] }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: '{"hasErrors": false, "feedback": ""}' } }] }),
          { status: 200 }
        )
      );

    const okRes = await generateInfographic({
      visualPrompt: 'Draw flow',
      textLabels: ['Flow'],
      apiKey: 'sk-or-test',
      config: cfg,
    });
    expect(okRes.qaStatus).toBe('passed');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('retries up to maxQaAttempts on spelling errors and marks qaStatus=failed', async () => {
    const cfg = loadSkillConfig();
    const imgResp = () =>
      new Response(JSON.stringify({ data: [{ b64_json: 'ZmFrZQ==' }] }), { status: 200 });
    const qaFailResp = () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"hasErrors": true, "feedback": "Misspelled Flow"}' } }],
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

    const res = await generateInfographic({
      visualPrompt: 'Draw flow',
      textLabels: ['Flow'],
      apiKey: 'sk-or-test',
      config: cfg,
    });

    expect(res.qaStatus).toBe('failed');
    expect(res.attemptsUsed).toBe(3);
    expect(res.qaFeedback).toContain('Misspelled Flow');
  });

  it('keeps skill-local config models aligned with root config.json (W6-3)', () => {
    const skillCfg = loadSkillConfig();
    const rootCfg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'config.json'), 'utf8'));
    expect(skillCfg.openRouter.defaultTextModel).toBe(rootCfg.openRouter.defaultTextModel);
    expect(skillCfg.openRouter.defaultImageModel).toBe(rootCfg.openRouter.defaultImageModel);
  });

  it('rejects manifest filenames that escape outputDir (N6-5)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wd-manifest-'));
    const manifestPath = path.join(tmpDir, 'manifest.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        outputDir: 'raw',
        items: [{ filename: '../../escape.png', visualPrompt: 'Draw flow' }],
      })
    );
    try {
      expect(() => buildJobs({ manifest: manifestPath }, '16:9')).toThrow(/escapes outputDir/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
