import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import dns from 'node:dns/promises';
import net from 'node:net';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const WADOKU_SKILL_INSTRUCTION = `你是「和文精读社｜和読ラボ（WadokuLab）」的资深日语精读编辑。请严格按以下规范与 JSON 字段名，将输入的日语材料（文本或 PDF）整理为中日对照精读与 JLPT 双题库 JSON：

语言与注音规则（必须严格遵守）：
- 标题（title）、来源（meta）、导语（intro）、概览卡片（facts）、中文译文（cn）、中文释义（meaning）、例句译文（exCn）、易混对比（compare）、易错补充（pitfalls）、句型用法（usage）、题目解析（e）**必须全部使用简体中文**，不要写成日文！
- title、meta、intro、facts 不要使用 <ruby> 标签，保持纯中文简洁清晰。
- **逐词注音强制要求**：在 jpTitle、paragraphs[].jp、vocab[].word、grammar[].exJp、patterns[].ex、topVocab[].word 这些日文字段中，**所有日语汉字都必须逐词用 <ruby>漢字<rt>平假名</rt></ruby> 标注准确读音**（严禁漏标！严禁把整句话包进同一个 <ruby> 标签！）。
  正确示例：<ruby>地球<rt>ちきゅう</rt></ruby><ruby>温暖化<rt>おんだんか</rt></ruby>でも<ruby>冬<rt>ふゆ</rt></ruby>に<ruby>豪雪<rt>ごうせつ</rt></ruby>、なぜ？
  错误示例：<ruby>地球温暖化でも冬に豪雪、なぜ？<rt>ちきゅう...</rt></ruby> 或 完全不加 <ruby> 标签。

JLPT 题库铁律（非常重要）：
- **严禁出中文阅读理解题、文章主题/大意题、中文题干或中文选项！**
- quizA 与 quizB 的 **A、B、C、D、E、F 六个数组必须全部非空**（严禁留空 []！），每题型 3–5 题（长文章请每题型 3 题，避免被截断），且 A/B 两套题不得重复。
- 题干 q 与 4 个选项 o **必须 100% 是日语 JLPT 等级考试题形式**（只有解析 e 用简体中文）：
  - A（漢字読み・表記）：句子中用 <u>...</u> 标出目标词，选项为 4 个平假名读音或 4 个汉字写法。
  - B（文脈規定 / 词汇填空）：日语句子中留空（　），选出最合适的日语词汇。
  - C（言い換え類義 / 近义替换）：句子中用 <u>...</u> 标出目标词，选出意思最相近的日语表达。
  - D（用法 / 单词正确用法）：题干为「〇〇」の正しい使い方はどれですか。，4 个选项为 4 个完整日语句子。
  - E（文法形式の判断 / 语法填空）：日语句子中留空（　），选出最正确的日语助词或语法。
  - F（文の組み立て / 4选排序★）：日语句子中包含 ＿＿ ＿＿ ★ ＿＿，要求 4 个日语选项排成通顺句子，a 为 ★ 位置的选项下标（0–3）。
- 正确选项下标 a（0/1/2/3）请自然随机分布，不要全选 0。

内容规范：
1. **先去噪、再完整整理（最重要）**：
   - 自动剔除网页抓取或粘贴中混入的非正文噪声：网站名/栏目名/日期/作者署名、图片图注与摄影署名（如「＝〇〇市　朝日新聞社」）、订阅广告与价格表、分享/关注按钮、作者简介卡、「あわせて読みたい / 関連記事 / リコメンドタグ」等相关推荐、页脚版权。
   - **如果输入是一篇完整文章**（即使文中含有多个小标题），必须**保留整篇文章全部正文自然段，按原文顺序完整整理，禁止跳段、删减、截断或拆得支离破碎**！可按文章原有小标题分为连贯的几个章节（01、02、03…）或合并为 1 个完整章节。
   - 仅当输入明显包含多篇独立新闻/文章时，才按篇目分章。
   - 每个 paragraphs[i].jp 必须是完整的原文自然段（不要把一句拆成零碎单行），并且段内所有汉字都要逐词加 <ruby> 假名！
2. 忠实核验原文的数字、人名、地名与事实；原文即使很短，sections 数组也必须至少包含 1 个完整章节（不得留空）。
3. 生词表（vocab）严格「一词一行」，禁止用斜杠合并多个词；每个词标明唯一词性（名词 / 动1他 / 动2自 / 形1 / 副词 / 惯用）与 JLPT 等级（N5 / N4 / N3 / N2 / N1 / 惯用）。
4. 重点词汇与语法详解（grammar）逐条独立拆开，每条必配带逐词 <ruby> 的例句（exJp）、中文译文（exCn）与易混对比（compare）。
5. 每章 pitfalls 提供 1–3 条考试或口语易错补充。
6. 汇总全篇高频句型（patterns，建议 5–10 条）与高频核心词（topVocab，建议 8–14 条）。

必须严格使用以下 JSON 键名（不要改名、不要省略、不要输出 Markdown 代码块）：
{
  "meta": "出处或日期（简体中文）",
  "title": "简体中文主标题（不含ruby）",
  "intro": "2-3句简体中文导语",
  "facts": [["关键数值1", "简体中文说明"], ["关键数值2", "简体中文说明"], ["关键数值3", "简体中文说明"], ["关键数值4", "简体中文说明"]],
  "sections": [
    {
      "id": "sec-1",
      "group": "01｜章节中文短标题",
      "tag": "N3 精读",
      "subMeta": "补充说明（简体中文）",
      "jpTitle": "<ruby>地球<rt>ちきゅう</rt></ruby><ruby>温暖化<rt>おんだんか</rt></ruby>と<ruby>豪雪<rt>ごうせつ</rt></ruby>",
      "cnTitle": "中文标题",
      "paragraphs": [
        { "jp": "<ruby>今年<rt>ことし</rt></ruby>の<ruby>冬<rt>ふゆ</rt></ruby>も<ruby>注意<rt>ちゅうい</rt></ruby>が<ruby>必要<rt>ひつよう</rt></ruby>です。", "cn": "今年冬天也需要注意。" }
      ],
      "vocab": [
        { "word": "<ruby>豪雪<rt>ごうせつ</rt></ruby>", "pos": "名词", "level": "N1", "meaning": "大雪、暴雪" }
      ],
      "grammar": [
        { "level": "N3", "head": "语法或重点词说明（中文）", "exJp": "<ruby>日本<rt>にほん</rt></ruby>は<ruby>特<rt>とく</rt></ruby>に<ruby>起<rt>お</rt></ruby>こりやすいです。", "exCn": "日本尤其容易发生这种情况。", "compare": "易混词/语法中文对比" }
      ],
      "pitfalls": ["易错补充1（简体中文）"]
    }
  ],
  "patterns": [
    { "pat": "〜やすい", "level": "N4", "usage": "容易……", "ex": "<ruby>雪<rt>ゆき</rt></ruby>が<ruby>降<rt>ふ</rt></ruby>りやすい<ruby>地域<rt>ちいき</rt></ruby>" }
  ],
  "topVocab": [
    { "word": "<ruby>記録<rt>きろく</rt></ruby>", "level": "N3", "meaning": "记录；記録を更新する" }
  ],
  "quizA": {
    "A": [{ "q": "<u>豪雪</u>のニュースがよく報じられます。", "o": ["ごうせつ", "こうせつ", "ごうぜつ", "きょうせつ"], "a": 0, "e": "「豪雪」读作ごうせつ，意为大雪。" }],
    "B": [{ "q": "12時間の降雪量が120センチを（　）しました。", "o": ["記憶", "記録", "記念", "記入"], "a": 1, "e": "创下数值记录用「記録する」。" }],
    "C": [{ "q": "一方で、温暖化が<u>進んでいる</u>ともいわれます。", "o": ["止まっている", "進行している", "終わっている", "戻っている"], "a": 1, "e": "「進む」近义表达为「進行する」。" }],
    "D": [{ "q": "「観測」の正しい使い方はどれですか。", "o": ["明日の天気を観測して傘を買った。", "気象庁が台風の進路を観測している。", "部屋の気温を観測してエアコンを消した。", "友だちの顔を観測してあいさつした。"], "a": 1, "e": "「観測」用于气象、天文等专业观测。" }],
    "E": [{ "q": "地球温暖化が（　）いるにもかかわらず、大雪が降る。", "o": ["進んで", "進む", "進み", "進んだ"], "a": 0, "e": "「進んでいる」表示正在持续进展。" }],
    "F": [{ "q": "この現象は ＿＿ ＿＿ ★ ＿＿ 考えられています。", "o": ["によって", "温暖化", "と", "起きる"], "a": 0, "e": "语序：温暖化(1)→によって(0)★→起きる(3)→と(2)（注意下标按实际数组从0计）。" }]
  },
  "quizB": {
    "A": [{ "q": "<u>地域</u>によって雪の量が違います。", "o": ["ちいぎ", "じいき", "ちいき", "じいぎ"], "a": 2, "e": "「地域」读作ちいき。" }],
    "B": [{ "q": "この冬も十分な（　）が必要です。", "o": ["注意", "用意", "合意", "好意"], "a": 0, "e": "需要小心注意用「注意が必要」。" }],
    "C": [{ "q": "短い時間に<u>どっと</u>雪が降ります。", "o": ["少しずつ", "一度にたくさん", "静かに", "たまに"], "a": 1, "e": "「どっと」形容一下子大量涌来/落下。" }],
    "D": [{ "q": "「矛盾」の正しい使い方はどれですか。", "o": ["彼の説明は前の発言と矛盾している。", "今日はとても矛盾な天気ですね。", "朝ごはんに矛盾を食べました。", "駅まで歩いて10分の矛盾があります。"], "a": 0, "e": "「矛盾する」表示前后说法自相矛盾。" }],
    "E": [{ "q": "日本は特に大雪が（　）やすいです。", "o": ["起こる", "起こり", "起きて", "起きた"], "a": 1, "e": "动词ます形去ます接「やすい」。" }],
    "F": [{ "q": "一見 ＿＿ ＿＿ ★ ＿＿ 発表されました。", "o": ["成果が", "研究", "矛盾するような", "現象の"], "a": 1, "e": "按自然日语语序排列，标出 ★ 位置的下标（0-3）。" }]
  }
}`;

