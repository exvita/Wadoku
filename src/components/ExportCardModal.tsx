import { useEffect, useState } from 'react';
import { Copy, Download, Share2, X } from 'lucide-react';
import { downloadBlob } from '../utils/wadokuUtils';

interface ExportCardModalProps {
  blob: Blob | null;
  filename: string;
  onClose: () => void;
}

export function ExportCardModal({ blob, filename, onClose }: ExportCardModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    if (!blob) {
      setPreviewUrl('');
      setFeedback('');
      setCanNativeShare(false);
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    setFeedback('');

    try {
      const file = new File([blob], filename, { type: 'image/png' });
      setCanNativeShare(Boolean(navigator.canShare && navigator.canShare({ files: [file] })));
    } catch {
      setCanNativeShare(false);
    }

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob, filename]);

  if (!blob || !previewUrl) return null;

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        setFeedback('当前浏览器不支持直接复制图片，请点击「下载 PNG」。');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setFeedback('图片已复制到剪贴板。');
    } catch {
      setFeedback('复制失败，请点击「下载 PNG」保存。');
    }
  };

  const handleShare = async () => {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      await navigator.share({
        files: [file],
        title: filename,
        text: '来自「和文精读社 · 和読ラボ」的日语精读卡片',
      });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
          <h3 className="truncate text-[0.98em] font-semibold text-[var(--ink)]">{filename}</h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <img
          src={previewUrl}
          alt={filename}
          referrerPolicy="no-referrer"
          className="w-full rounded-lg border border-[var(--line)]"
        />

        {feedback && <p className="m-0 text-xs text-[var(--positive)]">{feedback}</p>}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {canNativeShare && (
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)]"
            >
              <Share2 className="h-3.5 w-3.5" />
              系统分享
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)]"
          >
            <Copy className="h-3.5 w-3.5" />
            复制图片
          </button>
          <button
            type="button"
            onClick={() => downloadBlob(blob, filename, 'image/png')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            下载 PNG
          </button>
        </div>
      </div>
    </div>
  );
}
