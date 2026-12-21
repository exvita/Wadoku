import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { FileText, Globe, Loader2, RotateCcw, Server, Upload, X } from 'lucide-react';
import type { AiStats, QuizData, SavedApiConfig, ServerHealth, WadokuDocument } from '../types/wadoku';
import { normalizeDocument } from '../utils/normalizeWadoku';

interface ImportDrawerProps {
  open: boolean;
  health: ServerHealth | null;
  activeCustomApi: SavedApiConfig | null;
  onOpenApiModal: () => void;
  onClose: () => void;
  onRestoreDemo: () => void;
  onGenerated: (payload: { document: WadokuDocument; quiz: QuizData; stats: AiStats }) => void;
}

export function ImportDrawer({
  open,
  health,
  activeCustomApi,
  onOpenApiModal,
  onClose,
  onRestoreDemo,
  onGenerated,
}: ImportDrawerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [targetLevel, setTargetLevel] = useState('auto');
  const [pdfFile, setPdfFile] = useState<{ name: string; base64: string; sizeKb: number } | null>(null);
  const [fetching, setFetching] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('就绪：将按「和読ラボ Skill」规范生成全文对照与 60 题双题库。');
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    setErrorMsg('');

    try {
      for (const file of Array.from(files)) {
        if (file.name.toLowerCase().endsWith('.pdf')) {
          if (file.size > 10 * 1024 * 1024) {
            setErrorMsg('PDF 文件超过 10MB，请压缩后上传或复制文字粘贴。');
            continue;
          }
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('读取 PDF 失败'));
            reader.readAsDataURL(file);
          });
          setPdfFile({
            name: file.name,
            base64: dataUrl,
            sizeKb: Math.max(1, Math.round(file.size / 1024)),
          });
          setStatusMsg(`已加载 PDF：${file.name}（${Math.round(file.size / 1024)} KB），将由服务端直接解析。`);
        } else {
          const text = await file.text();
          setRawText((prev) => (prev ? `${prev}\n\n${text.trim()}` : text.trim()));
          setStatusMsg(`已导入文本：${file.name}（${text.length} 字符）`);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '文件读取失败');
    } finally {
      e.target.value = '';
    }
  };

  const handleFetchUrl = async () => {
    const target = urlInput.trim();
    if (!target) {
      setErrorMsg('请先输入网页链接。');
      return;
    }
    setErrorMsg('');
    setFetching(true);
    setStatusMsg('正在通过服务端安全抓取网页正文...');
    try {
      const res = await fetch('./api/fetch-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const data = (await res.json()) as { title?: string; text?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || '抓取失败');
      }
      setRawText((data.title ? `${data.title}\n\n` : '') + (data.text || ''));
      setStatusMsg(`抓取成功（${(data.text || '').length} 字符），可直接点击生成。`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '抓取失败，请复制正文粘贴到下方文本框。');
      setStatusMsg('等待输入内容');
    } finally {
      setFetching(false);
    }
  };

  const handleGenerate = async () => {
    if (!rawText.trim() && !pdfFile) {
      setErrorMsg('请先上传 TXT/MD/PDF、抓取网页或粘贴日语正文。');
      return;
    }
    setErrorMsg('');
    setGenerating(true);
    setStatusMsg(
      activeCustomApi
        ? `正在通过后端代理调用 ${activeCustomApi.name} (${activeCustomApi.model}) 生成精读与 60 题双题库...`
        : '正在通过服务端默认引擎生成精读与 60 题双题库（约 15–45 秒）...',
    );

    try {
      const res = await fetch('./api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: rawText.trim(),
          targetLevel,
          customPrompt: customPrompt.trim(),
          documentBase64: pdfFile?.base64 || '',
          documentName: pdfFile?.name || '',
          customApi: activeCustomApi || undefined,
        }),
      });
      const data = (await res.json()) as {
        document?: WadokuDocument;
        quiz?: QuizData;
        stats?: AiStats;
        error?: string;
      };
      if (!res.ok || !data.document || !data.quiz || !data.stats) {
        throw new Error(data.error || '生成失败，请重试。');
      }
      const checkedDoc = normalizeDocument(data.document);
      const hasBody = checkedDoc.sections.some(
        (s) => s.paragraphs.length > 0 || s.vocab.length > 0 || s.grammar.length > 0,
      );
      if (!hasBody && checkedDoc.patterns.length === 0 && checkedDoc.topVocab.length === 0) {
        throw new Error('模型本次返回的正文内容为空（可能模型未按结构输出），请重试或切换其他模型后再生成。');
      }
      onGenerated({
        document: checkedDoc,
        quiz: data.quiz,
        stats: data.stats,
      });
      setStatusMsg(`生成成功，耗时 ${data.stats.elapsed}s。`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '分析失败，请稍后重试。');
      setStatusMsg('生成未完成，请检查错误提示。');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="no-print rounded-xl border border-[var(--line-strong)] bg-[var(--sheet)] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <h3 className="m-0 text-[1em] font-semibold text-[var(--ink)]">
            导入内容 · 生成中日对照精读与 JLPT 双题库
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-subtle)]">
            <Server className="h-3.5 w-3.5 shrink-0" />
            <span>
              {activeCustomApi
                ? `当前接口：${activeCustomApi.name} · ${activeCustomApi.model}`
                : health?.configured
                  ? `当前接口：服务端默认引擎（${health.provider === 'gemini' ? 'Gemini' : health.model}）`
                  : '当前接口：尚未配置（请点右侧按钮添加 API Key）'}
            </span>
            <button
              type="button"
              onClick={onOpenApiModal}
              className="whitespace-nowrap font-medium text-[var(--accent)] underline underline-offset-2 hover:opacity-80"
            >
              切换 / 配置 API 接口
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRestoreDemo}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复示范
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]"
            aria-label="收起"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--ink)]">
            方式 A：上传 PDF / TXT / MD / CSV 文件（已移除插图功能）
          </label>
          <input
            ref={fileRef}
            type="file"
            hidden
            multiple
            accept=".txt,.md,.csv,.pdf"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <Upload className="h-4 w-4" />
            <span>点击选择文档（支持文本文件与 10MB 内 PDF）</span>
          </button>
          {pdfFile && (
            <div className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]">
              <span className="inline-flex items-center gap-1.5 truncate">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                {pdfFile.name}（{pdfFile.sizeKb} KB）
              </span>
              <button
                type="button"
                onClick={() => setPdfFile(null)}
                className="ml-2 shrink-0 underline"
              >
                移除
              </button>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="wadoku-url" className="block text-xs font-semibold text-[var(--ink)]">
            方式 B：抓取网页正文（通过后端代理解决跨域）
          </label>
          <div className="flex gap-2">
            <input
              id="wadoku-url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www3.nhk.or.jp/news/easy/..."
              className="min-w-0 flex-1 rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleFetchUrl}
              disabled={fetching}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-60"
            >
              {fetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
              抓取
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="wadoku-raw" className="block text-xs font-semibold text-[var(--ink)]">
            方式 C：直接粘贴日语文章 / 待精读文本
          </label>
          <textarea
            id="wadoku-raw"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={5}
            placeholder="在此粘贴任意日语新闻、课文、小说或网页正文..."
            className="w-full resize-y rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2.5 text-sm leading-relaxed text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="wadoku-level" className="block text-xs font-semibold text-[var(--ink)]">
              目标 JLPT 范围
            </label>
            <select
              id="wadoku-level"
              value={targetLevel}
              onChange={(e) => setTargetLevel(e.target.value)}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="auto">智能推荐（按原文自动匹配）</option>
              <option value="N5–N3">N5–N3 基础入门</option>
              <option value="N4–N2">N4–N2 实用进阶</option>
              <option value="N3–N1">N3–N1 综合精读</option>
              <option value="N2–N1">N2–N1 高阶新闻</option>
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="wadoku-prompt" className="block text-xs font-semibold text-[var(--ink)]">
              自定义分析要求（可选）
            </label>
            <input
              id="wadoku-prompt"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="例如：侧重商务敬语拆解与高频易混助词对比"
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className="mt-3 mb-0 rounded-lg border border-[var(--vermilion-line)] bg-[var(--vermilion-soft)] px-3 py-2 text-xs text-[var(--vermilion)]">
          {errorMsg}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <span className="text-xs text-[var(--ink-subtle)]">{statusMsg}</span>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {generating && <Loader2 className="h-4 w-4 animate-spin" />}
          {generating ? '正在生成精读页面...' : 'AI 分析并生成精读'}
        </button>
      </div>
    </section>
  );
}
