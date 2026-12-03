import {
  BulletDetail,
  BulletStyle,
  GenerationSettings,
  OutputFormat,
  ToneOfVoice,
} from '../types';

export interface PromptDetectionResult {
  format?: OutputFormat;
  wordCount?: number;
  paragraphCount?: number;
  bulletCount?: number;
  bulletStyle?: BulletStyle;
  bulletDetail?: BulletDetail;
  tone?: ToneOfVoice;
  language?: string;
  badges: string[];
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
};

function parseCountToken(token: string | undefined): number | null {
  if (!token) return null;
  const normalized = token.trim().toLowerCase();
  if (/^\d+$/.test(normalized)) {
    return Number(normalized);
  }
  return NUMBER_WORDS[normalized] ?? null;
}

const NUM_TOKEN_PATTERN =
  '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)';

export function detectSettingsFromPrompt(prompt: string): PromptDetectionResult {
  const text = prompt.trim();
  if (!text) {
    return { badges: [] };
  }

  const lower = text.toLowerCase();
  const result: PromptDetectionResult = { badges: [] };

  // 1. Word count detection
  // Supports: "500 words", "500-word", "word count: 500", "between 400 and 600 words", "400-600 words"
  const rangeMatch = lower.match(
    /(?:between\s+)?(\d{2,4})\s*(?:to|and|-|–)\s*(\d{2,4})\s*-?\s*words?\b/
  );
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (low >= 30 && high <= 3000 && high >= low) {
      const target = Math.max(60, Math.min(2500, Math.round((low + high) / 2)));
      result.wordCount = target;
      result.badges.push(`${target} words`);
    }
  } else {
    const wordPatterns = [
      /\b(?:at\s+least|minimum\s+of|min|around|about|approx(?:imately)?|roughly|under|max(?:imum)?|up\s+to)?\s*(\d{2,4})\s*-?\s*words?\b/,
      /\bword\s*(?:count|limit|target)\s*(?:of|:|is|=)?\s*(\d{2,4})\b/,
    ];
    for (const rx of wordPatterns) {
      const m = lower.match(rx);
      if (m && m[1]) {
        const val = Number(m[1]);
        if (val >= 50 && val <= 3000) {
          const clamped = Math.max(60, Math.min(2500, val));
          result.wordCount = clamped;
          result.badges.push(`${clamped} words`);
          break;
        }
      }
    }
  }

  // 2. Paragraph count detection
  const paraRegexes = [
    new RegExp(`\\b${NUM_TOKEN_PATTERN}\\s*-?\\s*paragraphs?\\b`, 'i'),
    new RegExp(`\\bparagraphs?\\s*(?:count|:|of|=)?\\s*${NUM_TOKEN_PATTERN}\\b`, 'i'),
  ];
  for (const rx of paraRegexes) {
    const m = lower.match(rx);
    const parsed = parseCountToken(m?.[1]);
    if (parsed && parsed >= 1 && parsed <= 12) {
      result.paragraphCount = parsed;
      result.badges.push(`${parsed} ${parsed === 1 ? 'paragraph' : 'paragraphs'}`);
      break;
    }
  }

  // 3. Bullet / Enumeration item count detection
  const ADJ_MODIFIER =
    '(?:(?:key|main|important|essential|major|core|primary|brief|short|concise|detailed|thorough|in-depth|numbered|titled|labeled|simple|clear|practical|common|effective|top|best|good|possible|different)\\s+){0,2}';
  const bulletCountRegexes = [
    new RegExp(
      `\\b(?:top|give\\s+me|list|enumerate|include|write|provide)?\\s*${NUM_TOKEN_PATTERN}\\s+${ADJ_MODIFIER}(?:bullet(?:ed)?\\s*(?:points?|items?)?|bullets|points?|items?|reasons?|ways?|tips?|steps?|examples?|causes?|effects?|benefits?|advantages?|disadvantages?|facts?|takeaways?|arguments?|ideas?)\\b`,
      'i'
    ),
    new RegExp(`\\b${NUM_TOKEN_PATTERN}\\s*-\\s*(?:bullet|point|item|step)s?\\b`, 'i'),
  ];
  for (const rx of bulletCountRegexes) {
    const m = lower.match(rx);
    const parsed = parseCountToken(m?.[1]);
    if (parsed && parsed >= 2 && parsed <= 20) {
      result.bulletCount = parsed;
      result.badges.push(`${parsed} items`);
      break;
    }
  }

  // 4. Format detection (Essay vs Bullets/Enumeration)
  const hasBulletIntent =
    /\b(bullet(?:ed)?(?:\s+(?:form|format|list|points?))?|bullets|enumerat(?:e|ion|ed)|numbered\s+list|key\s+points|list\s+down|in\s+list\s+form|step[- ]by[- ]step)\b/.test(
      lower
    ) || Boolean(result.bulletCount && !/\bessay\b|\bparagraphs?\b/.test(lower));

  const hasEssayIntent =
    /\b(essay|paragraph\s+form|in\s+paragraphs?|five[- ]paragraph|multi[- ]paragraph)\b/.test(
      lower
    ) || Boolean(result.paragraphCount);

  if (hasBulletIntent && !hasEssayIntent) {
    result.format = 'bullets';
    result.badges.push('Bullets format');
  } else if (hasEssayIntent && !hasBulletIntent) {
    result.format = 'essay';
    result.badges.push('Essay format');
  } else if (hasBulletIntent && hasEssayIntent) {
    // Prefer whichever appears explicitly as format instruction
    if (/\b(bullet(?:ed)?\s+(?:form|format|points)|enumerat(?:e|ion))\b/.test(lower)) {
      result.format = 'bullets';
      result.badges.push('Bullets format');
    } else {
      result.format = 'essay';
      result.badges.push('Essay format');
    }
  }

  // 5. Enumeration / Bullet style detection
  if (
    /\b(numbered|number\s+list|enumeration|enumerate|ordered\s+list|1,\s*2,\s*3|step[- ]by[- ]step|ranked)\b/.test(
      lower
    )
  ) {
    result.bulletStyle = 'numbered';
    result.badges.push('Numbered list');
  } else if (
    /\b(titled|with\s+headings|with\s+titles|bold\s+(?:titles|labels)|term\s+and\s+definition|label(?:ed)?\s+points)\b/.test(
      lower
    )
  ) {
    result.bulletStyle = 'titled';
    result.badges.push('Titled points');
  } else if (/\b(bullet(?:ed)?|bullets|unordered)\b/.test(lower)) {
    result.bulletStyle = 'unordered';
  }

  // 6. Bullet detail level detection
  if (/\b(brief|short\s+(?:bullets|points|list)|one[- ]liner|concise\s+(?:bullets|points)|quick\s+list)\b/.test(lower)) {
    result.bulletDetail = 'brief';
    result.badges.push('Brief points');
  } else if (/\b(detailed|in[- ]depth|thorough|explain\s+each|elaborate\s+on\s+each)\b/.test(lower)) {
    result.bulletDetail = 'detailed';
    result.badges.push('Detailed points');
  }

  // 7. Tone detection
  if (/\b(high[- ]?school|10th\s+grade|11th\s+grade|12th\s+grade|teenager|student\s+voice)\b/.test(lower)) {
    result.tone = 'High-school';
    result.badges.push('High-school tone');
  } else if (/\b(academic|scholarly|research\s+paper|university|college[- ]level)\b/.test(lower)) {
    result.tone = 'Academic';
    result.badges.push('Academic tone');
  } else if (/\b(professional|business|executive|formal\s+report)\b/.test(lower)) {
    result.tone = 'Professional';
    result.badges.push('Professional tone');
  } else if (/\b(conversational|friendly)\b/.test(lower)) {
    result.tone = 'Conversational';
    result.badges.push('Conversational tone');
  } else if (/\b(casual|laid[- ]back|informal)\b/.test(lower)) {
    result.tone = 'Casual';
    result.badges.push('Casual tone');
  }

  // 8. Language detection
  const langMatch = lower.match(
    /\b(?:written\s+in|in)\s+(english|spanish|french|german|portuguese|filipino|tagalog)\b/
  );
  if (langMatch) {
    const l = langMatch[1];
    if (l === 'filipino' || l === 'tagalog') {
      result.language = 'Filipino / Tagalog';
    } else {
      result.language = l.charAt(0).toUpperCase() + l.slice(1);
    }
    result.badges.push(result.language);
  }

  return result;
}

export function applyDetectedSettings(
  current: GenerationSettings,
  detected: PromptDetectionResult,
  pinnedKeys: Set<keyof GenerationSettings>
): GenerationSettings {
  const next = { ...current };

  if (detected.wordCount !== undefined && !pinnedKeys.has('wordCount')) {
    next.wordCount = detected.wordCount;
  }
  if (detected.paragraphCount !== undefined && !pinnedKeys.has('paragraphCount')) {
    next.paragraphCount = detected.paragraphCount;
  }
  if (detected.bulletCount !== undefined && !pinnedKeys.has('bulletCount')) {
    next.bulletCount = detected.bulletCount;
  }
  if (detected.bulletStyle !== undefined && !pinnedKeys.has('bulletStyle')) {
    next.bulletStyle = detected.bulletStyle;
  }
  if (detected.bulletDetail !== undefined && !pinnedKeys.has('bulletDetail')) {
    next.bulletDetail = detected.bulletDetail;
  }
  if (detected.tone !== undefined && !pinnedKeys.has('tone')) {
    next.tone = detected.tone;
  }
  if (detected.language !== undefined && !pinnedKeys.has('language')) {
    next.language = detected.language;
  }

  return next;
}
