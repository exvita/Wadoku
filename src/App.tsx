import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Download,
  FileCode2,
  FileDown,
  FileUp,
  KeyRound,
  Printer,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { DEMO_DOCUMENT, DEMO_QUIZ } from './data/demoData';
import type {
  AiStats,
  DisplayPrefs,
  QuizBank,
  QuizBankKey,
  QuizData,
  QuizFilterKey,
  SavedApiConfig,
  ServerHealth,
  WadokuDocument,
  WadokuSection,
} from './types/wadoku';
import { renderRubyText } from './utils/safeRuby';
import {
  normalizeDocument,
  normalizeQuizData,
  normalizeStats,
} from './utils/normalizeWadoku';
import {
  buildPrintableHtmlSnapshot,
  downloadBlob,
  generateRandomBankC,
  getLevelStyle,
  QUIZ_KEYS,
  renderChapterCardPng,
  WADOKU_SKILL_MD,
} from './utils/wadokuUtils';
import { ApiConfigModal } from './components/ApiConfigModal';
import { DisplayDrawer } from './components/DisplayDrawer';
import { ExportCardModal } from './components/ExportCardModal';
import { ExportDataModal } from './components/ExportDataModal';
import { ImportDrawer } from './components/ImportDrawer';
import { QuizSection } from './components/QuizSection';
import { SectionCard } from './components/SectionCard';

const STORAGE_KEYS = {
  prefs: 'wadoku_prefs_v2',
  doc: 'wadoku_doc_v2',
  quiz: 'wadoku_quiz_v2',
  stats: 'wadoku_stats_v2',
  apis: 'wadoku_saved_apis_v2',
  activeApiId: 'wadoku_active_api_id_v2',
};

