import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const CLEVER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error('Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.'),
      { statusCode: 500, code: 'MISSING_API_KEY', retryable: false }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDisallowed(raw: string): { symbols: string[]; words: string[] } {
  const items = (raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const symbols: string[] = [];
  const words: string[] = [];

  for (const item of items) {
    if (item.length <= 2 && !/^[a-zA-Z0-9]+$/.test(item)) {
      symbols.push(item);
    } else if (!/[a-zA-Z0-9]/.test(item)) {
      symbols.push(item);
    } else {
      words.push(item);
    }
  }
  return { symbols, words };
}

function sanitizeText(text: string, disallowedRaw: string): string {
  const { symbols, words } = parseDisallowed(disallowedRaw);
  let output = text;

  for (const sym of symbols) {
    const escaped = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (sym === '—' || sym === '–' || sym === '-') {
      output = output.replace(new RegExp(`\\s*${escaped}\\s*`, 'g'), ', ');
    } else {
      output = output.replace(new RegExp(escaped, 'g'), '');
    }
  }

  for (const word of words) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    output = output.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '');
  }

  return output
    .split('\n')
    .map((line) => line.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim())
    .join('\n')
    .trim();
}

function formatSectionsToRawText(
  sections: string[],
  format: 'essay' | 'bullets',
  disallowedRaw: string,
  bulletStyle: 'unordered' | 'numbered' | 'titled' = 'unordered'
): string {
  if (format === 'essay') {
    return sections.join('\n\n');
  }
  const { symbols } = parseDisallowed(disallowedRaw);
  if (bulletStyle === 'numbered') {
    return sections
      .map((item, idx) => {
        const cleaned = item.replace(/^(?:\d+[.)]\s+|[-•*]\s+)/, '').trim();
        return `${idx + 1}. ${cleaned}`;
      })
      .join('\n');
  }
  const bulletPrefix = symbols.includes('-') ? (symbols.includes('•') ? '' : '• ') : '- ';
  return sections
    .map((item, idx) => {
      const cleaned = item.replace(/^(?:\d+[.)]\s+|[-•*]\s+)/, '').trim();
      return bulletPrefix ? `${bulletPrefix}${cleaned}` : `${idx + 1}. ${cleaned}`;
    })
    .join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|503|502|504|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|timeout|ECONNRESET|ETIMEDOUT/i.test(msg);
}