const WADOKU_JSON_SCHEMA = {
  type: 'object',
  properties: {
    meta: { type: 'string', description: '出处、日期或来源说明' },
    title: { type: 'string', description: '中文精读主标题' },
    intro: { type: 'string', description: '导语简介' },
    facts: {
      type: 'array',
      description: '4条精读概览数据，每项为 [数值, 说明]',
      items: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          group: { type: 'string' },
          tag: { type: 'string' },
          subMeta: { type: 'string' },
          jpTitle: { type: 'string' },
          cnTitle: { type: 'string' },
          paragraphs: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                jp: { type: 'string' },
                cn: { type: 'string' },
              },
              required: ['jp', 'cn'],
            },
          },
          vocab: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                word: { type: 'string' },
                pos: { type: 'string' },
                level: { type: 'string' },
                meaning: { type: 'string' },
              },
              required: ['word', 'pos', 'level', 'meaning'],
            },
          },
          grammar: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                level: { type: 'string' },
                head: { type: 'string' },
                exJp: { type: 'string' },
                exCn: { type: 'string' },
                compare: { type: 'string' },
              },
              required: ['level', 'head', 'exJp', 'exCn', 'compare'],
            },
          },
          pitfalls: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['id', 'group', 'tag', 'subMeta', 'jpTitle', 'cnTitle', 'paragraphs', 'vocab', 'grammar', 'pitfalls'],
      },
    },
    patterns: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pat: { type: 'string' },
          level: { type: 'string' },
          usage: { type: 'string' },
          ex: { type: 'string' },
        },
        required: ['pat', 'level', 'usage', 'ex'],
      },
    },
    topVocab: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          word: { type: 'string' },
          level: { type: 'string' },
          meaning: { type: 'string' },
        },
        required: ['word', 'level', 'meaning'],
      },
    },
    quizA: {
      type: 'object',
      properties: {
        A: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        B: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        C: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        D: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        E: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        F: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
      },
      required: ['A', 'B', 'C', 'D', 'E', 'F'],
    },
    quizB: {
      type: 'object',
      properties: {
        A: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        B: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        C: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        D: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        E: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
        F: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, o: { type: 'array', items: { type: 'string' } }, a: { type: 'integer' }, e: { type: 'string' } }, required: ['q', 'o', 'a', 'e'] } },
      },
      required: ['A', 'B', 'C', 'D', 'E', 'F'],
    },
  },
  required: ['meta', 'title', 'intro', 'facts', 'sections', 'patterns', 'topVocab', 'quizA', 'quizB'],
};

