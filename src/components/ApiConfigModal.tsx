import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Plus,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import { API_PRESETS } from '../data/apiPresets';
import type { ApiProtocol, SavedApiConfig, ServerHealth } from '../types/wadoku';

interface ApiConfigModalProps {
  open: boolean;
  health: ServerHealth | null;
  savedApis: SavedApiConfig[];
  activeApiId: string; // '' means default server engine
  onClose: () => void;
  onSelectActive: (id: string) => void;
  onSaveApi: (cfg: SavedApiConfig, setAsActive: boolean) => void;
  onDeleteApi: (id: string) => void;
}

const DEFAULT_PRESET = API_PRESETS[0];

export function ApiConfigModal({
  open,
  health,
  savedApis,
  activeApiId,
  onClose,
  onSelectActive,
  onSaveApi,
  onDeleteApi,
}: ApiConfigModalProps) {
  const [mode, setMode] = useState<'list' | 'form'>('form');
  const [editingId, setEditingId] = useState<string>('');
  const [selectedPreset, setSelectedPreset] = useState<string>(DEFAULT_PRESET.id);

  const [name, setName] = useState(DEFAULT_PRESET.name);
  const [proto, setProto] = useState<ApiProtocol>(DEFAULT_PRESET.proto);
  const [base, setBase] = useState(DEFAULT_PRESET.base);
  const [model, setModel] = useState(DEFAULT_PRESET.model);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [tip, setTip] = useState(DEFAULT_PRESET.tip);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setFormError('');
    setMode(savedApis.length > 0 ? 'list' : 'form');
  }, [open, savedApis.length]);

  if (!open) return null;

  const applyPreset = (presetId: string) => {
    const preset = API_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPreset(preset.id);
    setName(preset.name);
    setProto(preset.proto);
    setBase(preset.base);
    setModel(preset.model);
    setTip(preset.tip);
    setFormError('');
    setTestResult(null);
  };

  const openAddForm = () => {
    setEditingId('');
    applyPreset(DEFAULT_PRESET.id);
    setApiKey('');
    setShowKey(false);
    setMode('form');
  };

  const openEditForm = (item: SavedApiConfig) => {
    setEditingId(item.id);
    const matched = API_PRESETS.find((p) => p.base === item.base && p.proto === item.proto);
    setSelectedPreset(matched ? matched.id : 'custom');
    setName(item.name);
    setProto(item.proto);
    setBase(item.base);
    setModel(item.model);
    setApiKey(item.key);
    setTip(matched ? matched.tip : '自定义接口配置，支持通过后端代理转发请求。');
    setFormError('');
    setTestResult(null);
    setMode('form');
  };

  const currentFormConfig = (): SavedApiConfig => ({
    id: editingId || `api_${Date.now()}`,
    name: name.trim() || '未命名接口',
    proto,
    base: base.trim().replace(/\/+$/, ''),
    model: model.trim(),
    key: apiKey.trim(),
  });

  const handleTest = async () => {
    const cfg = currentFormConfig();
    if (!cfg.base || !cfg.model) {
      setFormError('请先填写接口 Base URL 和模型名称。');
      return;
    }
    if (!cfg.key) {
      setFormError('请先输入 API Key。');
      return;
    }
    setFormError('');
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('./api/test-api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customApi: cfg }),
      });
      const data = (await res.json()) as { ok?: boolean; elapsed?: number; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `返回异常状态（HTTP ${res.status}）`);
      }
      setTestResult({
        ok: true,
        msg: `连接成功（${data.elapsed ?? '-'}s）`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : '测试失败，请检查地址、模型名与密钥。',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    const cfg = currentFormConfig();
    if (!cfg.base) {
      setFormError('请先填写接口 Base URL。');
      return;
    }
    if (!cfg.model) {
      setFormError('请先填写模型名称 (Model ID)。');
      return;
    }
    if (!cfg.key) {
      setFormError('请先填写 API Key。');
      return;
    }
    onSaveApi(cfg, true);
    setMode('list');
    setFormError('');
  };

  const presetRow = (label: string, group: 'domestic' | 'global' | 'official') => (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 text-xs text-[var(--ink-subtle)]">{label}：</span>
      {API_PRESETS.filter((p) => p.group === group).map((preset) => {
        const active = selectedPreset === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyPreset(preset.id)}
            className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              active
                ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                : 'border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
            }`}
          >
            {preset.name}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--sheet)] shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {mode === 'form' && (
              <button
                type="button"
                onClick={() => setMode('list')}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-r border-[var(--line)] pr-2.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                返回列表
              </button>
            )}
            <h3 className="m-0 truncate text-base font-bold text-[var(--ink)]">
              {mode === 'list' ? 'AI 接口管理' : editingId ? '编辑 API 接口' : '添加新的 API 接口'}
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {mode === 'form' && (
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]"
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showKey ? '隐藏密钥' : '显示密钥'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--sheet-dim)] hover:text-[var(--ink)]"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {mode === 'list' ? (
            <div className="flex flex-col gap-3">
              {/* Default Server Engine Card */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  activeApiId === ''
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--line)] bg-[var(--paper)]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <Server className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span>服务端默认引擎</span>
                    {activeApiId === '' && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--accent)]">
                        <Check className="h-3.5 w-3.5" />
                        当前启用
                      </span>
                    )}
                  </div>
                  <p className="m-0 text-xs text-[var(--ink-muted)]">
                    {health?.configured
                      ? `${health.provider === 'gemini' ? 'Gemini 服务端代理（支持文本与 PDF）' : `OpenAI 兼容（${health.model}）`} · 使用服务器环境变量，无需手动填 Key`
                      : '尚未检测到服务端默认密钥（可在下方添加自定义 API 接口，或在服务端配置环境变量）'}
                  </p>
                </div>
                {activeApiId !== '' && (
                  <button
                    type="button"
                    onClick={() => onSelectActive('')}
                    className="shrink-0 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    切换使用
                  </button>
                )}
              </div>

              {/* Saved User APIs */}
              {savedApis.map((item) => {
                const isActive = activeApiId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--line)] bg-[var(--paper)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                        <span>{item.name}</span>
                        <span className="text-xs font-normal text-[var(--ink-subtle)]">
                          {item.model}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--accent)]">
                            <Check className="h-3.5 w-3.5" />
                            当前启用
                          </span>
                        )}
                      </div>
                      <p className="m-0 truncate text-xs text-[var(--ink-subtle)]">
                        {item.proto.toUpperCase()} · {item.base}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectActive(item.id)}
                          className="whitespace-nowrap rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          启用
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)]"
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteApi(item.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--ink-muted)] hover:border-[var(--vermilion)] hover:text-[var(--vermilion)]"
                        aria-label="删除接口"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={openAddForm}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-3 text-sm font-medium text-[var(--accent)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                <Plus className="h-4 w-4" />
                添加新的 API 接口
              </button>

              <p className="m-0 pt-1 text-xs leading-relaxed text-[var(--ink-subtle)]">
                说明：自定义接口密钥仅保存在当前浏览器本地，测试与分析请求均通过站点后端代理转发，解决直接调用时的跨域（CORS）报错。
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Preset Box */}
              <div className="space-y-2.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5">
                <p className="m-0 text-xs text-[var(--ink-subtle)]">
                  快捷模板（点击自动填入地址与推荐模型，下方参数均可修改）：
                </p>
                {presetRow('国内', 'domestic')}
                {presetRow('国外/聚合', 'global')}
                {presetRow('官方', 'official')}
                <div className="rounded-lg border border-[var(--line)] bg-[var(--sheet)] px-3 py-2 text-xs text-[var(--ink-muted)]">
                  {tip}
                </div>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="wadoku-api-name" className="block text-xs font-semibold text-[var(--ink)]">
                    显示名称
                  </label>
                  <input
                    id="wadoku-api-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：智谱清言"
                    className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wadoku-api-proto" className="block text-xs font-semibold text-[var(--ink)]">
                    协议类型
                  </label>
                  <select
                    id="wadoku-api-proto"
                    value={proto}
                    onChange={(e) => setProto(e.target.value as ApiProtocol)}
                    className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="openai">OpenAI 兼容 (/chat/completions)</option>
                    <option value="gemini">Google Gemini (Interactions API)</option>
                    <option value="anthropic">Anthropic Messages (/v1/messages)</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="wadoku-api-base" className="block text-xs font-semibold text-[var(--ink)]">
                    接口 Base URL
                  </label>
                  <input
                    id="wadoku-api-base"
                    value={base}
                    onChange={(e) => setBase(e.target.value)}
                    placeholder="https://open.bigmodel.cn/api/paas/v4"
                    className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wadoku-api-model" className="block text-xs font-semibold text-[var(--ink)]">
                    模型名称（Model ID）
                  </label>
                  <input
                    id="wadoku-api-model"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="glm-4-flash"
                    className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wadoku-api-key" className="block text-xs font-semibold text-[var(--ink)]">
                    API Key
                  </label>
                  <input
                    id="wadoku-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      API_PRESETS.find((p) => p.id === selectedPreset)?.placeholder || 'sk-... / AIza...'
                    }
                    className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="m-0 rounded-lg border border-[var(--vermilion-line)] bg-[var(--vermilion-soft)] px-3 py-2 text-xs text-[var(--vermilion)]">
                  {formError}
                </p>
              )}

              {testResult && (
                <p
                  className={`m-0 rounded-lg border px-3 py-2 text-xs ${
                    testResult.ok
                      ? 'border-[var(--positive)]/35 bg-[var(--positive-soft)] text-[var(--positive)]'
                      : 'border-[var(--vermilion-line)] bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                  }`}
                >
                  {testResult.msg}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer for form mode */}
        {mode === 'form' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--line)] bg-[var(--paper)] px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-60"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              测试连通性
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--sheet)] px-3.5 py-2 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="whitespace-nowrap rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                {editingId ? '保存修改' : '添加到接口列表'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