async function withRetries<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts && isTransientError(err)) {
        await sleep(700 * Math.pow(2, attempt - 1));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtmlTags(str: string): string {
  return str
    .replace(/<\/(p|li|div|br)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function splitHumanizedIntoSections(humanizedText: string, expectedCount: number): string[] {
  const byDoubleNewline = humanizedText
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (byDoubleNewline.length === expectedCount) {
    return byDoubleNewline;
  }

  const bySingleNewline = humanizedText
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (bySingleNewline.length === expectedCount) {
    return bySingleNewline;
  }

  if (expectedCount <= 1) {
    return [humanizedText.trim()];
  }

  const sentences =
    humanizedText
      .replace(/\n+/g, ' ')
      .match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g)
      ?.map((s) => s.trim())
      .filter(Boolean) || [humanizedText.trim()];

  if (sentences.length <= expectedCount) {
    return sentences;
  }

  const result: string[] = [];
  const perBucket = sentences.length / expectedCount;
  for (let i = 0; i < expectedCount; i++) {
    const start = Math.round(i * perBucket);
    const end = Math.round((i + 1) * perBucket);
    const slice = sentences.slice(start, end).join(' ').trim();
    if (slice) result.push(slice);
  }
  return result.length > 0 ? result : [humanizedText.trim()];
}

interface CleverSession {
  cookies: Map<string, string>;
  csrfToken: string;
  guestToken: string;
  fingerprint: string;
}

function absorbCookies(jar: Map<string, string>, headers: Headers) {
  const setCookies = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  for (const raw of setCookies) {
    const firstPart = raw.split(';')[0];
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      jar.set(name, val);
    }
  }
}

function serializeCookies(jar: Map<string, string>): string {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function createCleverSession(landingPath: '/' | '/ai-detector'): Promise<CleverSession> {
  const cookies = new Map<string, string>();
  const guestToken = crypto.randomBytes(32).toString('base64url');
  const fingerprint = crypto.randomBytes(16).toString('hex');

  const controller1 = new AbortController();
  const t1 = setTimeout(() => controller1.abort(), 15000);
  try {
    const pageRes = await fetch(`https://cleverhumanizer.ai${landingPath}`, {
      method: 'GET',
      headers: {
        'User-Agent': CLEVER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: controller1.signal,
    });
    absorbCookies(cookies, pageRes.headers);
  } finally {
    clearTimeout(t1);
  }

  const controller2 = new AbortController();
  const t2 = setTimeout(() => controller2.abort(), 15000);
  try {
    const csrfRes = await fetch('https://cleverhumanizer.ai/csrf-token', {
      method: 'GET',
      headers: {
        'User-Agent': CLEVER_UA,
        Accept: 'application/json',
        Cookie: serializeCookies(cookies),
        Referer: `https://cleverhumanizer.ai${landingPath}`,
      },
      signal: controller2.signal,
    });
    absorbCookies(cookies, csrfRes.headers);
    if (!csrfRes.ok) {
      throw Object.assign(
        new Error(`CleverHumanizer.ai session handshake failed (HTTP ${csrfRes.status}). Please try again.`),
        { statusCode: 502, code: 'CLEVER_SESSION_ERROR', retryable: true, canFallback: true }
      );
    }
    const csrfData = (await csrfRes.json()) as { token?: string };
    if (!csrfData.token) {
      throw Object.assign(
        new Error('CleverHumanizer.ai did not return a session token. Please try again.'),
        { statusCode: 502, code: 'CLEVER_SESSION_ERROR', retryable: true, canFallback: true }
      );
    }
    return {
      cookies,
      csrfToken: csrfData.token,
      guestToken,
      fingerprint,
    };
  } finally {
    clearTimeout(t2);
  }
}

async function callCleverHumanizer(params: {
  sections: string[];
  format: 'essay' | 'bullets';
  style: 'casual' | 'academic';
}): Promise<{ primaryText: string; secondaryText: string | null }> {
  const plainText = params.sections.join('\n\n');
  const words = countWords(plainText);

  if (words < 30) {
    throw Object.assign(
      new Error(
        `CleverHumanizer.ai requires at least 30 words to humanize (your draft has ${words} words). Increase your word count or use the built-in humanizer pass.`
      ),
      { statusCode: 400, code: 'CLEVER_MIN_WORDS', retryable: false, canFallback: true }
    );
  }

  if (words > 3000) {
    throw Object.assign(
      new Error(
        `CleverHumanizer.ai supports up to 3,000 words per request (your draft has ${words} words).`
      ),
      { statusCode: 400, code: 'CLEVER_MAX_WORDS', retryable: false, canFallback: true }
    );
  }

  const session = await createCleverSession('/');
  const html =
    params.format === 'bullets'
      ? `<ul>${params.sections.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
      : params.sections.map((s) => `<p>${escapeHtml(s)}</p>`).join('');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  let submitJson: {
    queued?: boolean;
    job_id?: string;
    error?: boolean | string;
    error_type?: string;
    message?: string;
    data?: { text?: string; text2?: string };
  };

  try {
    const res = await fetch('https://cleverhumanizer.ai/rewrite', {
      method: 'POST',
      headers: {
        'User-Agent': CLEVER_UA,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Cookie: serializeCookies(session.cookies),
        'X-CSRF-TOKEN': session.csrfToken,
        'X-Guest-Access-Token': session.guestToken,
        'X-Client-Fingerprint': session.fingerprint,
        Referer: 'https://cleverhumanizer.ai/',
        Origin: 'https://cleverhumanizer.ai',
      },
      body: JSON.stringify({
        text: plainText,
        html,
        style: params.style,
        type_generation: 'humanize',
      }),
      signal: controller.signal,
    });

    absorbCookies(session.cookies, res.headers);
    const bodyText = await res.text();
    try {
      submitJson = JSON.parse(bodyText);
    } catch {
      throw Object.assign(
        new Error('CleverHumanizer.ai returned an unexpected response due to heavy traffic. Please try again.'),
        { statusCode: 502, code: 'CLEVER_INVALID_RESPONSE', retryable: true, canFallback: true }
      );
    }

    if (res.status === 403 && submitJson.error_type === 'challenge_required') {
      throw Object.assign(
        new Error('CleverHumanizer.ai requested an interactive security verification due to traffic. Please try again or use the built-in humanizer pass.'),
        { statusCode: 403, code: 'CLEVER_CHALLENGE_REQUIRED', retryable: true, canFallback: true }
      );
    }

    if (res.status === 429 || res.status === 503 || submitJson.error_type === 'admission' || submitJson.error_type === 'limit') {
      throw Object.assign(
        new Error(submitJson.message || 'CleverHumanizer.ai is currently busy due to high traffic. Please try again in a moment.'),
        { statusCode: res.status >= 400 ? res.status : 503, code: 'CLEVER_BUSY', retryable: true, canFallback: true }
      );
    }

    if (!res.ok || submitJson.error) {
      throw Object.assign(
        new Error(
          submitJson.message ||
            (typeof submitJson.error === 'string' ? submitJson.error : '') ||
            `CleverHumanizer.ai could not process this request (HTTP ${res.status}).`
        ),
        { statusCode: res.status >= 400 ? res.status : 502, code: 'CLEVER_ERROR', retryable: true, canFallback: true }
      );
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw Object.assign(
        new Error('CleverHumanizer.ai timed out while submitting your draft. Please try again.'),
        { statusCode: 504, code: 'CLEVER_TIMEOUT', retryable: true, canFallback: true }
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (submitJson.data?.text) {
    return {
      primaryText: stripHtmlTags(submitJson.data.text),
      secondaryText: submitJson.data.text2 ? stripHtmlTags(submitJson.data.text2) : null,
    };
  }

  if (!submitJson.queued || !submitJson.job_id) {
    throw Object.assign(
      new Error('CleverHumanizer.ai did not return a valid job ID. Please try again.'),
      { statusCode: 502, code: 'CLEVER_NO_JOB', retryable: true, canFallback: true }
    );
  }

  const maxPollMs = 55000;
  const startedAt = Date.now();
  while (Date.now() - startedAt < maxPollMs) {
    await sleep(2000);
    const pollController = new AbortController();
    const pollTimer = setTimeout(() => pollController.abort(), 12000);
    try {
      const pollRes = await fetch(
        `https://cleverhumanizer.ai/humanize-jobs/${encodeURIComponent(submitJson.job_id)}`,
        {
          method: 'GET',
          headers: {
            'User-Agent': CLEVER_UA,
            Accept: 'application/json',
            Cookie: serializeCookies(session.cookies),
            'X-Client-Fingerprint': session.fingerprint,
            Referer: 'https://cleverhumanizer.ai/',
          },
          signal: pollController.signal,
        }
      );

      if (!pollRes.ok) {
        if (pollRes.status === 429 || pollRes.status === 503) {
          continue;
        }
        throw Object.assign(
          new Error(`CleverHumanizer.ai status check returned HTTP ${pollRes.status}. Please try again.`),
          { statusCode: 502, code: 'CLEVER_POLL_ERROR', retryable: true, canFallback: true }
        );
      }

      const pollData = (await pollRes.json()) as {
        status?: string;
        error?: string | null;
        error_type?: string;
        data?: { text?: string; text2?: string };
      };

      if (pollData.status === 'completed' || pollData.data?.text) {
        const primary = stripHtmlTags(pollData.data?.text || '');
        if (!primary) {
          throw Object.assign(
            new Error('CleverHumanizer.ai completed without returning text. Please try again.'),
            { statusCode: 502, code: 'CLEVER_EMPTY_OUTPUT', retryable: true, canFallback: true }
          );
        }
        return {
          primaryText: primary,
          secondaryText: pollData.data?.text2 ? stripHtmlTags(pollData.data.text2) : null,
        };
      }

      if (pollData.status === 'failed' || pollData.status === 'cancelled' || pollData.error) {
        throw Object.assign(
          new Error(pollData.error || 'CleverHumanizer.ai could not finish humanizing due to traffic. Please try again.'),
          { statusCode: 502, code: 'CLEVER_JOB_FAILED', retryable: true, canFallback: true }
        );
      }
    } finally {
      clearTimeout(pollTimer);
    }
  }

  throw Object.assign(
    new Error('CleverHumanizer.ai took too long to finish under heavy traffic. Please try again.'),
    { statusCode: 504, code: 'CLEVER_POLL_TIMEOUT', retryable: true, canFallback: true }
  );
}

