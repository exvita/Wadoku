import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '页面渲染时遇到异常数据。',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('WadokuLab render error:', error, info);
  }

  handleRestoreDemo = () => {
    try {
      localStorage.removeItem('wadoku_doc_v2');
      localStorage.removeItem('wadoku_quiz_v2');
      localStorage.removeItem('wadoku_stats_v2');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--paper)] px-4 py-10 text-[var(--ink)]">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--line-strong)] bg-[var(--sheet)] p-6 shadow-sm">
          <h1 className="m-0 font-editorial text-lg font-bold text-[var(--ink)]">
            页面渲染异常，已自动保护
          </h1>
          <p className="m-0 text-sm leading-relaxed text-[var(--ink-muted)]">
            通常是本次 AI 返回的 JSON 字段格式不完整所致。你可以点击下方「恢复示范 Demo」回到正常页面（不会清除已保存的 API 接口密钥）。
          </p>
          <p className="m-0 rounded-lg border border-[var(--vermilion-line)] bg-[var(--vermilion-soft)] px-3 py-2 text-xs text-[var(--vermilion)]">
            {this.state.message}
          </p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)]"
            >
              刷新重试
            </button>
            <button
              type="button"
              onClick={this.handleRestoreDemo}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              恢复示范 Demo
            </button>
          </div>
        </div>
      </div>
    );
  }
}
