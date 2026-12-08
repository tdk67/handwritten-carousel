import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CONFIG_PATH = path.resolve(__dirname, '..', 'config.json');

function requireNonEmptyString(obj, key, context) {
  const val = obj?.[key];
  if (typeof val !== 'string' || !val.trim()) {
    throw new Error(`Missing or invalid required string "${context}.${key}" in skill config.`);
  }
  return val.trim();
}

function requirePositiveInt(obj, key, context, allowZero = false) {
  const val = obj?.[key];
  const min = allowZero ? 0 : 1;
  if (typeof val !== 'number' || !Number.isInteger(val) || val < min) {
    throw new Error(`Missing or invalid required integer "${context}.${key}" in skill config.`);
  }
  return val;
}

export function loadSkillConfig(configPath = DEFAULT_CONFIG_PATH) {
  const resolved = path.resolve(configPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Skill configuration file not found: ${resolved}`);
  }
  const raw = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  const openRouter = raw?.openRouter;
  const infographic = raw?.infographic;
  if (!openRouter || typeof openRouter !== 'object') {
    throw new Error('Skill config is missing required "openRouter" section.');
  }
  if (!infographic || typeof infographic !== 'object') {
    throw new Error('Skill config is missing required "infographic" section.');
  }

  return {
    appName: requireNonEmptyString(raw, 'appName', 'root'),
    siteUrl: requireNonEmptyString(raw, 'siteUrl', 'root'),
    openRouter: {
      baseUrl: requireNonEmptyString(openRouter, 'baseUrl', 'openRouter').replace(/\/+$/, ''),
      defaultTextModel: requireNonEmptyString(openRouter, 'defaultTextModel', 'openRouter'),
      defaultImageModel: requireNonEmptyString(openRouter, 'defaultImageModel', 'openRouter'),
      requestTimeoutMs: requirePositiveInt(openRouter, 'requestTimeoutMs', 'openRouter'),
      imageTimeoutMs: requirePositiveInt(openRouter, 'imageTimeoutMs', 'openRouter'),
      maxRetries: requirePositiveInt(openRouter, 'maxRetries', 'openRouter', true),
      retryBaseDelayMs: requirePositiveInt(openRouter, 'retryBaseDelayMs', 'openRouter'),
    },
    infographic: {
      defaultAspectRatio: requireNonEmptyString(infographic, 'defaultAspectRatio', 'infographic'),
      maxQaAttempts: requirePositiveInt(infographic, 'maxQaAttempts', 'infographic'),
    },
  };
}

export function extractJson(text) {
  let cleanText = String(text ?? '').trim();
  if (cleanText.includes('```')) {
    const firstMatch = cleanText.match(/```(?:json)?/);
    if (firstMatch && firstMatch.index !== undefined) {
      const startIndex = firstMatch.index + firstMatch[0].length;
      const endIndex = cleanText.lastIndexOf('```');
      if (endIndex > startIndex) {
        cleanText = cleanText.substring(startIndex, endIndex).trim();
      }
    }
  }
  return JSON.parse(cleanText);
}

export function buildWhiteboardPrompt(
  visualPrompt,
  branding = {},
  feedback = '',
  transparentFriendly = false
) {
  const brandParts = [branding?.name, branding?.website]
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => v.trim());
  const brandLine =
    brandParts.length > 0
      ? `- In the bottom right corner of the whiteboard surface, neatly handwrite: "${brandParts.join(' · ')}".`
      : '- Leave the bottom right corner clean.';

  if (transparentFriendly) {
    return `A direct, flat, perfectly front-on straight camera view of a hand-drawn whiteboard infographic diagram on a pure, uniform, completely flat solid #FFFFFF pure-white background.
The background must be 100% pure solid #FFFFFF white everywhere with zero drop shadows, zero vignette, zero paper grain, zero gray tint, zero borders or frames, zero office background, and generous pure-white margin around the entire diagram.

On this pure #FFFFFF white surface is a neat, hand-drawn diagram and clear, readable handwritten text detailing the following content:
${visualPrompt}

${feedback ? `Correction instructions from previous attempt: ${feedback}\n` : ''}Style guidelines:
- Everything is hand-drawn neatly using bold, high-contrast black, cobalt-blue, and vermilion-red dry-erase markers so every stroke stands out crisply against #FFFFFF white.
- Use clean pastel-yellow or soft-pink highlighter accents only inside small key terms/badges, keeping all surrounding canvas pure #FFFFFF.
- Simple, clean line-art icons and arrows showing flows with generous whitespace between elements.
${brandLine}
- Crisp, educational whiteboard infographic aesthetic optimized for clean white-background cutout.`;
  }

  return `A direct, flat, perfectly front-on straight camera view of a clean, white whiteboard.
The whiteboard fills the entire frame. No tilt, no perspective angles, no background office, no whiteboard stand, no markers on tray. Just the flat 2D surface of the board itself.

On the whiteboard is a neat, hand-drawn diagram and clear, readable handwritten text detailing the following content:
${visualPrompt}

${feedback ? `Correction instructions from previous attempt: ${feedback}\n` : ''}Style guidelines:
- Everything is hand-drawn neatly using professional black, blue, and red dry-erase markers.
- Colorful light yellow or pink highlighter highlights are used for key terms/boxes.
- Simple, clean line-art icons and arrows showing flows.
${brandLine}
- Highly polished, educational whiteboard aesthetic.`;
}