function getProviderConfig() {
  const requestedProvider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const hasOpenAiCompat = Boolean(
    process.env.OPENAI_COMPAT_BASE_URL &&
      process.env.OPENAI_COMPAT_API_KEY &&
      process.env.OPENAI_COMPAT_MODEL,
  );
  if (requestedProvider === 'openai' && hasOpenAiCompat) {
    return {
      provider: 'openai' as const,
      model: process.env.OPENAI_COMPAT_MODEL as string,
      configured: true,
    };
  }
  return {
    provider: 'gemini' as const,
    model: 'gemini-helium',
    configured: Boolean(process.env.GEMINI_API_KEY),
  };
}

let cachedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 面板检查环境变量。');
  }
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('网址格式不正确，请输入完整的 http:// 或 https:// 链接。');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持抓取 http 或 https 网页链接。');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('不允许访问本地或内网地址。');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('不允许访问私有 IP 地址。');
    }
    return parsed;
  }
  const resolved = await dns.lookup(hostname, { all: true });
  if (!resolved.length || resolved.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('目标域名解析到受限地址，已拒绝抓取。');
  }
  return parsed;
}

function htmlToReadableText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const decodeEntities = (input: string) =>
    input
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));

  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : '';

  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const bodySource = articleMatch?.[1] || mainMatch?.[1] || html;

  const cleaned = bodySource
    .replace(/<(script|style|noscript|svg|header|footer|nav|aside|figure|figcaption|form|button)[^>]*>[\s\S]*?<\/\1>/gi, '\n')
    .replace(/<rt[^>]*>[\s\S]*?<\/rt>/gi, '')
    .replace(/<rp[^>]*>[\s\S]*?<\/rp>/gi, '')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\r/g, '');

  const stopMarkers = [
    /^あわせて読みたい/,
    /^関連記事/,
    /^この記事をシェア/,
    /^リコメンドタグ/,
    /^購読のお申し込み/,
    /^SNSに登録すると/,
    /^LINE NEWSやX/,
    /^おすすめ記事/,
    /^アクセスランキング/,
    /^サイトトップへ$/,
    /^記事一覧へ$/,
  ];
  const noiseLinePatterns = [
    /＝[^。]*?(朝日新聞社|毎日新聞|読売新聞|産経新聞|日経新聞|共同通信|時事通信|撮影|提供)\s*$/,
    /^(申し込む|お試しを申し込む|サンプル紙面|デジタル版の紹介|月額（税込み）|LINE NEWS|Xをフォローする|シェアする|ログイン|会員登録|トップへ)$/,
    /^\d{4}[./年]\d{1,2}[./月]\d{1,2}日?$/,
    /^[\d,]+円$/,
    /（[^）]*新聞\s*\d{4}年\d{1,2}月\d{1,2}日付）$/,
  ];

  const rawLines = decodeEntities(cleaned)
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length >= 2);

  const lines: string[] = [];
  for (const line of rawLines) {
    if (lines.length >= 3 && stopMarkers.some((re) => re.test(line))) {
      break;
    }
    if (noiseLinePatterns.some((re) => re.test(line))) {
      continue;
    }
    if (lines.length > 0 && lines[lines.length - 1] === line) {
      continue;
    }
    lines.push(line);
  }

  return {
    title,
    text: lines.join('\n\n').slice(0, 18000),
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('模型未返回有效的 JSON 结构，请重试或精简输入内容。');
  }
  return JSON.parse(match[0]) as Record<string, unknown>;
}