const DEFAULT_PREFS: DisplayPrefs = {
  fontSize: 15.5,
  pageWidth: '780px',
  theme: 'auto',
  showRuby: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const cfgInputRef = useRef<HTMLInputElement>(null);

  const [prefs, setPrefs] = useState<DisplayPrefs>(() => ({
    ...DEFAULT_PREFS,
    ...readStorage<Partial<DisplayPrefs>>(STORAGE_KEYS.prefs, {}),
  }));
  const [doc, setDoc] = useState<WadokuDocument>(() =>
    normalizeDocument(readStorage<unknown>(STORAGE_KEYS.doc, null), DEMO_DOCUMENT),
  );
  const [quiz, setQuiz] = useState<QuizData>(() =>
    normalizeQuizData(readStorage<unknown>(STORAGE_KEYS.quiz, null), DEMO_QUIZ),
  );
  const [stats, setStats] = useState<AiStats | null>(() =>
    normalizeStats(readStorage<unknown>(STORAGE_KEYS.stats, null)),
  );
  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [savedApis, setSavedApis] = useState<SavedApiConfig[]>(() =>
    readStorage<SavedApiConfig[]>(STORAGE_KEYS.apis, []),
  );
  const [activeApiId, setActiveApiId] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.activeApiId, ''),
  );
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const [activeDrawer, setActiveDrawer] = useState<'import' | 'display' | null>(null);
  const [foldsOpen, setFoldsOpen] = useState(false);

  const [bankKey, setBankKey] = useState<QuizBankKey>('A');
  const [typeFilter, setTypeFilter] = useState<QuizFilterKey>('A');
  const [bankC, setBankC] = useState<QuizBank | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({});
  const [isGraded, setIsGraded] = useState(false);
  const [answerFoldOpen, setAnswerFoldOpen] = useState(false);

  const [toast, setToast] = useState<string>('');
  const [cardModal, setCardModal] = useState<{ blob: Blob | null; filename: string }>({
    blob: null,
    filename: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: ServerHealth) => setHealth(data))
      .catch(() => setHealth(null));
  }, []);

  const activeCustomApi = useMemo<SavedApiConfig | null>(() => {
    if (!activeApiId) return null;
    return savedApis.find((a) => a.id === activeApiId) || null;
  }, [activeApiId, savedApis]);

  const handleSaveApi = (cfg: SavedApiConfig, setAsActive: boolean) => {
    setSavedApis((prev) => {
      const idx = prev.findIndex((x) => x.id === cfg.id);
      const next = idx >= 0 ? prev.map((x) => (x.id === cfg.id ? cfg : x)) : [cfg, ...prev];
      writeStorage(STORAGE_KEYS.apis, next);
      return next;
    });
    if (setAsActive) {
      setActiveApiId(cfg.id);
      writeStorage(STORAGE_KEYS.activeApiId, cfg.id);
    }
    showToast(`已保存并启用接口：${cfg.name} (${cfg.model})`);
  };

  const handleSelectActiveApi = (id: string) => {
    setActiveApiId(id);
    writeStorage(STORAGE_KEYS.activeApiId, id);
    if (!id) {
      showToast('已切换回服务端默认引擎。');
    } else {
      const found = savedApis.find((a) => a.id === id);
      if (found) showToast(`已启用接口：${found.name} (${found.model})`);
    }
  };

  const handleDeleteApi = (id: string) => {
    setSavedApis((prev) => {
      const next = prev.filter((x) => x.id !== id);
      writeStorage(STORAGE_KEYS.apis, next);
      return next;
    });
    if (activeApiId === id) {
      setActiveApiId('');
      writeStorage(STORAGE_KEYS.activeApiId, '');
    }
    showToast('已删除该接口配置。');
  };

  useEffect(() => {
    document.documentElement.style.setProperty('--fs-base', `${prefs.fontSize}px`);
    document.documentElement.style.setProperty('--page-w', prefs.pageWidth);
    writeStorage(STORAGE_KEYS.prefs, prefs);
  }, [prefs]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const shouldDark = prefs.theme === 'dark' || (prefs.theme === 'auto' && mq.matches);
      document.documentElement.classList.toggle('dark', shouldDark);
    };
    applyTheme();
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [prefs.theme]);

  useEffect(() => {
    const handleBeforePrint = () => {
      setFoldsOpen(true);
      setTypeFilter('ALL');
      setAnswerFoldOpen(true);
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => window.removeEventListener('beforeprint', handleBeforePrint);
  }, []);

  const currentBank = useMemo<QuizBank>(() => {
    if (bankKey === 'C') {
      return bankC || generateRandomBankC(quiz);
    }
    return quiz[bankKey] || quiz.A;
  }, [bankKey, bankC, quiz]);

  const totalQuestionCount = useMemo(() => {
    const countBank = (b?: QuizBank) =>
      b ? Object.values(b).reduce((sum, list) => sum + (list?.length || 0), 0) : 0;
    return countBank(quiz.A) + countBank(quiz.B);
  }, [quiz]);

  const totalWordEstimate = useMemo(() => {
    const pieces = (Array.isArray(doc.sections) ? doc.sections : []).flatMap((s) => [
      s.jpTitle || '',
      s.cnTitle || '',
      ...(Array.isArray(s.paragraphs) ? s.paragraphs : []).flatMap((p) => [p.jp || '', p.cn || '']),
    ]);
    return pieces.join('').replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
  }, [doc]);

  const handleUpdatePrefs = (patch: Partial<DisplayPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  };

  const handleGenerated = (payload: {
    document: WadokuDocument;
    quiz: QuizData;
    stats: AiStats;
  }) => {
    const safeDoc = normalizeDocument(payload.document, DEMO_DOCUMENT);
    const safeQuiz = normalizeQuizData(payload.quiz, DEMO_QUIZ);
    const safeStats = normalizeStats(payload.stats);
    setDoc(safeDoc);
    setQuiz(safeQuiz);
    setStats(safeStats);
    writeStorage(STORAGE_KEYS.doc, safeDoc);
    writeStorage(STORAGE_KEYS.quiz, safeQuiz);
    writeStorage(STORAGE_KEYS.stats, safeStats);
    setBankKey('A');
    setBankC(null);
    setTypeFilter('A');
    setUserAnswers({});
    setIsGraded(false);
    setAnswerFoldOpen(false);
    showToast(`精读已生成，耗时 ${safeStats?.elapsed ?? 0} 秒。`);
  };

  const handleRestoreDemo = () => {
    setDoc(DEMO_DOCUMENT);
    setQuiz(DEMO_QUIZ);
    setStats(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.doc);
      localStorage.removeItem(STORAGE_KEYS.quiz);
      localStorage.removeItem(STORAGE_KEYS.stats);
    } catch {
      // ignore
    }
    setBankKey('A');
    setBankC(null);
    setTypeFilter('A');
    setUserAnswers({});
    setIsGraded(false);
    setAnswerFoldOpen(false);
    setActiveDrawer(null);
    showToast('已恢复示范 Demo 内容。');
  };

  const handleChangeBank = (next: QuizBankKey) => {
    if (next === 'C' && !bankC) {
      setBankC(generateRandomBankC(quiz));
    }
    setBankKey(next);
    setIsGraded(false);
  };

  const handleReshuffleC = () => {
    setBankC(generateRandomBankC(quiz));
    setUserAnswers({});
    setIsGraded(false);
  };

  const handlePrintA4 = () => {
    setFoldsOpen(true);
    setTypeFilter('ALL');
    setAnswerFoldOpen(true);
    setTimeout(() => window.print(), 180);
  };

  const handleExportJson = (includeApis = false) => {
    const payload: Record<string, unknown> = {
      app: 'WadokuLab',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      prefs,
      document: doc,
      quiz,
      stats,
    };
    if (includeApis && savedApis.length > 0) {
      payload.apiConfigs = {
        savedApis,
        activeApiId,
      };
    }
    downloadBlob(
      JSON.stringify(payload, null, 2),
      'wadoku-lab-data.json',
      'application/json;charset=utf-8',
    );
    setExportModalOpen(false);
    showToast(
      includeApis && savedApis.length > 0
        ? `已导出学习数据、偏好设置及 ${savedApis.length} 个 API 接口配置。`
        : '已导出当前精读文章与偏好设置 JSON（不含 API 密钥）。',
    );
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        prefs?: Partial<DisplayPrefs>;
        document?: WadokuDocument;
        quiz?: QuizData;
        stats?: AiStats | null;
        apiConfigs?: {
          savedApis?: unknown;
          activeApiId?: unknown;
        };
      };
      if (parsed.prefs) {
        setPrefs((prev) => ({ ...prev, ...parsed.prefs }));
      }
      if (parsed.document && Array.isArray(parsed.document.sections)) {
        const safeDoc = normalizeDocument(parsed.document, DEMO_DOCUMENT);
        setDoc(safeDoc);
        writeStorage(STORAGE_KEYS.doc, safeDoc);
      }
      if (parsed.quiz && (parsed.quiz.A || parsed.quiz.B)) {
        const safeQuiz = normalizeQuizData(parsed.quiz, DEMO_QUIZ);
        setQuiz(safeQuiz);
        writeStorage(STORAGE_KEYS.quiz, safeQuiz);
        setBankC(null);
        setUserAnswers({});
        setIsGraded(false);
      }
      if (parsed.stats !== undefined) {
        const safeStats = normalizeStats(parsed.stats);
        setStats(safeStats);
        writeStorage(STORAGE_KEYS.stats, safeStats);
      }

      let importedApiCount = 0;
      if (parsed.apiConfigs && Array.isArray(parsed.apiConfigs.savedApis)) {
        const validApis: SavedApiConfig[] = [];
        for (const item of parsed.apiConfigs.savedApis) {
          if (!item || typeof item !== 'object') continue;
          const obj = item as Record<string, unknown>;
          const id = typeof obj.id === 'string' ? obj.id.trim() : '';
          const name = typeof obj.name === 'string' ? obj.name.trim() : '';
          const proto = typeof obj.proto === 'string' ? obj.proto.trim().toLowerCase() : '';
          const base = typeof obj.base === 'string' ? obj.base.trim().replace(/\/+$/, '') : '';
          const model = typeof obj.model === 'string' ? obj.model.trim() : '';
          const key = typeof obj.key === 'string' ? obj.key.trim() : '';
          if (
            id &&
            base &&
            model &&
            key &&
            (proto === 'openai' || proto === 'gemini' || proto === 'anthropic')
          ) {
            validApis.push({
              id,
              name: name || '未命名接口',
              proto,
              base,
              model,
              key,
            });
          }
        }

        if (validApis.length > 0) {
          importedApiCount = validApis.length;
          const mergedMap = new Map<string, SavedApiConfig>();
          for (const existing of savedApis) mergedMap.set(existing.id, existing);
          for (const incoming of validApis) mergedMap.set(incoming.id, incoming);
          const merged = Array.from(mergedMap.values());
          setSavedApis(merged);
          writeStorage(STORAGE_KEYS.apis, merged);

          if (
            typeof parsed.apiConfigs.activeApiId === 'string' &&
            (parsed.apiConfigs.activeApiId === '' || mergedMap.has(parsed.apiConfigs.activeApiId))
          ) {
            setActiveApiId(parsed.apiConfigs.activeApiId);
            writeStorage(STORAGE_KEYS.activeApiId, parsed.apiConfigs.activeApiId);
          }
        }
      }

      showToast(
        importedApiCount > 0
          ? `已导入学习数据、排版偏好及 ${importedApiCount} 个 API 接口配置。`
          : '已导入学习数据与排版偏好。',
      );
    } catch {
      showToast('导入失败：JSON 文件格式不正确。');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveOfflineHtml = () => {
    const html = buildPrintableHtmlSnapshot(doc, quiz, prefs, stats);
    downloadBlob(html, '和文精读社_离线打印版.html', 'text/html;charset=utf-8');
    showToast('已保存离线可读 / 可打印 HTML。');
  };

  const handleExportCard = async (section: WadokuSection) => {
    try {
      const blob = await renderChapterCardPng(section, doc.meta);
      const safeName = (section.cnTitle || section.id || '章节精读').slice(0, 22).replace(/[\\/:*?"<>|]/g, '');
      setCardModal({ blob, filename: `${safeName}.png` });
    } catch {
      showToast('卡片生成失败，请稍后重试。');
    }
  };

  const tocItems = (Array.isArray(doc.sections) ? doc.sections : []).filter((s) => Boolean(s?.group));

  return (
    <div className={`min-h-screen bg-[var(--paper)] text-[var(--ink)] ${prefs.showRuby ? '' : 'hide-ruby'}`}>
      {/* Top Bar Contract: 3 single-line zones */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--sheet)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <a
            href="#top"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap font-editorial text-lg font-bold tracking-tight text-[var(--ink)] no-underline"
          >
            <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
              <rect width="64" height="64" rx="14" fill="#1e3a8a" />
              <path d="M16 14h24l8 8v28a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z" fill="#fff" />
              <path d="M40 14v8h8" fill="#bfdbfe" />
              <rect x="17" y="21" width="16" height="16" rx="3" fill="#9f1239" />
              <text
                x="25"
                y="33"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
                fill="#fff"
                fontFamily="sans-serif"
              >
                読
              </text>
              <path d="M17 42h24M17 48h16" stroke="#1e3a8a" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span>和文精读社</span>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--ink-muted)] md:flex">
            <a href="#toc" className="whitespace-nowrap hover:text-[var(--ink)]">
              目录
            </a>
            <a href="#articles" className="whitespace-nowrap hover:text-[var(--ink)]">
              精读正文
            </a>
            <a href="#p8" className="whitespace-nowrap hover:text-[var(--ink)]">
              句型词汇
            </a>
            <a href="#quizSection" className="whitespace-nowrap hover:text-[var(--ink)]">
              实战题库
            </a>
          </nav>

          <button
            type="button"
            onClick={handlePrintA4}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Printer className="h-3.5 w-3.5" />
            打印 A4
          </button>
        </div>

        {/* Mobile fixed navigation bar */}
        <nav
          aria-label="主导航"
          className="grid grid-cols-4 border-t border-[var(--line)] bg-[var(--sheet)] text-center text-xs font-medium text-[var(--ink-muted)] md:hidden"
        >
          <a href="#toc" className="py-2.5 whitespace-nowrap transition-colors hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]">
            目录
          </a>
          <a href="#articles" className="py-2.5 whitespace-nowrap transition-colors hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]">
            精读正文
          </a>
          <a href="#p8" className="py-2.5 whitespace-nowrap transition-colors hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]">
            句型词汇
          </a>
          <a href="#quizSection" className="py-2.5 whitespace-nowrap transition-colors hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]">
            实战题库
          </a>
        </nav>
      </header>

      {/* Workspace utility strip & collapsible drawers */}
      <div id="top" className="no-print mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
        <div className="no-scrollbar flex flex-col gap-2 pb-2 md:flex-row md:flex-nowrap md:items-center md:justify-center md:gap-2 md:overflow-x-auto">
          {/* Primary row on mobile (3 buttons) */}
          <div className="grid grid-cols-3 gap-1.5 md:flex md:shrink-0 md:items-center md:gap-2">
            <button
              type="button"
              onClick={() => setApiModalOpen(true)}
              className={`inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs ${
                activeCustomApi
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
              }`}
              aria-label="API 接口配置"
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                API 接口
                {activeCustomApi && (
                  <span className="hidden max-w-[84px] truncate font-normal opacity-85 sm:inline">
                    {' '}· {activeCustomApi.name}
                  </span>
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((prev) => (prev === 'import' ? null : 'import'))}
              className={`inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs ${
                activeDrawer === 'import'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--ink)] hover:border-[var(--accent)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>导入生成</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((prev) => (prev === 'display' ? null : 'display'))}
              className={`inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs ${
                activeDrawer === 'display'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--ink)] hover:border-[var(--accent)]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>显示设置</span>
            </button>
          </div>

          {/* Secondary row on mobile (4 buttons) */}
          <div className="grid grid-cols-4 gap-1.5 md:flex md:shrink-0 md:items-center md:gap-2">
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-1.5 py-2 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)] sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <FileDown className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span>导出数据</span>
            </button>

            <input
              ref={cfgInputRef}
              type="file"
              hidden
              accept=".json"
              onChange={handleImportJson}
            />
            <button
              type="button"
              onClick={() => cfgInputRef.current?.click()}
              className="inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-1.5 py-2 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)] sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <FileUp className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span>导入数据</span>
            </button>

            <button
              type="button"
              onClick={() => downloadBlob(WADOKU_SKILL_MD, 'wadoku-lab-skill.md', 'text/markdown;charset=utf-8')}
              className="inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-1.5 py-2 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)] sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <FileCode2 className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span>导出 Skill</span>
            </button>

            <button
              type="button"
              onClick={handleSaveOfflineHtml}
              className="inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-1.5 py-2 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)] sm:shrink-0 sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              <Download className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span>保存 HTML</span>
            </button>
          </div>
        </div>

        {toast && (
          <div className="mb-2 rounded-lg border border-[var(--positive)]/35 bg-[var(--positive-soft)] px-3 py-2 text-xs font-medium text-[var(--positive)]">
            {toast}
          </div>
        )}

        <div className="mx-auto space-y-3" style={{ maxWidth: 'var(--page-w)' }}>
          <ImportDrawer
            open={activeDrawer === 'import'}
            health={health}
            activeCustomApi={activeCustomApi}
            onOpenApiModal={() => setApiModalOpen(true)}
            onClose={() => setActiveDrawer(null)}
            onRestoreDemo={handleRestoreDemo}
            onGenerated={handleGenerated}
          />
          <DisplayDrawer
            open={activeDrawer === 'display'}
            prefs={prefs}
            foldsOpen={foldsOpen}
            onUpdatePrefs={handleUpdatePrefs}
            onSetAllFolds={setFoldsOpen}
            onClose={() => setActiveDrawer(null)}
          />
        </div>
      </div>

      {/* Main Reading Shell */}
      <main
        className="reading-shell mx-auto flex w-full flex-col gap-6 px-4 pt-5 pb-16 sm:px-6"
        style={{ maxWidth: 'var(--page-w)' }}
      >
        {/* Editorial Title Header */}
        <header className="border-b border-[var(--line-strong)] pb-5">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-subtle)]">
            <span>和読ラボ · WadokuLab</span>
            {doc.meta && (
              <>
                <span aria-hidden="true">·</span>
                <span>{renderRubyText(doc.meta)}</span>
              </>
            )}
          </div>
          <h1
            className="jp-prose font-editorial m-0 mb-2.5 text-[1.6em] font-bold leading-snug tracking-tight text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            {renderRubyText(doc.title)}
          </h1>
          <p className="m-0 max-w-3xl text-[0.95em] leading-relaxed text-[var(--ink-muted)]">
            {renderRubyText(doc.intro)}
          </p>
        </header>

        {/* Facts Strip */}
        {Array.isArray(doc.facts) && doc.facts.length > 0 && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {doc.facts.slice(0, 4).map((fact, idx) => {
              const value = Array.isArray(fact) ? fact[0] : '';
              const label = Array.isArray(fact) ? fact[1] : '';
              return (
                <div
                  key={idx}
                  className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] px-4 py-3"
                >
                  <div className="font-editorial text-[1.22em] font-bold text-[var(--ink)] tabular-nums">
                    {renderRubyText(value)}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--ink-subtle)]">
                    {renderRubyText(label)}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Table of Contents */}
        <section
          id="toc"
          className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5 scroll-mt-20"
        >
          <h3 className="m-0 mb-3 text-[0.95em] font-semibold text-[var(--ink)]">版面目录</h3>
          <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-2 p-0 sm:grid-cols-2">
            {tocItems.map((sec) => {
              const parts = String(sec.group || '').split('｜');
              const label = parts[0];
              const desc = parts[1] || sec.cnTitle;
              return (
                <li key={sec.id} className="flex items-baseline gap-2 text-[0.88em]">
                  <span className="shrink-0 font-semibold text-[var(--accent)] tabular-nums">
                    {label}
                  </span>
                  <a
                    href={`#${sec.id}`}
                    className="text-[var(--ink-muted)] no-underline hover:text-[var(--ink)] hover:underline"
                  >
                    {desc}
                  </a>
                </li>
              );
            })}
            <li className="flex items-baseline gap-2 text-[0.88em]">
              <span className="shrink-0 font-semibold text-[var(--accent)]">复习</span>
              <a
                href="#p8"
                className="text-[var(--ink-muted)] no-underline hover:text-[var(--ink)] hover:underline"
              >
                高频句型汇总与核心词汇
              </a>
            </li>
            <li className="flex items-baseline gap-2 text-[0.88em]">
              <span className="shrink-0 font-semibold text-[var(--accent)]">练习</span>
              <a
                href="#quizSection"
                className="text-[var(--ink-muted)] no-underline hover:text-[var(--ink)] hover:underline"
              >
                JLPT 6 大题型双题库与自动批改
              </a>
            </li>
          </ul>
        </section>

        {/* Article Sections */}
        <div id="articles" className="flex flex-col gap-6 scroll-mt-20">
          {doc.sections.map((section, idx) => (
            <SectionCard
              key={section.id || idx}
              section={section}
              index={idx}
              foldsOpen={foldsOpen}
              onExportCard={handleExportCard}
            />
          ))}
        </div>

        {/* Review Summary */}
        {(doc.patterns.length > 0 || doc.topVocab.length > 0) && (
          <section id="p8" className="print-break-before flex flex-col gap-4 scroll-mt-20">
            <h2 className="section-banner rounded-lg bg-[var(--accent)] px-4 py-2 text-[1.08em] font-semibold tracking-tight text-white">
              总复习篇｜高频句型汇总与核心词汇
            </h2>

            {doc.patterns.length > 0 && (
              <div className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5">
                <h3 className="m-0 mb-3 font-editorial text-[1.02em] font-bold text-[var(--ink)]">
                  1. 高频句型汇总
                </h3>
                {/* Mobile stacked layout */}
                <div className="divide-y divide-[var(--line)] sm:hidden print:hidden">
                  {doc.patterns.map((p, idx) => (
                    <div key={idx} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="jp-prose text-[0.98em] font-semibold leading-snug text-[var(--ink)]">
                          {renderRubyText(p.pat)}
                        </span>
                        <span
                          className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                            p.level,
                          )}`}
                        >
                          {p.level}
                        </span>
                        <span className="text-[0.82em] text-[var(--ink-muted)]">
                          {renderRubyText(p.usage)}
                        </span>
                      </div>
                      <p className="jp-prose m-0 text-[0.88em] leading-relaxed text-[var(--ink-muted)]">
                        {renderRubyText(p.ex)}
                      </p>
                    </div>
                  ))}
                </div>
                {/* Desktop & Print table layout */}
                <div className="hidden overflow-x-auto sm:block print:block">
                  <table className="w-full border-collapse text-left text-[0.88em]">
                    <thead>
                      <tr className="border-b border-[var(--line-strong)] bg-[var(--paper)] text-[0.86em] text-[var(--ink-muted)]">
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">句型</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">等级</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">用法</th>
                        <th className="px-2.5 py-2 font-semibold">原文例句</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {doc.patterns.map((p, idx) => (
                        <tr key={idx}>
                          <td className="jp-prose px-2.5 py-1.5 font-medium text-[var(--ink)] whitespace-nowrap">
                            {renderRubyText(p.pat)}
                          </td>
                          <td className="px-2.5 py-1.5 whitespace-nowrap">
                            <span
                              className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                                p.level,
                              )}`}
                            >
                              {p.level}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5 text-[var(--ink-muted)] whitespace-nowrap">
                            {renderRubyText(p.usage)}
                          </td>
                          <td className="jp-prose px-2.5 py-1.5 text-[var(--ink)]">
                            {renderRubyText(p.ex)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {doc.topVocab.length > 0 && (
              <div className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5">
                <h3 className="m-0 mb-3 font-editorial text-[1.02em] font-bold text-[var(--ink)]">
                  2. 高频新闻核心词速查（一词一行）
                </h3>
                {/* Mobile stacked layout */}
                <div className="divide-y divide-[var(--line)] sm:hidden print:hidden">
                  {doc.topVocab.map((item, idx) => (
                    <div key={idx} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-baseline gap-2">
                          <span className="shrink-0 text-xs text-[var(--ink-subtle)] tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="jp-prose text-[0.98em] font-semibold leading-snug text-[var(--ink)]">
                            {renderRubyText(item.word)}
                          </span>
                        </div>
                        <span
                          className={`lvl-badge shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                            item.level,
                          )}`}
                        >
                          {item.level}
                        </span>
                      </div>
                      <p className="m-0 pl-5 text-[0.86em] leading-relaxed text-[var(--ink-muted)]">
                        {renderRubyText(item.meaning)}
                      </p>
                    </div>
                  ))}
                </div>
                {/* Desktop & Print table layout */}
                <div className="hidden overflow-x-auto sm:block print:block">
                  <table className="w-full border-collapse text-left text-[0.88em]">
                    <thead>
                      <tr className="border-b border-[var(--line-strong)] bg-[var(--paper)] text-[0.86em] text-[var(--ink-muted)]">
                        <th className="px-2.5 py-2 font-semibold w-10">#</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">词汇</th>
                        <th className="px-2.5 py-2 font-semibold whitespace-nowrap">等级</th>
                        <th className="px-2.5 py-2 font-semibold">释义与常见搭配</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {doc.topVocab.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-2.5 py-1.5 text-[var(--ink-subtle)] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="jp-prose px-2.5 py-1.5 font-medium text-[var(--ink)] whitespace-nowrap">
                            {renderRubyText(item.word)}
                          </td>
                          <td className="px-2.5 py-1.5 whitespace-nowrap">
                            <span
                              className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                                item.level,
                              )}`}
                            >
                              {item.level}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5 text-[var(--ink)]">
                            {renderRubyText(item.meaning)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Quiz Section */}
        <QuizSection
          bankKey={bankKey}
          typeFilter={typeFilter}
          activeBank={currentBank}
          bankCounts={{
            A: QUIZ_KEYS.reduce((sum, k) => sum + (quiz.A?.[k]?.length || 0), 0),
            B: QUIZ_KEYS.reduce((sum, k) => sum + (quiz.B?.[k]?.length || 0), 0),
            C: bankC
              ? QUIZ_KEYS.reduce((sum, k) => sum + (bankC[k]?.length || 0), 0)
              : QUIZ_KEYS.reduce(
                  (sum, k) => sum + Math.min((quiz.A?.[k]?.length || 0) + (quiz.B?.[k]?.length || 0), 5),
                  0,
                ),
          }}
          userAnswers={userAnswers}
          isGraded={isGraded}
          answerFoldOpen={answerFoldOpen}
          onChangeBank={handleChangeBank}
          onChangeType={setTypeFilter}
          onReshuffleC={handleReshuffleC}
          onSelectOption={(qKey, oi) => {
            if (isGraded) return;
            setUserAnswers((prev) => ({ ...prev, [qKey]: oi }));
          }}
          onGrade={() => {
            setIsGraded(true);
            setAnswerFoldOpen(true);
          }}
          onReset={() => {
            setUserAnswers({});
            setIsGraded(false);
          }}
          onToggleAnswerFold={setAnswerFoldOpen}
        />

        {/* Editorial Footer */}
        <footer className="space-y-1.5 border-t border-[var(--line-strong)] pt-4 text-xs text-[var(--ink-subtle)]">
          <p className="m-0">
            材料出处：和文精读社（和読ラボ）｜《朝日小学生新聞》2025年12月14日号（第19013号）或您导入的自定义日文材料，仅供个人日语学习使用。
          </p>
          <p className="m-0 font-medium text-[var(--ink-muted)] tabular-nums">
            {stats
              ? `本次生成：${stats.model} · 耗时 ${stats.elapsed}s · Token 输入 ${stats.usage.input || '-'} / 输出 ${stats.usage.output || '-'} · 正文字数约 ${totalWordEstimate} 字 · 题库 ${totalQuestionCount} 题`
              : `当前内容：内置示范精校 Demo · 正文字数约 ${totalWordEstimate} 字 · 题库规模 ${totalQuestionCount} 题（6 类 × A/B 双库）`}
          </p>
        </footer>
      </main>

      <ExportCardModal
        blob={cardModal.blob}
        filename={cardModal.filename}
        onClose={() => setCardModal({ blob: null, filename: '' })}
      />
      <ExportDataModal
        open={exportModalOpen}
        savedApiCount={savedApis.length}
        onClose={() => setExportModalOpen(false)}
        onConfirm={handleExportJson}
      />
      <ApiConfigModal
        open={apiModalOpen}
        health={health}
        savedApis={savedApis}
        activeApiId={activeApiId}
        onClose={() => setApiModalOpen(false)}
        onSelectActive={handleSelectActiveApi}
        onSaveApi={handleSaveApi}
        onDeleteApi={handleDeleteApi}
      />
    </div>
  );
}