function openRouterHeaders(apiKey, config) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'HTTP-Referer': config.siteUrl,
    'X-Title': config.appName,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeoutAndRetry(url, init, config, options = {}) {
  const timeoutMs = options.timeoutMs ?? config.openRouter.requestTimeoutMs;
  const retryOnTimeout = options.retryOnTimeout ?? true;
  const retryOnServerError = options.retryOnServerError ?? true;
  const retryOnNetworkError = options.retryOnNetworkError ?? true;
  const { maxRetries, retryBaseDelayMs } = config.openRouter;
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Request timed out.')), timeoutMs);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      const retryable =
        response.status === 429 || (retryOnServerError && response.status >= 500);
      if (!retryable || attempt === maxRetries) {
        return response;
      }
      await response.body?.cancel?.().catch(() => undefined);
      await sleep(retryBaseDelayMs * Math.pow(2, attempt));
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      const isTimeoutOrAbort = controller.signal.aborted;
      if (
        (!retryOnTimeout && isTimeoutOrAbort) ||
        (!retryOnNetworkError && !isTimeoutOrAbort) ||
        attempt === maxRetries
      ) {
        throw err;
      }
      await sleep(retryBaseDelayMs * Math.pow(2, attempt));
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Network request failed.');
}

function extractImageDataUrl(item) {
  if (typeof item?.url === 'string' && item.url.trim()) {
    return item.url.trim();
  }
  if (typeof item?.b64_json === 'string' && item.b64_json.trim()) {
    const mediaType =
      typeof item.media_type === 'string' && item.media_type.startsWith('image/')
        ? item.media_type
        : 'image/png';
    return `data:${mediaType};base64,${item.b64_json}`;
  }
  return '';
}

