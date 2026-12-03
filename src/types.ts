export type OutputFormat = 'essay' | 'bullets';

export type ToneOfVoice =
  | 'High-school'
  | 'Conversational'
  | 'Casual'
  | 'Academic'
  | 'Professional';

export type CleverHumanizerStyle = 'auto' | 'casual' | 'academic';

export type BulletStyle = 'unordered' | 'numbered' | 'titled';

export type BulletDetail = 'brief' | 'balanced' | 'detailed';

export interface GenerationSettings {
  wordCount: number;
  paragraphCount: number;
  bulletCount: number;
  bulletStyle: BulletStyle;
  bulletDetail: BulletDetail;
  tone: ToneOfVoice;
  language: string;
  disallowed: string;
  humanizerStyle: CleverHumanizerStyle;
}

export const DEFAULT_SETTINGS: GenerationSettings = {
  wordCount: 350,
  paragraphCount: 4,
  bulletCount: 6,
  bulletStyle: 'unordered',
  bulletDetail: 'balanced',
  tone: 'High-school',
  language: 'English',
  disallowed: '',
  humanizerStyle: 'auto',
};

export interface DraftDocument {
  title: string;
  sections: string[];
  format: OutputFormat;
  bulletStyle?: BulletStyle;
  rawText: string;
}

export type AiDetectionLevel = 'human' | 'mixed' | 'likely' | 'ai';

export interface AiSentenceDetail {
  index: number;
  text: string;
  verdict: AiDetectionLevel;
  aiScore: number;
  reasons: string[];
}

export interface AiDetectionResult {
  aiScore: number;
  humanScore: number;
  level: AiDetectionLevel;
  levelLabel: string;
  signals: string[];
  sentenceDetails: AiSentenceDetail[];
  wordCount: number;
  sentenceCount: number;
  checkedAt: string;
}

export const AI_DETECTION_LEVELS: Array<{
  level: AiDetectionLevel;
  label: string;
  shortLabel: string;
  range: string;
  description: string;
}> = [
  {
    level: 'human',
    label: 'Human-written',
    shortLabel: 'Surely human',
    range: '0–39%',
    description: 'Reads naturally with strong human phrasing.',
  },
  {
    level: 'mixed',
    label: 'Unclear (mixed signals)',
    shortLabel: 'Mixed',
    range: '40–59%',
    description: 'Contains a blend of human and AI-like patterns.',
  },
  {
    level: 'likely',
    label: 'Likely AI-generated',
    shortLabel: 'Likely AI',
    range: '60–79%',
    description: 'Several sentences and overall cadence lean AI-like.',
  },
  {
    level: 'ai',
    label: 'AI-generated',
    shortLabel: 'Surely AI',
    range: '80–100%',
    description: 'Strong AI-like signals across sentences and structure.',
  },
];

export interface WorkflowResult {
  id: string;
  prompt: string;
  format: OutputFormat;
  settings: GenerationSettings;
  original: DraftDocument;
  humanized: DraftDocument;
  alternateHumanized?: DraftDocument | null;
  humanizerProvider: 'cleverhumanizer.ai' | 'gemini-fallback';
  humanizedDetection?: AiDetectionResult | null;
  originalDetection?: AiDetectionResult | null;
  detectionError?: string | null;
  warnings: string[];
  createdAt: string;
}

export interface ApiErrorPayload {
  error: string;
  code: string;
  retryable?: boolean;
  canFallback?: boolean;
}