function balanceQuizBank(rawBank: unknown): Record<string, unknown> {
  if (!rawBank || typeof rawBank !== 'object' || Array.isArray(rawBank)) {
    return {};
  }
  const bank: Record<string, unknown> = { ...(rawBank as Record<string, unknown>) };
  const targetPool: number[] = [];

  const drawTarget = (): number => {
    if (targetPool.length === 0) {
      const batch = [0, 1, 2, 3];
      for (let i = batch.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [batch[i], batch[j]] = [batch[j], batch[i]];
      }
      targetPool.push(...batch);
    }
    return targetPool.pop() as number;
  };

  // Shuffle options for A-E (skip F because its explanation references option numbers (1)-(4))
  for (const key of ['A', 'B', 'C', 'D', 'E']) {
    const list = bank[key] ?? bank[key.toLowerCase()];
    if (!Array.isArray(list)) continue;
    bank[key] = list.map((rawItem) => {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) return rawItem;
      const item = rawItem as Record<string, unknown>;
      const opts = Array.isArray(item.o) ? [...item.o] : null;
      const ans = Number(item.a);
      const exp = typeof item.e === 'string' ? item.e : '';
      if (!opts || opts.length !== 4 || !Number.isInteger(ans) || ans < 0 || ans > 3) {
        return rawItem;
      }
      // Guard against explanations that explicitly reference option numbers
      if (/[（(][1-4１-４][）)]|选项\s*[1-4]|正解\s*[1-4]/.test(exp)) {
        return rawItem;
      }
      const target = drawTarget();
      if (target !== ans) {
        const tmp = opts[target];
        opts[target] = opts[ans];
        opts[ans] = tmp;
      }
      return { ...item, o: opts, a: target };
    });
  }
  return bank;
}

