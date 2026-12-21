import { BookOpen, FolderOpen, FolderClosed, Languages, Monitor, Moon, Sun, X } from 'lucide-react';
import type { DisplayPrefs, PageWidthOption, ThemeMode } from '../types/wadoku';

interface DisplayDrawerProps {
  open: boolean;
  prefs: DisplayPrefs;
  foldsOpen: boolean;
  onUpdatePrefs: (patch: Partial<DisplayPrefs>) => void;
  onSetAllFolds: (open: boolean) => void;
  onClose: () => void;
}

export function DisplayDrawer({
  open,
  prefs,
  foldsOpen,
  onUpdatePrefs,
  onSetAllFolds,
  onClose,
}: DisplayDrawerProps) {
  if (!open) return null;

  const widthOptions: Array<{ value: PageWidthOption; label: string }> = [
    { value: '780px', label: 'A4 (780)' },
    { value: '980px', label: '宽屏 (980)' },
    { value: '1240px', label: '大屏 (1240)' },
  ];

  const themeOptions: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
    { value: 'light', label: '白天', icon: Sun },
    { value: 'dark', label: '黑夜', icon: Moon },
    { value: 'auto', label: '自动', icon: Monitor },
  ];

  return (
    <section className="no-print rounded-xl border border-[var(--line-strong)] bg-[var(--sheet)] p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between border-b border-[var(--line)] pb-2.5">
        <h3 className="m-0 text-[0.98em] font-semibold text-[var(--ink)]">显示与排版设置</h3>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]"
          aria-label="收起"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--sheet-dim)] p-1">
          <span className="px-2 text-xs text-[var(--ink-subtle)]">字号</span>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ fontSize: Math.max(13, prefs.fontSize - 1) })}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--sheet)]"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ fontSize: 15.5 })}
            className="px-1.5 text-xs text-[var(--ink-muted)] tabular-nums"
            title="点击重置为默认字号"
          >
            {prefs.fontSize}px
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ fontSize: Math.min(22, prefs.fontSize + 1) })}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--sheet)]"
          >
            A+
          </button>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[var(--sheet-dim)] p-1">
          <span className="px-2 text-xs text-[var(--ink-subtle)]">宽度</span>
          {widthOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdatePrefs({ pageWidth: opt.value })}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                prefs.pageWidth === opt.value
                  ? 'bg-[var(--sheet)] text-[var(--accent)] font-semibold shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--sheet-dim)] p-1">
          <span className="px-2 text-xs text-[var(--ink-subtle)]">主题</span>
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdatePrefs({ theme: opt.value })}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  prefs.theme === opt.value
                    ? 'bg-[var(--sheet)] text-[var(--accent)] font-semibold shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onUpdatePrefs({ showRuby: !prefs.showRuby })}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            prefs.showRuby
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {prefs.showRuby ? '显示假名注音' : '隐藏假名注音'}
        </button>

        <button
          type="button"
          onClick={() => onUpdatePrefs({ showCn: !prefs.showCn })}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            prefs.showCn
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)]'
          }`}
        >
          <Languages className="h-3.5 w-3.5" />
          {prefs.showCn ? '显示中文译文' : '隐藏中文译文'}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetAllFolds(true)}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              foldsOpen
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            展开讲解
          </button>
          <button
            type="button"
            onClick={() => onSetAllFolds(false)}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              !foldsOpen
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <FolderClosed className="h-3.5 w-3.5" />
            收起讲解
          </button>
        </div>
      </div>
    </section>
  );
}
