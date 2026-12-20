import type { ApiProtocol } from '../types/wadoku';

export interface ApiPreset {
  id: string;
  group: 'domestic' | 'global' | 'official';
  name: string;
  proto: ApiProtocol;
  base: string;
  model: string;
  placeholder: string;
  tip: string;
}

export const API_PRESETS: ApiPreset[] = [
  // 国内
  {
    id: 'zhipu',
    group: 'domestic',
    name: '智谱清言',
    proto: 'openai',
    base: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    placeholder: 'xxxxxxxx.xxxxxxxx',
    tip: '纯文本推荐免费 glm-4-flash / glm-4-plus；支持通过后端代理转发，避免浏览器跨域报错。',
  },
  {
    id: 'qiniu',
    group: 'domestic',
    name: '七牛云 AI',
    proto: 'openai',
    base: 'https://api.qnaigc.com/v1',
    model: 'deepseek-v3',
    placeholder: 'sk-...',
    tip: '七牛云 AI 大模型推理平台（OpenAI 兼容接口）。',
  },
  {
    id: 'doubao',
    group: 'domestic',
    name: '豆包',
    proto: 'openai',
    base: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-1-5-pro-32k-250115',
    placeholder: 'xxxxxxxx-xxxx-...',
    tip: '请填写火山方舟控制台的推理接入点 ID（ep-...）或模型名称。',
  },
  {
    id: 'deepseek',
    group: 'domestic',
    name: 'DeepSeek',
    proto: 'openai',
    base: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    placeholder: 'sk-...',
    tip: '纯文本精读性价比极高，推荐 deepseek-chat。',
  },
  {
    id: 'qwen',
    group: 'domestic',
    name: '通义千问',
    proto: 'openai',
    base: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    placeholder: 'sk-...',
    tip: '阿里云百炼 OpenAI 兼容模式，推荐 qwen-plus 或 qwen-max。',
  },
  {
    id: 'kimi',
    group: 'domestic',
    name: 'Kimi',
    proto: 'openai',
    base: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-32k',
    placeholder: 'sk-...',
    tip: '长文章精读推荐 moonshot-v1-32k 或 moonshot-v1-8k。',
  },

  // 国外 / 聚合
  {
    id: 'cerebras',
    group: 'global',
    name: 'Cerebras',
    proto: 'openai',
    base: 'https://api.cerebras.ai/v1',
    model: 'llama-3.3-70b',
    placeholder: 'csk-...',
    tip: '超高速推理接口（OpenAI 兼容，适合纯文本）。',
  },
  {
    id: 'kado',
    group: 'global',
    name: 'Kado',
    proto: 'openai',
    base: 'https://api.kado.so/v1',
    model: 'kado',
    placeholder: 'sk-...',
    tip: 'Kado 聚合接口（OpenAI 兼容）；后端代理会自动附带稳定的匿名 safety_identifier。',
  },
  {
    id: 'openai',
    group: 'global',
    name: 'OpenAI',
    proto: 'openai',
    base: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    placeholder: 'sk-...',
    tip: '推荐 gpt-4o-mini 或 gpt-4o，JSON 结构输出稳定。',
  },
  {
    id: 'anthropic',
    group: 'global',
    name: 'Anthropic',
    proto: 'anthropic',
    base: 'https://api.anthropic.com',
    model: 'claude-3-7-sonnet-latest',
    placeholder: 'sk-ant-...',
    tip: 'Anthropic Messages 协议，高精度日语精读分析。',
  },
  {
    id: 'openrouter',
    group: 'global',
    name: 'OpenRouter',
    proto: 'openai',
    base: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.5-flash',
    placeholder: 'sk-or-...',
    tip: '多模型聚合平台，可通过 Model ID 自由切换各家模型。',
  },
  {
    id: 'custom',
    group: 'global',
    name: '自定义 OpenAI 兼容接口',
    proto: 'openai',
    base: 'https://your-endpoint.com/v1',
    model: 'your-model-id',
    placeholder: 'sk-...',
    tip: '兼容 OneAPI、NewAPI、Cloudflare Worker 代理或自建 OpenAI 兼容端点。',
  },

  // 官方
  {
    id: 'gemini',
    group: 'official',
    name: 'Google Gemini',
    proto: 'gemini',
    base: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-helium',
    placeholder: 'AIza...',
    tip: '官方接口，支持文本与 PDF 多模态解析；留空默认使用服务端已配置的 Gemini 引擎。',
  },
];