const app = express();
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const info = getProviderConfig();
  res.json({
    ok: true,
    provider: info.provider,
    model: info.model,
    configured: info.configured,
    supportsPdf: info.provider === 'gemini',
  });
});

app.post('/api/fetch-url', async (req: Request, res: Response) => {
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!rawUrl) {
    res.status(400).json({ error: '请先输入网页链接。' });
    return;
  }

  try {
    let currentUrl = await assertSafePublicUrl(rawUrl);
    let response: globalThis.Response | null = null;

    for (let redirects = 0; redirects < 4; redirects++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        response = await fetch(currentUrl.toString(), {
          signal: controller.signal,
          redirect: 'manual',
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; WadokuLabReader/1.0)',
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
          },
        });
      } finally {
        clearTimeout(timeout);
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) break;
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = await assertSafePublicUrl(nextUrl);
        continue;
      }
      break;
    }

    if (!response || !response.ok) {
      res.status(502).json({
        error: `网页返回异常状态（${response ? response.status : '无响应'}），建议直接复制正文粘贴。`,
      });
      return;
    }

    const contentType = response.headers.get('content-type') || '';
    const buf = await response.arrayBuffer();
    if (buf.byteLength > 1_500_000) {
      res.status(413).json({ error: '网页体积过大，请直接复制正文粘贴。' });
      return;
    }
    const rawText = new TextDecoder('utf-8').decode(buf);

    if (contentType.includes('text/plain')) {
      res.json({ title: currentUrl.hostname, text: rawText.slice(0, 18000) });
      return;
    }

    const parsed = htmlToReadableText(rawText);
    if (!parsed.text || parsed.text.length < 30) {
      res.status(422).json({ error: '该网页正文依赖前端动态渲染，未提取到足够文字，请直接复制正文粘贴。' });
      return;
    }

    res.json({ title: parsed.title, text: parsed.text });
  } catch (err) {
    const message = err instanceof Error ? err.message : '抓取网页失败，请直接复制正文粘贴。';
    res.status(400).json({ error: message });
  }
});

type ApiProtocol = 'openai' | 'gemini' | 'anthropic';

interface NormalizedCustomApi {
  name: string;
  proto: ApiProtocol;
  base: string;
  model: string;
  key: string;
}

async function normalizeCustomApi(raw: unknown): Promise<NormalizedCustomApi | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const proto = typeof obj.proto === 'string' ? obj.proto.trim().toLowerCase() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '自定义接口';
  const base = typeof obj.base === 'string' ? obj.base.trim().replace(/\/+$/, '').slice(0, 400) : '';
  const model = typeof obj.model === 'string' ? obj.model.trim().slice(0, 120) : '';
  const key = typeof obj.key === 'string' ? obj.key.trim().slice(0, 400) : '';

  if (proto !== 'openai' && proto !== 'gemini' && proto !== 'anthropic') {
    throw new Error('不支持的接口协议类型，请选择 OpenAI 兼容、Gemini 或 Anthropic。');
  }
  if (!base) {
    throw new Error('请先填写接口 Base URL。');
  }
  if (!model) {
    throw new Error('请先填写模型名称（Model ID）。');
  }
  if (!key) {
    throw new Error('请先填写 API Key。');
  }

  await assertSafePublicUrl(base);

  return {
    name: name || '自定义接口',
    proto,
    base,
    model,
    key,
  };
}

function buildProviderEndpoint(proto: ApiProtocol, base: string): string {
  const clean = base.replace(/\/+$/, '');
  if (proto === 'openai') {
    return clean.endsWith('/chat/completions') ? clean : `${clean}/chat/completions`;
  }
  if (proto === 'anthropic') {
    if (clean.endsWith('/messages')) return clean;
    if (clean.endsWith('/v1')) return `${clean}/messages`;
    return `${clean}/v1/messages`;
  }
  return clean.endsWith('/interactions') ? clean : `${clean}/interactions`;
}

function extractGeminiOutputText(json: Record<string, unknown>): string {
  if (typeof json.output_text === 'string') return json.output_text;
  const steps = json.steps;
  if (!Array.isArray(steps)) return '';
  const chunks: string[] = [];
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as Record<string, unknown>;
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (block && typeof block === 'object') {
        const b = block as Record<string, unknown>;
        if (b.type === 'text' && typeof b.text === 'string') {
          chunks.push(b.text);
        }
      }
    }
  }
  return chunks.join('');
}