async function runSpellingQaCheck(imageUrl, textLabels, apiKey, config) {
  try {
    const qaResponse = await fetchWithTimeoutAndRetry(
      `${config.openRouter.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: openRouterHeaders(apiKey, config),
        body: JSON.stringify({
          model: config.openRouter.defaultTextModel,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: imageUrl } },
                {
                  type: 'text',
                  text: `You are a Quality Assurance assistant checking a hand-drawn whiteboard image for spelling mistakes, typos, scrambled text, or gibberish words.
The image is supposed to contain these exact text labels:
${textLabels.map((l) => `- "${l}"`).join('\n')}

Determine if there are any spelling mistakes, typos, scrambled letters, or illegible words on the board.
If even one letter of the target labels is wrong or illegible, mark "hasErrors" as true.

Return ONLY a raw JSON object:
{
  "hasErrors": boolean,
  "feedback": "Detailed description of errors found, or empty string if none"
}`,
                },
              ],
            },
          ],
          response_format: { type: 'json_object' },
        }),
      },
      config
    );

    if (!qaResponse.ok) {
      return { ok: false, error: `QA check HTTP ${qaResponse.status}` };
    }

    const qaData = await qaResponse.json();
    const qaContent = qaData?.choices?.[0]?.message?.content;
    if (!qaContent) {
      return { ok: false, error: 'QA check returned empty content.' };
    }

    const parsed = extractJson(qaContent);
    return {
      ok: true,
      hasErrors: Boolean(parsed?.hasErrors),
      feedback: typeof parsed?.feedback === 'string' ? parsed.feedback : '',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'QA check failed unexpectedly.',
    };
  }
}

export async function generateInfographic({
  visualPrompt,
  branding = { name: '', website: '' },
  textLabels = [],
  apiKey,
  config = undefined,
  aspectRatio = undefined,
  transparentFriendly = false,
}) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('OPENROUTER_API_KEY is missing.');
  }
  const activeConfig = config ?? loadSkillConfig();
  const targetAspectRatio =
    typeof aspectRatio === 'string' && aspectRatio.trim()
      ? aspectRatio.trim()
      : activeConfig.infographic.defaultAspectRatio;
  const maxAttempts = activeConfig.infographic.maxQaAttempts;

  let lastImageUrl = '';
  let lastFeedback = '';
  let qaStatus = 'skipped';
  let qaFeedback;
  let attemptsUsed = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attemptsUsed = attempt;
    const fullPrompt = buildWhiteboardPrompt(
      visualPrompt,
      branding,
      lastFeedback,
      Boolean(transparentFriendly)
    );

    const imgResponse = await fetchWithTimeoutAndRetry(
      `${activeConfig.openRouter.baseUrl}/images`,
      {
        method: 'POST',
        headers: openRouterHeaders(apiKey, activeConfig),
        body: JSON.stringify({
          model: activeConfig.openRouter.defaultImageModel,
          prompt: fullPrompt,
          aspect_ratio: targetAspectRatio,
        }),
      },
      activeConfig,
      {
        timeoutMs: activeConfig.openRouter.imageTimeoutMs,
        retryOnTimeout: false,
        retryOnServerError: false,
        retryOnNetworkError: false,
      }
    );

    if (!imgResponse.ok) {
      const errText = await imgResponse.text();
      throw new Error(
        `OpenRouter image generation failed (${imgResponse.status}): ${errText.slice(0, 240)}`
      );
    }

    const imgData = await imgResponse.json();
    if (imgData?.error) {
      throw new Error(imgData.error.message || 'OpenRouter Image API error.');
    }

    const item = imgData?.data?.[0];
    if (!item || typeof item !== 'object') {
      throw new Error('No image was returned in the OpenRouter response.');
    }

    const imageUrl = extractImageDataUrl(item);
    if (!imageUrl) {
      throw new Error('No image URL or base64 data found in the OpenRouter response.');
    }

    lastImageUrl = imageUrl;

    if (!Array.isArray(textLabels) || textLabels.length === 0) {
      qaStatus = 'skipped';
      qaFeedback = 'No text labels provided for spelling QA.';
      break;
    }

    const qa = await runSpellingQaCheck(imageUrl, textLabels, apiKey, activeConfig);
    if (!qa.ok) {
      qaStatus = 'skipped';
      qaFeedback = qa.error;
      break;
    }

    if (!qa.hasErrors) {
      qaStatus = 'passed';
      qaFeedback = undefined;
      break;
    }

    qaStatus = 'failed';
    qaFeedback = qa.feedback || 'Detected spelling or legibility issues.';
    lastFeedback = `In your previous attempt, the whiteboard had spelling/text errors: ${qaFeedback}. Please spell these words EXACTLY and clearly: ${textLabels.join(', ')}.`;
  }

  return {
    imageUrl: lastImageUrl,
    qaStatus,
    qaFeedback,
    attemptsUsed,
  };
}

function parseEnvFileForKey(filePath) {
  if (!fs.existsSync(filePath)) return '';
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = /^OPENROUTER_API_KEY\s*=\s*(.+)$/.exec(line.trim());
    if (match) {
      return match[1].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

function loadApiKey(envFileArg) {
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    return { key: process.env.OPENROUTER_API_KEY.trim(), source: 'process.env.OPENROUTER_API_KEY' };
  }
  if (typeof envFileArg === 'string' && envFileArg.trim()) {
    const resolvedEnv = path.resolve(envFileArg);
    const val = parseEnvFileForKey(resolvedEnv);
    if (val) return { key: val, source: resolvedEnv };
  }

  let dir = process.cwd();
  while (true) {
    for (const envName of ['.env.local', '.env']) {
      const candidate = path.join(dir, envName);
      const val = parseEnvFileForKey(candidate);
      if (val) return { key: val, source: candidate };
    }
    const atProjectBoundary =
      fs.existsSync(path.join(dir, '.git')) || fs.existsSync(path.join(dir, 'package.json'));
    const parent = path.dirname(dir);
    if (atProjectBoundary || parent === dir) break;
    dir = parent;
  }
  return { key: '', source: '' };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

async function imageUrlToBuffer(imageUrl) {
  if (imageUrl.startsWith('data:')) {
    const commaIdx = imageUrl.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Malformed data URL returned by image generator.');
    }
    const meta = imageUrl.slice(5, commaIdx);
    const payload = imageUrl.slice(commaIdx + 1);
    if (!meta.includes(';base64')) {
      throw new Error('Expected base64-encoded image data URL.');
    }
    return Buffer.from(payload, 'base64');
  }

  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch generated image (${res.status} ${res.statusText}).`);
  }
  return Buffer.from(await res.arrayBuffer());
}

