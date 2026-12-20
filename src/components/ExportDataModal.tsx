import { useEffect, useState } from 'react';
import { AlertTriangle, FileDown, X } from 'lucide-react';

interface ExportDataModalProps {
  open: boolean;
  savedApiCount: number;
  onClose: () => void;
  onConfirm: (includeApis: boolean) => void;
}

export function ExportDataModal({
  open,
  savedApiCount,
  onClose,
  onConfirm,
}: ExportDataModalProps) {
  const [includeApis, setIncludeApis] = useState(false);

  useEffect(() => {
    if (open) {
      setIncludeApis(false);
    }
  }, [open]);

  if (!open) return null;

  const hasApis = savedApiCount > 0;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--sheet)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3.5">
          <h3 className="m-0 text-base font-bold text-[var(--ink)]">导出备份数据</h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="m-0 text-xs leading-relaxed text-[var(--ink-muted)]">
            默认仅导出当前精读文章、双题库、统计信息与排版偏好设置（<code className="rounded bg-[var(--sheet-dim)] px-1 py-0.5 text-[var(--ink)]">wadoku-lab-data.json</code>），不包含 API 密钥。
          </p>

          <label
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
              hasApis
                ? includeApis
                  ? 'cursor-pointer border-[var(--vermilion-line)] bg-[var(--vermilion-soft)]'
                  : 'cursor-pointer border-[var(--line-strong)] bg-[var(--paper)] hover:border-[var(--accent)]'
                : 'cursor-not-allowed border-[var(--line)] bg-[var(--paper)] opacity-60'
            }`}
          >
            <input
              type="checkbox"
              checked={includeApis}
              disabled={!hasApis}
              onChange={(e) => setIncludeApis(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
            <span className="space-y-1 text-xs">
              <span className="block font-semibold text-[var(--ink)]">
                同时备份 API 配置（含 API Key）
              </span>
              <span className="block text-[var(--ink-muted)]">
                {hasApis
                  ? `当前已保存 ${savedApiCount} 个自定义 API 接口配置。`
                  : '当前暂无已保存的自定义 API 接口配置。'}
              </span>
            </span>
          </label>

          {includeApis && hasApis && (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--vermilion-line)] bg-[var(--vermilion-soft)] px-3 py-2.5 text-xs leading-relaxed text-[var(--vermilion)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                此备份文件将包含明文 API Key，请仅保存于个人私密设备，切勿分享给他人或上传至公开网站。
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] bg-[var(--paper)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-3.5 py-2 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(includeApis && hasApis)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <FileDown className="h-3.5 w-3.5" />
            导出 JSON
          </button>
        </div>
      </div>
    </div>
  );
}