async function callUpstreamProvider(params: {
  proto: ApiProtocol;
  base: string;
  model: string;
  key: string;
  systemInstruction: string;
  userText: string;
  documentBase64?: string;
  jsonMode: boolean;
  timeoutMs: number;
}): Promise<{ text: string; usage: { input: number; output: number; total: number } }> {
  const { proto, base, model, key, systemInstruction, userText, documentBase64, jsonMode, timeoutMs } = params;
  const endpoint = buildProviderEndpoint(proto, base);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let bodyPayload: Record<string, unknown>;

    if (proto === 'openai') {
      headers = {
        ...headers,
        Authorization: `Bearer ${key}`,
      };
      bodyPayload = {
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userText },
        ],
      };
      if (jsonMode) {
        bodyPayload.response_format = { type: 'json_object' };
      } else {
        bodyPayload.max_tokens = 32;
      }
      try {
        const host = new URL(base).hostname.toLowerCase();
        if (host === 'kado.so' || host.endsWith('.kado.so')) {
          bodyPayload.safety_identifier =
            'wadoku_' + crypto.createHash('sha256').update(`wadoku-lab:${key}`).digest('hex').slice(0, 48);
        }
      } catch {
        // Ignore invalid URL here (already validated before calling)
      }
    } else if (proto === 'anthropic') {
      headers = {
        ...headers,
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      };
      bodyPayload = {
        model,
        max_tokens: jsonMode ? 8192 : 32,
        system: systemInstruction,
        messages: [{ role: 'user', content: userText }],
      };
    } else {
      headers = {
        ...headers,
        'x-goog-api-key': key,
        'User-Agent': 'aistudio-build',
      };
      const inputBlocks: Array<
        { type: 'text'; text: string } | { type: 'document'; mime_type: string; data: string }
      > = [];
      if (documentBase64) {
        const cleanedBase64 = documentBase64.includes(',')
          ? documentBase64.slice(documentBase64.indexOf(',') + 1)
          : documentBase64;
        inputBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanedBase64,
        });
      }
      inputBlocks.push({ type: 'text', text: userText });

      bodyPayload = {
        model,
        system_instruction: systemInstruction,
        input: inputBlocks,
        store: false,
      };
      if (jsonMode) {
        bodyPayload.generation_config = { thinking_level: 'low' };
        bodyPayload.response_format = {
          type: 'text',
          mime_type: 'application/json',
          schema: WADOKU_JSON_SCHEMA,
        };
      }
    }

    const upstream = await fetch(endpoint, {
      method: 'POST',
      redirect: 'manual',
      signal: controller.signal,
      headers,
      body: JSON.stringify(bodyPayload),
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      throw new Error('目标接口返回了重定向响应，请直接填写最终的 API Base URL。');
    }

    const rawRespText = await upstream.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(rawRespText) as Record<string, unknown>;
    } catch {
      if (!upstream.ok) {
        throw new Error(`上游接口返回 HTTP ${upstream.status}`);
      }
      throw new Error('上游接口返回了非 JSON 响应，请检查 Base URL 是否正确。');
    }

    if (!upstream.ok) {
      const errObj = json.error as { message?: string } | string | undefined;
      const errMsg =
        typeof errObj === 'string'
          ? errObj
          : errObj?.message || (typeof json.message === 'string' ? json.message : `上游接口返回 HTTP ${upstream.status}`);
      throw new Error(errMsg);
    }

    if (proto === 'openai') {
      const choices = json.choices as
        | Array<{ finish_reason?: string; message?: { content?: string } }>
        | undefined;
      if (choices?.[0]?.finish_reason === 'length') {
        throw new Error('模型输出长度超限被截断，JSON 不完整。请尝试分段导入较短文本，或换用输出上限更高的模型。');
      }
      const usageObj = json.usage as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined;
      return {
        text: choices?.[0]?.message?.content || '',
        usage: {
          input: usageObj?.prompt_tokens || 0,
          output: usageObj?.completion_tokens || 0,
          total: usageObj?.total_tokens || 0,
        },
      };
    }

    if (proto === 'anthropic') {
      const content = json.content as Array<{ type?: string; text?: string }> | undefined;
      const text = Array.isArray(content)
        ? content
            .filter((b) => b?.type === 'text' && typeof b.text === 'string')
            .map((b) => b.text)
            .join('')
        : '';
      const usageObj = json.usage as { input_tokens?: number; output_tokens?: number } | undefined;
      const inputTok = usageObj?.input_tokens || 0;
      const outputTok = usageObj?.output_tokens || 0;
      return {
        text,
        usage: {
          input: inputTok,
          output: outputTok,
          total: inputTok + outputTok,
        },
      };
    }

    const usageObj = json.usage as
      | { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number }
      | undefined;
    return {
      text: extractGeminiOutputText(json),
      usage: {
        input: usageObj?.total_input_tokens || 0,
        output: usageObj?.total_output_tokens || 0,
        total: usageObj?.total_tokens || 0,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

app.post('/api/test-api', async (req: Request, res: Response) => {
  let customApi: NormalizedCustomApi | null = null;
  try {
    customApi = await normalizeCustomApi(req.body?.customApi);
    if (!customApi) {
      res.status(400).json({ ok: false, error: '请提供有效的 API 接口配置。' });
      return;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : '接口配置格式不正确。';
    res.status(400).json({ ok: false, error: message });
    return;
  }

  const startedAt = performance.now();
  try {
    await callUpstreamProvider({
      proto: customApi.proto,
      base: customApi.base,
      model: customApi.model,
      key: customApi.key,
      systemInstruction: 'Reply with OK only.',
      userText: 'Ping',
      jsonMode: false,
      timeoutMs: 25000,
    });
    const elapsed = Number(((performance.now() - startedAt) / 1000).toFixed(2));
    res.json({ ok: true, elapsed });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '测试连接失败，请检查地址、模型名与密钥。';
    let status = 500;
    let message = rawMsg;
    if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(rawMsg)) {
      status = 403;
      message = 'API Key 无效或权限不足，请核对后重试。';
    } else if (/RESOURCE_EXHAUSTED|429/i.test(rawMsg)) {
      status = 429;
      message = '请求过于频繁或配额已达上限，请稍后再试。';
    }
    res.status(status).json({ ok: false, error: message });
  }
});

app.post('/api/analyze', async (req: Request, res: Response) => {
  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const customPrompt = typeof req.body?.customPrompt === 'string' ? req.body.customPrompt.trim().slice(0, 600) : '';
  const targetLevel = typeof req.body?.targetLevel === 'string' ? req.body.targetLevel.trim().slice(0, 20) : 'N3–N1';
  const documentBase64 = typeof req.body?.documentBase64 === 'string' ? req.body.documentBase64.trim() : '';
  const documentName = typeof req.body?.documentName === 'string' ? req.body.documentName.trim().slice(0, 120) : 'document.pdf';

  if (!rawText && !documentBase64) {
    res.status(400).json({ error: '请先导入文本/PDF 或粘贴日语正文。' });
    return;
  }
  if (rawText.length > 40000) {
    res.status(400).json({ error: '输入文本过长（超过 40,000 字符），请分段导入。' });
    return;
  }
  if (documentBase64.length > 16_000_000) {
    res.status(413).json({ error: 'PDF 文件过大（建议控制在 10MB 以内）。' });
    return;
  }

  let customApi: NormalizedCustomApi | null = null;
  if (req.body?.customApi) {
    try {
      customApi = await normalizeCustomApi(req.body.customApi);
    } catch (err) {
      const message = err instanceof Error ? err.message : '自定义 API 配置无效。';
      res.status(400).json({ error: message });
      return;
    }
  }

  const info = getProviderConfig();
  if (!customApi && !info.configured) {
    res.status(503).json({
      error: '服务端尚未配置 AI 密钥，请先点击顶部「API 接口」添加自定义接口，或在服务端环境变量中配置 GEMINI_API_KEY。',
    });
    return;
  }

  const levelDirective =
    !targetLevel || targetLevel === 'auto'
      ? '目标难度范围：智能推荐（请先评估原文真实词汇与语法难度，在 N5–N3 / N4–N2 / N3–N1 / N2–N1 中自动匹配最适合的范围，并在 section.tag 中标注如「N4 精读」或「N3 精读」）'
      : `目标难度范围：${targetLevel}`;

  const userDirective = [
    levelDirective,
    customPrompt ? `额外分析要求：${customPrompt}` : '',
    rawText ? `以下是待精读的日语原文：\n\n${rawText}` : `请直接阅读并解析附件 PDF（${documentName}），严格按规范生成完整中日对照精读与 JLPT 双题库 JSON。`,
    '输出前请务必自检：① 日文字段（jpTitle、paragraphs[].jp、vocab[].word、grammar[].exJp、patterns[].ex、topVocab[].word）必须逐词用 <ruby>漢字<rt>平假名</rt></ruby> 标注准确读音，绝不漏标、也绝不整句套一个 ruby；② quizA 与 quizB 的 A/B/C/D/E/F 六类题必须全部填写非空数组，题干 q 与选项 o 必须是日语 JLPT 考试题（严禁中文阅读理解题），仅解析 e 使用简体中文；③ F 题排序的 a 必须是 ★ 位置对应正确选项的数组下标（0–3）。',
  ]
    .filter(Boolean)
    .join('\n\n');

  const startedAt = performance.now();

  try {
    let rawOutput = '';
    let usage = { input: 0, output: 0, total: 0 };
    let modelLabel = '';

    if (customApi) {
      if (documentBase64 && customApi.proto !== 'gemini') {
        res.status(400).json({
          error: `当前自定义接口（${customApi.name}）仅支持文本输入，请粘贴正文或切换到 Google Gemini / 服务端默认引擎解析 PDF。`,
        });
        return;
      }
      const result = await callUpstreamProvider({
        proto: customApi.proto,
        base: customApi.base,
        model: customApi.model,
        key: customApi.key,
        systemInstruction: WADOKU_SKILL_INSTRUCTION,
        userText: userDirective,
        documentBase64: documentBase64 || undefined,
        jsonMode: true,
        timeoutMs: 120000,
      });
      rawOutput = result.text;
      usage = result.usage;
      modelLabel = `${customApi.name} (${customApi.model})`;
    } else if (info.provider === 'openai') {
      if (documentBase64) {
        res.status(400).json({ error: '当前自定义 OpenAI 兼容后端仅支持文本输入，请粘贴正文或改用默认 Gemini 引擎解析 PDF。' });
        return;
      }
      const result = await callUpstreamProvider({
        proto: 'openai',
        base: process.env.OPENAI_COMPAT_BASE_URL as string,
        model: info.model,
        key: process.env.OPENAI_COMPAT_API_KEY as string,
        systemInstruction: WADOKU_SKILL_INSTRUCTION,
        userText: userDirective,
        jsonMode: true,
        timeoutMs: 120000,
      });
      rawOutput = result.text;
      usage = result.usage;
      modelLabel = `OpenAI 兼容 (${info.model})`;
    } else {
      const ai = getGeminiClient();
      const inputBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'document'; mime_type: string; data: string }
      > = [];

      if (documentBase64) {
        const cleanedBase64 = documentBase64.includes(',')
          ? documentBase64.slice(documentBase64.indexOf(',') + 1)
          : documentBase64;
        inputBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanedBase64,
        });
      }
      inputBlocks.push({ type: 'text', text: userDirective });

      const interaction = await ai.interactions.create({
        model: info.model,
        system_instruction: WADOKU_SKILL_INSTRUCTION,
        input: inputBlocks,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: WADOKU_JSON_SCHEMA,
        },
      });

      rawOutput = interaction.output_text || '';
      const rawUsage = interaction.usage as
        | {
            total_input_tokens?: number;
            total_output_tokens?: number;
            total_tokens?: number;
          }
        | undefined;
      usage = {
        input: rawUsage?.total_input_tokens || 0,
        output: rawUsage?.total_output_tokens || 0,
        total: rawUsage?.total_tokens || 0,
      };
      modelLabel = 'Gemini 服务端引擎';
    }

    const parsed = extractJsonObject(rawOutput);
    const elapsed = Number(((performance.now() - startedAt) / 1000).toFixed(2));

    res.json({
      document: {
        meta: parsed.meta || '',
        title: parsed.title || '日语精读学习稿',
        intro: parsed.intro || '',
        facts: Array.isArray(parsed.facts) ? parsed.facts : [],
        sections: Array.isArray(parsed.sections) ? parsed.sections : [],
        patterns: Array.isArray(parsed.patterns) ? parsed.patterns : [],
        topVocab: Array.isArray(parsed.topVocab) ? parsed.topVocab : [],
      },
      quiz: {
        A: balanceQuizBank(parsed.quizA),
        B: balanceQuizBank(parsed.quizB),
      },
      stats: {
        model: modelLabel,
        usage,
        elapsed,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '生成失败，请稍后重试。';
    let status = 500;
    let message = rawMsg;
    if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(rawMsg)) {
      status = 403;
      message = customApi
        ? '自定义 API 密钥无效或权限不足，请在「API 接口」中核对后重试。'
        : '服务端 API 密钥无效或权限不足，请在 Settings > Secrets 中检查配置。';
    } else if (/RESOURCE_EXHAUSTED|429/i.test(rawMsg)) {
      status = 429;
      message = '请求配额已达上限，请稍后再试或升级 API 密钥配额。';
    }
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WadokuLab server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WadokuLab server:', err);
  process.exit(1);
});