type CleverLevel = 'human' | 'mixed' | 'likely' | 'ai';

function scoreToLevel(score: number): { level: CleverLevel; label: string } {
  if (score >= 80) return { level: 'ai', label: 'AI-generated' };
  if (score >= 60) return { level: 'likely', label: 'Likely AI-generated' };
  if (score >= 40) return { level: 'mixed', label: 'Unclear (mixed signals)' };
  return { level: 'human', label: 'Human-written' };
}

function mapSentenceVerdict(rawColor: string | undefined, rawVerdict: string | undefined, score: number): CleverLevel {
  const c = (rawColor || '').toLowerCase();
  if (c === 'green') return 'human';
  if (c === 'yellow') return 'mixed';
  if (c === 'orange') return 'likely';
  if (c === 'red') return 'ai';

  const v = (rawVerdict || '').toLowerCase();
  if (v.includes('human')) return 'human';
  if (v.includes('mixed')) return 'mixed';
  if (v.includes('likely')) return 'likely';
  if (v === 'ai' || v.includes('machine')) return 'ai';
  return scoreToLevel(score).level;
}

async function callCleverDetector(text: string) {
  const words = countWords(text);
  if (words < 80) {
    throw Object.assign(
      new Error(`Clever AI Detector requires at least 80 words (current text has ${words} words).`),
      { statusCode: 400, code: 'DETECTOR_MIN_WORDS', retryable: false }
    );
  }
  if (words > 10000) {
    throw Object.assign(
      new Error(`Clever AI Detector supports up to 10,000 words (current text has ${words} words).`),
      { statusCode: 400, code: 'DETECTOR_MAX_WORDS', retryable: false }
    );
  }

  const session = await createCleverSession('/ai-detector');
  const submitRes = await fetch('https://cleverhumanizer.ai/ai-detector/jobs', {
    method: 'POST',
    headers: {
      'User-Agent': CLEVER_UA,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Cookie: serializeCookies(session.cookies),
      'X-CSRF-TOKEN': session.csrfToken,
      'X-Guest-Access-Token': session.guestToken,
      'X-Client-Fingerprint': session.fingerprint,
      Referer: 'https://cleverhumanizer.ai/ai-detector',
      Origin: 'https://cleverhumanizer.ai',
    },
    body: JSON.stringify({ text }),
  });

  absorbCookies(session.cookies, submitRes.headers);
  const submitData = (await submitRes.json().catch(() => ({}))) as {
    job_id?: string;
    error?: boolean | string;
    error_type?: string;
    message?: string;
  };

  if (submitRes.status === 403 && submitData.error_type === 'challenge_required') {
    throw Object.assign(
      new Error('Clever AI Detector requested an interactive security check due to traffic. Please try again.'),
      { statusCode: 403, code: 'DETECTOR_CHALLENGE_REQUIRED', retryable: true }
    );
  }

  if (!submitRes.ok || !submitData.job_id) {
    throw Object.assign(
      new Error(
        submitData.message ||
          (typeof submitData.error === 'string' ? submitData.error : '') ||
          'Clever AI Detector is temporarily busy. Please try again.'
      ),
      { statusCode: submitRes.status >= 400 ? submitRes.status : 502, code: 'DETECTOR_ERROR', retryable: true }
    );
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < 25000) {
    await sleep(1000);
    const pollRes = await fetch(
      `https://cleverhumanizer.ai/ai-detector/jobs/${encodeURIComponent(submitData.job_id)}`,
      {
        method: 'GET',
        headers: {
          'User-Agent': CLEVER_UA,
          Accept: 'application/json',
          Cookie: serializeCookies(session.cookies),
          'X-Client-Fingerprint': session.fingerprint,
          Referer: 'https://cleverhumanizer.ai/ai-detector',
        },
      }
    );

    if (!pollRes.ok) {
      if (pollRes.status === 429 || pollRes.status === 503) continue;
      throw Object.assign(
        new Error(`Clever AI Detector check failed (HTTP ${pollRes.status}). Please try again.`),
        { statusCode: 502, code: 'DETECTOR_POLL_ERROR', retryable: true }
      );
    }

    const job = (await pollRes.json()) as {
      status?: string;
      error?: string;
      result?: {
        ai_score?: number;
        ai_probability_percent?: number;
        human_probability_percent?: number;
        word_count?: number;
        sentence_count?: number;
        explanation?: { signals?: string[] };
        sentence_details?: Array<{
          index?: number;
          text?: string;
          color?: string;
          verdict?: string;
          ai_score?: number;
          reasons?: string[];
        }>;
      };
    };

    if (job.status === 'completed' && job.result) {
      const r = job.result;
      const aiScore = Math.max(0, Math.min(100, Math.round(r.ai_probability_percent ?? r.ai_score ?? 0)));
      const humanScore = Math.max(0, Math.min(100, Math.round(r.human_probability_percent ?? 100 - aiScore)));
      const { level, label } = scoreToLevel(aiScore);
      const sentences = Array.isArray(r.sentence_details)
        ? r.sentence_details.map((s, idx) => {
            const sScore = Math.max(0, Math.min(100, Math.round(s.ai_score ?? 0)));
            return {
              index: typeof s.index === 'number' ? s.index : idx,
              text: s.text || '',
              verdict: mapSentenceVerdict(s.color, s.verdict, sScore),
              aiScore: sScore,
              reasons: Array.isArray(s.reasons) ? s.reasons : [],
            };
          })
        : [];

      return {
        aiScore,
        humanScore,
        level,
        levelLabel: label,
        signals: Array.isArray(r.explanation?.signals) ? r.explanation.signals : [],
        sentenceDetails: sentences,
        wordCount: r.word_count ?? words,
        sentenceCount: r.sentence_count ?? sentences.length,
        checkedAt: new Date().toISOString(),
      };
    }

    if (job.status === 'failed' || job.status === 'cancelled' || job.error) {
      throw Object.assign(
        new Error(job.error || 'Clever AI Detector could not analyze this draft. Please try again.'),
        { statusCode: 502, code: 'DETECTOR_FAILED', retryable: true }
      );
    }
  }

  throw Object.assign(
    new Error('Clever AI Detector timed out due to heavy traffic. Please try again.'),
    { statusCode: 504, code: 'DETECTOR_TIMEOUT', retryable: true }
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      humanizer: 'cleverhumanizer.ai',
      detector: 'cleverhumanizer.ai/ai-detector',
    });
  });

  app.post('/api/generate', async (req, res) => {
    try {
      const {
        prompt,
        format = 'essay',
        wordCount = 350,
        paragraphCount = 4,
        bulletCount = 6,
        bulletStyle = 'unordered',
        bulletDetail = 'balanced',
        tone = 'High-school',
        language = 'English',
        disallowed = '',
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 5) {
        res.status(400).json({
          error: 'Please enter a prompt describing your topic or essay requirements.',
          code: 'INVALID_PROMPT',
          retryable: false,
        });
        return;
      }

      const safeFormat: 'essay' | 'bullets' = format === 'bullets' ? 'bullets' : 'essay';
      const safeWords = Math.max(60, Math.min(2500, Number(wordCount) || 350));
      const safeParagraphs = Math.max(1, Math.min(12, Number(paragraphCount) || 4));
      const safeBulletCount = Math.max(2, Math.min(20, Number(bulletCount) || 6));
      const safeBulletStyle: 'unordered' | 'numbered' | 'titled' =
        bulletStyle === 'numbered' || bulletStyle === 'titled' ? bulletStyle : 'unordered';
      const safeBulletDetail: 'brief' | 'balanced' | 'detailed' =
        bulletDetail === 'brief' || bulletDetail === 'detailed' ? bulletDetail : 'balanced';
      const safeTone = String(tone || 'High-school').slice(0, 60);
      const safeLanguage = String(language || 'English').slice(0, 60);
      const safeDisallowed = String(disallowed || '').slice(0, 500);

      const { symbols, words } = parseDisallowed(safeDisallowed);
      const ai = getGeminiClient();

      const toneGuide =
        safeTone === 'High-school'
          ? 'Write in an authentic high-school student voice (grades 10-12): clear, relatable, natural everyday phrasing, varied sentence length, grounded examples, no pompous university jargon, and zero robotic transitions like "In conclusion", "Moreover", "Furthermore", "Delve into", or "In today\'s fast-paced world".'
          : `Write in a natural ${safeTone} tone of voice that feels authentically human-authored without stiff AI cliches.`;

      const detailGuide =
        safeBulletDetail === 'brief'
          ? 'Keep each point brief and punchy (one concise sentence or phrase).'
          : safeBulletDetail === 'detailed'
            ? 'Make each point detailed and thorough (2 to 4 clear sentences explaining the idea).'
            : 'Keep each point balanced (1 to 2 clear, informative sentences).';

      const styleGuide =
        safeBulletStyle === 'titled'
          ? 'Format every single item as "Short Topic Label: clear explanation" (for example, "Time Management: Students learn to balance homework and rest.").'
          : safeBulletStyle === 'numbered'
            ? 'Order the points logically as an enumeration sequence.'
            : 'Write each point as a clean standalone statement.';

      const formatGuide =
        safeFormat === 'essay'
          ? `Format as an essay with EXACTLY ${safeParagraphs} well-connected paragraphs inside the "sections" array. Do not put headings inside paragraphs.`
          : `Format as EXACTLY ${safeBulletCount} clear, scannable items inside the "sections" array totaling around ${safeWords} words. ${styleGuide} ${detailGuide} Do NOT include leading numbers like "1." or bullet symbols like "-", "*", or "•" inside the section strings—just the text of each item.`;

      const avoidGuide =
        symbols.length > 0 || words.length > 0
          ? `STRICT EXCLUSIONS: Never use any of these symbols: [${symbols.join(', ')}] and never use any of these words/phrases: [${words.join(', ')}].`
          : 'Avoid markdown formatting symbols like **, ##, or backticks.';

      const systemInstruction = [
        `You are a skilled writer drafting original content in ${safeLanguage}.`,
        toneGuide,
        formatGuide,
        `Target total length: approximately ${safeWords} words across all sections combined.`,
        avoidGuide,
        'Return clean JSON matching the schema with a concise document "title" and the "sections" array.',
      ].join('\n');

      const response = await withRetries(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Topic / Requirements:\n${prompt.trim()}`,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'A clear, natural title for the piece.',
                },
                sections: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    safeFormat === 'essay'
                      ? `Exactly ${safeParagraphs} essay paragraphs.`
                      : `Exactly ${safeBulletCount} list items without leading bullet characters or numbers.`,
                },
              },
              required: ['title', 'sections'],
            },
          },
        })
      );

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        throw Object.assign(
          new Error('Gemini returned an empty response. Please try generating again.'),
          { statusCode: 502, code: 'EMPTY_MODEL_RESPONSE', retryable: true }
        );
      }

      const parsed = JSON.parse(rawJson) as { title?: string; sections?: string[] };
      const title = sanitizeText(parsed.title || 'Generated Draft', safeDisallowed);
      const sections = (Array.isArray(parsed.sections) ? parsed.sections : [])
        .map((s) => sanitizeText(String(s), safeDisallowed))
        .filter(Boolean);

      if (sections.length === 0) {
        throw Object.assign(
          new Error('The model did not produce any paragraphs or bullet points. Please retry.'),
          { statusCode: 502, code: 'EMPTY_SECTIONS', retryable: true }
        );
      }

      const rawText = formatSectionsToRawText(sections, safeFormat, safeDisallowed, safeBulletStyle);

      res.json({
        title,
        sections,
        format: safeFormat,
        bulletStyle: safeBulletStyle,
        rawText,
      });
    } catch (err: unknown) {
      const e = err as { statusCode?: number; code?: string; retryable?: boolean; message?: string };
      const msg = e?.message || 'Failed to generate draft with Gemini.';
      let status = e?.statusCode || 500;
      let code = e?.code || 'GEMINI_ERROR';
      let retryable = e?.retryable ?? true;

      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        status = 429;
        code = 'GEMINI_RATE_LIMIT';
        retryable = true;
      } else if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        status = 403;
        code = 'GEMINI_AUTH_ERROR';
        retryable = false;
      } else if (/503|UNAVAILABLE|overloaded/i.test(msg)) {
        status = 503;
        code = 'GEMINI_OVERLOADED';
        retryable = true;
      }

      res.status(status).json({
        error:
          code === 'GEMINI_RATE_LIMIT'
            ? 'Gemini API is experiencing high traffic right now. Please wait a moment and try again.'
            : code === 'GEMINI_OVERLOADED'
              ? 'The Gemini model is temporarily busy due to traffic. Please try again.'
              : msg,
        code,
        retryable,
      });
    }
  });

  app.post('/api/humanize', async (req, res) => {
    try {
      const {
        title = 'Generated Draft',
        sections = [],
        format = 'essay',
        bulletStyle = 'unordered',
        tone = 'High-school',
        language = 'English',
        disallowed = '',
        humanizerStyle = 'auto',
        mode = 'cleverhumanizer',
      } = req.body ?? {};

      if (!Array.isArray(sections) || sections.length === 0) {
        res.status(400).json({
          error: 'No draft content provided to humanize.',
          code: 'INVALID_INPUT',
          retryable: false,
        });
        return;
      }

      const safeFormat: 'essay' | 'bullets' = format === 'bullets' ? 'bullets' : 'essay';
      const safeBulletStyle: 'unordered' | 'numbered' | 'titled' =
        bulletStyle === 'numbered' || bulletStyle === 'titled' ? bulletStyle : 'unordered';
      const safeDisallowed = String(disallowed || '');
      const warnings: string[] = [];

      if (mode === 'gemini-fallback') {
        const ai = getGeminiClient();
        const { symbols, words } = parseDisallowed(safeDisallowed);
        const avoidGuide =
          symbols.length > 0 || words.length > 0
            ? `STRICTLY FORBIDDEN symbols: [${symbols.join(', ')}]. STRICTLY FORBIDDEN words: [${words.join(', ')}].`
            : '';

        const response = await withRetries(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: JSON.stringify({ title, sections }),
            config: {
              systemInstruction: [
                `Rewrite each section in ${language} so it reads like genuine, unpolished-yet-clear human writing in a ${tone} voice.`,
                'Vary sentence rhythm naturally (mix short direct sentences with longer conversational ones). Eliminate predictable AI phrasing, symmetrical parallelisms, and stiff transitions.',
                `Keep the EXACT same number of items (${sections.length}) in the "sections" array and preserve core facts/meaning.`,
                avoidGuide,
                'Return JSON with "title" and "sections".',
              ].join('\n'),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  sections: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['title', 'sections'],
              },
            },
          })
        );

        const parsed = JSON.parse((response.text ?? '{}').trim()) as { title?: string; sections?: string[] };
        const outTitle = sanitizeText(parsed.title || title, safeDisallowed);
        const outSections = (parsed.sections && parsed.sections.length > 0 ? parsed.sections : sections)
          .map((s) => sanitizeText(String(s), safeDisallowed))
          .filter(Boolean);

        warnings.push('Processed with built-in Gemini fallback humanizer (CleverHumanizer.ai was bypassed for this run).');

        res.json({
          title: outTitle,
          sections: outSections,
          format: safeFormat,
          bulletStyle: safeBulletStyle,
          rawText: formatSectionsToRawText(outSections, safeFormat, safeDisallowed, safeBulletStyle),
          alternate: null,
          provider: 'gemini-fallback',
          warnings,
        });
        return;
      }

      const resolvedStyle: 'casual' | 'academic' =
        humanizerStyle === 'academic' ||
        (humanizerStyle === 'auto' && (tone === 'Academic' || tone === 'Professional'))
          ? 'academic'
          : 'casual';

      const cleverResult = await withRetries(
        () =>
          callCleverHumanizer({
            sections: sections.map(String),
            format: safeFormat,
            style: resolvedStyle,
          }),
        2
      );

      const outTitle = sanitizeText(title, safeDisallowed);
      const outSections = splitHumanizedIntoSections(cleverResult.primaryText, sections.length)
        .map((s) => sanitizeText(s, safeDisallowed))
        .filter(Boolean);

      let alternate = null;
      if (cleverResult.secondaryText) {
        const altSections = splitHumanizedIntoSections(cleverResult.secondaryText, sections.length)
          .map((s) => sanitizeText(s, safeDisallowed))
          .filter(Boolean);
        if (altSections.length > 0) {
          alternate = {
            title: outTitle,
            sections: altSections,
            format: safeFormat,
            bulletStyle: safeBulletStyle,
            rawText: formatSectionsToRawText(altSections, safeFormat, safeDisallowed, safeBulletStyle),
          };
        }
      }

      res.json({
        title: outTitle,
        sections: outSections,
        format: safeFormat,
        bulletStyle: safeBulletStyle,
        rawText: formatSectionsToRawText(outSections, safeFormat, safeDisallowed, safeBulletStyle),
        alternate,
        provider: 'cleverhumanizer.ai',
        warnings,
      });
    } catch (err: unknown) {
      const e = err as {
        statusCode?: number;
        code?: string;
        retryable?: boolean;
        canFallback?: boolean;
        message?: string;
      };
      res.status(e?.statusCode || 502).json({
        error: e?.message || 'Unable to reach CleverHumanizer.ai right now. Please try again.',
        code: e?.code || 'CLEVER_ERROR',
        retryable: e?.retryable ?? true,
        canFallback: e?.canFallback ?? true,
      });
    }
  });

  app.post('/api/detect', async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({
          error: 'No text provided to analyze.',
          code: 'INVALID_INPUT',
          retryable: false,
        });
        return;
      }

      const detection = await withRetries(() => callCleverDetector(text.trim()), 2);
      res.json(detection);
    } catch (err: unknown) {
      const e = err as {
        statusCode?: number;
        code?: string;
        retryable?: boolean;
        message?: string;
      };
      res.status(e?.statusCode || 502).json({
        error: e?.message || 'Unable to reach Clever AI Detector right now. Please try again.',
        code: e?.code || 'DETECTOR_ERROR',
        retryable: e?.retryable ?? true,
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Serve a clean no-WebSocket /@vite/client shim because HMR is disabled behind the Cloud Run proxy
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`dugas.ai server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