export function buildJobs(args, defaultAspectRatio) {
  if (typeof args.manifest === 'string') {
    const manifestPath = path.resolve(args.manifest);
    const manifestDir = path.dirname(manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!Array.isArray(manifest.items) || manifest.items.length === 0) {
      throw new Error('Manifest must contain a non-empty "items" array.');
    }
    const outputDir = manifest.outputDir
      ? path.resolve(manifestDir, manifest.outputDir)
      : manifestDir;
    const baseAspectRatio =
      typeof manifest.aspectRatio === 'string' && manifest.aspectRatio.trim()
        ? manifest.aspectRatio.trim()
        : defaultAspectRatio;
    const baseTransparent = Boolean(manifest.transparentFriendly);
    const baseBranding = {
      name: typeof manifest.branding?.name === 'string' ? manifest.branding.name : '',
      website: typeof manifest.branding?.website === 'string' ? manifest.branding.website : '',
    };

    return manifest.items.map((item, idx) => {
      if (!item?.filename || !item?.visualPrompt) {
        throw new Error(`Manifest item ${idx + 1} must specify "filename" and "visualPrompt".`);
      }
      const outputPath = path.resolve(outputDir, String(item.filename));
      const rel = path.relative(outputDir, outputPath);
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
        throw new Error(`Manifest item ${idx + 1} filename escapes outputDir: "${item.filename}".`);
      }
      return {
        outputPath,
        visualPrompt: String(item.visualPrompt),
        textLabels: Array.isArray(item.textLabels) ? item.textLabels.map(String) : [],
        aspectRatio:
          typeof item.aspectRatio === 'string' && item.aspectRatio.trim()
            ? item.aspectRatio.trim()
            : baseAspectRatio,
        transparentFriendly:
          typeof item.transparentFriendly === 'boolean'
            ? item.transparentFriendly
            : baseTransparent,
        branding: {
          name: typeof item.branding?.name === 'string' ? item.branding.name : baseBranding.name,
          website:
            typeof item.branding?.website === 'string'
              ? item.branding.website
              : baseBranding.website,
        },
      };
    });
  }

  if (typeof args.prompt !== 'string' || typeof args.output !== 'string') {
    throw new Error(
      'Usage: node generate-infographic.mjs --manifest <path> | --prompt "..." --output <file> [--labels "A,B"] [--aspect-ratio 16:9] [--transparent-friendly] [--config <path>] [--env-file <path>]'
    );
  }

  const textLabels =
    typeof args.labels === 'string' && args.labels.trim()
      ? args.labels
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  return [
    {
      outputPath: path.resolve(args.output),
      visualPrompt: args.prompt,
      textLabels,
      aspectRatio:
        typeof args['aspect-ratio'] === 'string' && args['aspect-ratio'].trim()
          ? args['aspect-ratio'].trim()
          : defaultAspectRatio,
      transparentFriendly: Boolean(args['transparent-friendly']),
      branding: {
        name: typeof args['branding-name'] === 'string' ? args['branding-name'] : '',
        website: typeof args['branding-website'] === 'string' ? args['branding-website'] : '',
      },
    },
  ];
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const configPath = typeof args.config === 'string' ? args.config : DEFAULT_CONFIG_PATH;
  const config = loadSkillConfig(configPath);
  const { key: apiKey, source: keySource } = loadApiKey(args['env-file']);
  if (!apiKey) {
    throw new Error(
      'OPENROUTER_API_KEY is not set in environment, --env-file, or current project .env.local/.env.'
    );
  }
  console.error(`[whiteboard-deck] Loaded OPENROUTER_API_KEY from ${keySource}`);

  const allowUnverifiedQa = Boolean(args['allow-unverified-qa']);
  const jobs = buildJobs(args, config.infographic.defaultAspectRatio);
  const results = [];
  let hadFailure = false;

  for (const job of jobs) {
    fs.mkdirSync(path.dirname(job.outputPath), { recursive: true });
    try {
      const res = await generateInfographic({
        visualPrompt: job.visualPrompt,
        branding: job.branding,
        textLabels: job.textLabels,
        apiKey,
        config,
        aspectRatio: job.aspectRatio,
        transparentFriendly: job.transparentFriendly,
      });
      const buf = await imageUrlToBuffer(res.imageUrl);
      fs.writeFileSync(job.outputPath, buf);
      const qaFailed = job.textLabels.length > 0 && res.qaStatus !== 'passed' && !allowUnverifiedQa;
      if (qaFailed) {
        hadFailure = true;
      }
      results.push({
        filename: path.basename(job.outputPath),
        outputPath: job.outputPath,
        aspectRatio: job.aspectRatio,
        qaStatus: res.qaStatus,
        attemptsUsed: res.attemptsUsed,
        qaFeedback: res.qaFeedback ?? null,
        bytes: buf.length,
      });
    } catch (err) {
      hadFailure = true;
      results.push({
        filename: path.basename(job.outputPath),
        outputPath: job.outputPath,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  console.log(JSON.stringify({ ok: !hadFailure, results }, null, 2));
  if (hadFailure) {
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
