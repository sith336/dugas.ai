import { useState, useRef, useEffect } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { PromptView } from './components/PromptView';
import { SettingsView } from './components/SettingsView';
import { WorkflowView, WorkflowStage } from './components/WorkflowView';
import { OutputView } from './components/OutputView';
import { HowItWorksView } from './components/HowItWorksView';
import {
  applyDetectedSettings,
  detectSettingsFromPrompt,
} from './utils/promptDetector';
import {
  AiDetectionResult,
  ApiErrorPayload,
  DEFAULT_SETTINGS,
  DraftDocument,
  GenerationSettings,
  OutputFormat,
  WorkflowResult,
} from './types';

type Screen = 'prompt' | 'settings' | 'workflow' | 'output' | 'how-it-works';

interface RunContext {
  prompt: string;
  format: OutputFormat;
  settings: GenerationSettings;
}

const HISTORY_STORAGE_KEY = 'dugas_draft_history_v1';

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('prompt');
  const [prompt, setPrompt] = useState('');
  const [format, setFormat] = useState<OutputFormat>('essay');
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [detectedBadges, setDetectedBadges] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  const pinnedFormatRef = useRef(false);
  const pinnedKeysRef = useRef<Set<keyof GenerationSettings>>(new Set());

  const [workflowStage, setWorkflowStage] = useState<WorkflowStage>('generating');
  const [failedStage, setFailedStage] = useState<'generating' | 'humanizing' | null>(null);
  const [progress, setProgress] = useState(12);
  const [apiError, setApiError] = useState<ApiErrorPayload | null>(null);

  const [activeRun, setActiveRun] = useState<RunContext | null>(null);
  const activeRunRef = useRef<RunContext | null>(null);

  const [originalDraft, setOriginalDraft] = useState<DraftDocument | null>(null);
  const [result, setResult] = useState<WorkflowResult | null>(null);
  const [isCheckingDetection, setIsCheckingDetection] = useState(false);

  const [history, setHistory] = useState<WorkflowResult[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as WorkflowResult[]) : [];
    } catch {
      return [];
    }
  });

  const abortRef = useRef<AbortController | null>(null);
  const progressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 12)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    };
  }, []);

  const stopProgressTimer = () => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  };

  const startSmoothProgress = (start: number, ceiling: number) => {
    stopProgressTimer();
    setProgress(start);
    progressTimerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= ceiling) return prev;
        const step = Math.max(1, Math.round((ceiling - prev) * 0.14));
        return Math.min(ceiling, prev + step);
      });
    }, 260);
  };

  const pushHistory = (entry: WorkflowResult) => {
    setHistory((prev) => [entry, ...prev.filter((i) => i.id !== entry.id)].slice(0, 12));
  };

  const resetComposerForNextPrompt = () => {
    setPrompt('');
    setFormat('essay');
    setSettings({ ...DEFAULT_SETTINGS });
    setDetectedBadges([]);
    setValidationError(null);
    pinnedFormatRef.current = false;
    pinnedKeysRef.current.clear();
  };

  const handlePromptChange = (nextPrompt: string) => {
    setPrompt(nextPrompt);
    if (validationError) setValidationError(null);

    if (!nextPrompt.trim()) {
      setDetectedBadges([]);
      pinnedFormatRef.current = false;
      pinnedKeysRef.current.clear();
      return;
    }

    const detected = detectSettingsFromPrompt(nextPrompt);
    setDetectedBadges(detected.badges);

    if (detected.format && !pinnedFormatRef.current) {
      setFormat(detected.format);
    }

    setSettings((prev) =>
      applyDetectedSettings(prev, detected, pinnedKeysRef.current)
    );
  };

  const handleManualFormatChange = (nextFmt: OutputFormat) => {
    pinnedFormatRef.current = true;
    setFormat(nextFmt);
  };

  const detectDraftLevel = async (
    text: string,
    signal?: AbortSignal
  ): Promise<{ detection: AiDetectionResult | null; error: string | null }> => {
    if (countWords(text) < 80) {
      return { detection: null, error: null };
    }
    try {
      const res = await fetch('/api/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal,
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          detection: null,
          error: data.error || 'Clever AI Detector could not analyze this text right now.',
        };
      }
      return { detection: data as AiDetectionResult, error: null };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { detection: null, error: null };
      }
      return {
        detection: null,
        error: 'Unable to reach Clever AI Detector right now. You can retry the check below.',
      };
    }
  };

  const runHumanizeStep = async (
    draft: DraftDocument,
    humanizeMode: 'cleverhumanizer' | 'gemini-fallback' = 'cleverhumanizer',
    runContext?: RunContext
  ) => {
    const ctx: RunContext = runContext ??
      activeRunRef.current ?? {
        prompt,
        format,
        settings,
      };

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setWorkflowStage('humanizing');
    setFailedStage(null);
    setApiError(null);
    startSmoothProgress(54, 92);

    try {
      const res = await fetch('/api/humanize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          sections: draft.sections,
          format: draft.format,
          bulletStyle: ctx.settings.bulletStyle,
          tone: ctx.settings.tone,
          language: ctx.settings.language,
          disallowed: ctx.settings.disallowed,
          humanizerStyle: ctx.settings.humanizerStyle,
          mode: humanizeMode,
        }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok) {
        stopProgressTimer();
        setFailedStage('humanizing');
        setWorkflowStage('error');
        setApiError({
          error: data.error || 'Failed to humanize draft.',
          code: data.code || 'CLEVER_ERROR',
          retryable: data.retryable ?? true,
          canFallback: data.canFallback ?? true,
        });
        return;
      }

      const humanizedDoc: DraftDocument = {
        title: data.title,
        sections: data.sections,
        format: data.format,
        bulletStyle: data.bulletStyle ?? ctx.settings.bulletStyle,
        rawText: data.rawText,
      };

      const alternateDoc: DraftDocument | null = data.alternate
        ? {
            title: data.alternate.title,
            sections: data.alternate.sections,
            format: data.alternate.format,
            bulletStyle: data.alternate.bulletStyle ?? ctx.settings.bulletStyle,
            rawText: data.alternate.rawText,
          }
        : null;

      setProgress(95);

      const { detection: humanizedDetection, error: detectionError } =
        await detectDraftLevel(humanizedDoc.rawText, controller.signal);

      stopProgressTimer();
      setProgress(100);

      const completed: WorkflowResult = {
        id: crypto.randomUUID(),
        prompt: ctx.prompt,
        format: ctx.format,
        settings: ctx.settings,
        original: draft,
        humanized: humanizedDoc,
        alternateHumanized: alternateDoc,
        humanizerProvider: data.provider || 'cleverhumanizer.ai',
        humanizedDetection,
        originalDetection: null,
        detectionError,
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        createdAt: new Date().toISOString(),
      };

      setResult(completed);
      pushHistory(completed);
      resetComposerForNextPrompt();
      setWorkflowStage('ready');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      stopProgressTimer();
      setFailedStage('humanizing');
      setWorkflowStage('error');
      setApiError({
        error: 'Network interruption while connecting to CleverHumanizer.ai. Please try again.',
        code: 'NETWORK_ERROR',
        retryable: true,
        canFallback: true,
      });
    }
  };

  const startPipeline = async (override?: RunContext) => {
    const runContext: RunContext = override
      ? {
          prompt: override.prompt,
          format: override.format,
          settings: { ...override.settings },
        }
      : {
          prompt,
          format,
          settings: { ...settings },
        };

    if (runContext.prompt.trim().length < 5) {
      setValidationError('Please enter at least a brief topic or essay requirement.');
      return;
    }

    setValidationError(null);
    activeRunRef.current = runContext;
    setActiveRun(runContext);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setScreen('workflow');
    setWorkflowStage('generating');
    setFailedStage(null);
    setApiError(null);
    setOriginalDraft(null);
    startSmoothProgress(10, 48);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: runContext.prompt,
          format: runContext.format,
          wordCount: runContext.settings.wordCount,
          paragraphCount: runContext.settings.paragraphCount,
          bulletCount: runContext.settings.bulletCount,
          bulletStyle: runContext.settings.bulletStyle,
          bulletDetail: runContext.settings.bulletDetail,
          tone: runContext.settings.tone,
          language: runContext.settings.language,
          disallowed: runContext.settings.disallowed,
        }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok) {
        stopProgressTimer();
        setFailedStage('generating');
        setWorkflowStage('error');
        setApiError({
          error: data.error || 'Gemini could not complete the draft right now.',
          code: data.code || 'GEMINI_ERROR',
          retryable: data.retryable ?? true,
        });
        return;
      }

      const generated: DraftDocument = {
        title: data.title,
        sections: data.sections,
        format: data.format,
        bulletStyle: data.bulletStyle ?? runContext.settings.bulletStyle,
        rawText: data.rawText,
      };
      setOriginalDraft(generated);
      await runHumanizeStep(generated, 'cleverhumanizer', runContext);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      stopProgressTimer();
      setFailedStage('generating');
      setWorkflowStage('error');
      setApiError({
        error: 'Connection issue while reaching the Gemini API. Please try again.',
        code: 'NETWORK_ERROR',
        retryable: true,
      });
    }
  };

  const handleCheckDetection = async (target: 'humanized' | 'original') => {
    if (!result || isCheckingDetection) return;
    const textToCheck =
      target === 'humanized' ? result.humanized.rawText : result.original.rawText;

    setIsCheckingDetection(true);
    const { detection, error } = await detectDraftLevel(textToCheck);
    setIsCheckingDetection(false);

    setResult((prev) => {
      if (!prev) return prev;
      const updated: WorkflowResult = {
        ...prev,
        humanizedDetection:
          target === 'humanized' && detection ? detection : prev.humanizedDetection,
        originalDetection:
          target === 'original' && detection ? detection : prev.originalDetection,
        detectionError: error,
      };
      pushHistory(updated);
      return updated;
    });
  };

  const handleCancelWorkflow = () => {
    abortRef.current?.abort();
    stopProgressTimer();
    setScreen('prompt');
  };

  const handleRetry = () => {
    if (failedStage === 'humanizing' && originalDraft) {
      void runHumanizeStep(
        originalDraft,
        'cleverhumanizer',
        activeRunRef.current ?? undefined
      );
    } else {
      void startPipeline(activeRunRef.current ?? undefined);
    }
  };

  const handleUseFallbackHumanizer = () => {
    if (originalDraft) {
      void runHumanizeStep(
        originalDraft,
        'gemini-fallback',
        activeRunRef.current ?? undefined
      );
    }
  };

  const handleUseOriginalAnyway = () => {
    if (!originalDraft) return;
    const ctx = activeRunRef.current ?? { prompt, format, settings };
    const completed: WorkflowResult = {
      id: crypto.randomUUID(),
      prompt: ctx.prompt,
      format: ctx.format,
      settings: ctx.settings,
      original: originalDraft,
      humanized: originalDraft,
      alternateHumanized: null,
      humanizerProvider: 'gemini-fallback',
      humanizedDetection: null,
      originalDetection: null,
      detectionError: null,
      warnings: [
        'CleverHumanizer.ai was unavailable; displaying your original Gemini LLM draft.',
      ],
      createdAt: new Date().toISOString(),
    };
    setResult(completed);
    pushHistory(completed);
    resetComposerForNextPrompt();
    setScreen('output');
  };

  const activeNavTab: ActiveTab =
    screen === 'how-it-works' ? 'how-it-works' : 'workspace';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8FC] text-[#171923]">
      <Navbar
        activeTab={activeNavTab}
        onNavigate={(tab) => {
          abortRef.current?.abort();
          stopProgressTimer();
          if (tab === 'workspace' && screen === 'output') {
            resetComposerForNextPrompt();
            setResult(null);
            setOriginalDraft(null);
          }
          setScreen(tab === 'how-it-works' ? 'how-it-works' : 'prompt');
        }}
        history={history}
        onSelectHistory={(item) => {
          resetComposerForNextPrompt();
          setOriginalDraft(item.original);
          setResult({
            ...item,
            settings: { ...DEFAULT_SETTINGS, ...item.settings },
          });
          setScreen('output');
        }}
        onClearHistory={() => setHistory([])}
      />

      <main className="flex-1">
        {screen === 'prompt' && (
          <PromptView
            prompt={prompt}
            onPromptChange={handlePromptChange}
            format={format}
            onFormatChange={handleManualFormatChange}
            settings={settings}
            detectedBadges={detectedBadges}
            onOpenSettings={() => setScreen('settings')}
            onGenerate={() => void startPipeline()}
            validationError={validationError}
          />
        )}

        {screen === 'settings' && (
          <SettingsView
            settings={settings}
            format={format}
            onFormatChange={handleManualFormatChange}
            onSave={(next, changedKeys) => {
              changedKeys.forEach((k) => pinnedKeysRef.current.add(k));
              setSettings(next);
              setScreen('prompt');
            }}
            onResetDefaults={() => {
              pinnedKeysRef.current.clear();
              pinnedFormatRef.current = false;
              setSettings({ ...DEFAULT_SETTINGS });
            }}
            onBack={() => setScreen('prompt')}
          />
        )}

        {screen === 'workflow' && (
          <WorkflowView
            stage={workflowStage}
            failedStage={failedStage}
            progress={progress}
            format={activeRun?.format ?? format}
            settings={activeRun?.settings ?? settings}
            error={apiError}
            hasOriginalDraft={Boolean(originalDraft)}
            onCancel={handleCancelWorkflow}
            onRetry={handleRetry}
            onUseFallbackHumanizer={handleUseFallbackHumanizer}
            onUseOriginalAnyway={handleUseOriginalAnyway}
            onViewContent={() => setScreen('output')}
          />
        )}

        {screen === 'output' && result && (
          <OutputView
            result={result}
            isCheckingDetection={isCheckingDetection}
            onCheckDetection={(target) => void handleCheckDetection(target)}
            onBackToPrompt={() => {
              resetComposerForNextPrompt();
              setScreen('prompt');
            }}
            onGenerateAgain={() =>
              void startPipeline({
                prompt: result.prompt,
                format: result.format,
                settings: result.settings,
              })
            }
            onNewPrompt={() => {
              resetComposerForNextPrompt();
              setResult(null);
              setOriginalDraft(null);
              setScreen('prompt');
            }}
          />
        )}

        {screen === 'how-it-works' && (
          <HowItWorksView onStartWriting={() => setScreen('prompt')} />
        )}
      </main>
    </div>
  );
}
