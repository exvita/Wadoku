import type {
  AiStats,
  DisplayPrefs,
  QuizBank,
  QuizData,
  QuizTypeKey,
  WadokuDocument,
  WadokuSection,
} from '../types/wadoku';
import { stripRubyToPlainText } from './safeRuby';

export const WADOKU_SKILL_MD = `# 和文精读社 · 和読ラボ（WadokuLab）日语精读分析 Skill（V1.2）

- 中文名：和文精读社｜日文名：和読ラボ（WadokuLab）
- 适用场景：将任意日语新闻、课文、小说、网页抓取正文或 PDF 整理为适合手机端、电脑端与 A4 纸质打印的中日对照精读与 JLPT 60 题自测学习页面。

## 一、内容整理与去噪规范
1. **忠实核验事实**：核验原文中的数字、人名、地名与事实；移除文章插图槽位与传图功能，仅保留必要的双语 SVG 示意图。
2. **先去噪、再完整整理**：自动剔除网页抓取或粘贴中混入的网站名/栏目名/日期/作者署名、图注与摄影署名（如「＝〇〇市 朝日新聞社」）、订阅广告与价格表、分享/关注按钮、作者简介卡、「あわせて読みたい / 関連記事 / リコメンドタグ」等相关推荐与页脚版权。
3. **单篇完整性优先**：如果输入是一篇完整文章（即使含多个小标题），必须保留全部正文自然段，按原文顺序完整整理，禁止跳段、删减、截断或拆得支离破碎；仅在明显包含多篇独立文章时才按篇目分章。
4. **智能难度推荐**：默认支持「智能推荐」，先评估原文真实词汇与语法难度，自动匹配 N5–N3 / N4–N2 / N3–N1 / N2–N1，并在章节标签中清晰标注等级。

## 二、语言分工与逐词注音规范
1. **语言分工严格**：标题（title）、来源（meta）、导语（intro）、概览卡片（facts）、中文译文（cn）、中文释义（meaning）、例句译文（exCn）、易混对比（compare）、易错补充（pitfalls）、句型用法（usage）、题目解析（e）**必须全部使用简体中文**；\`title / meta / intro / facts\` 不加 \`<ruby>\` 标签。每段中文译文（\`cn\`）必须与左侧日文原文**逐句完整对应翻译**，保留小标题加粗与全部细节、对话、数字，严禁压缩写成内容提要。
2. **逐词强制注音**：所有日文字段（\`jpTitle\`、\`paragraphs[].jp\`、\`vocab[].word\`、\`grammar[].exJp\`、\`patterns[].ex\`、\`topVocab[].word\`）中的每一个汉字，都必须**逐词**用 \`<ruby>漢字<rt>かんじ</rt></ruby>\` 标注准确平假名读音。严禁漏标，也严禁把一整句话包进同一个 \`<ruby>\` 标签内。
3. **生词表一词一行**：严格「一词一行」，禁止用斜杠合并多个词；每个词标明唯一词性与 JLPT 等级（N5 / N4 / N3 / N2 / N1 / 惯用）。
4. **逐条编号精讲与易错补充**：词汇与语法讲解逐条编号（1. 2. 3. ...），每条独立成项，必配带逐词注音例句、中文译文及易混词/语法对比；每节末尾附 1–3 条「高频易错补充」。

## 三、JLPT 60 题自测与判分规范
1. **6 大题型 × A/B 双套不重复题库**：
   - A 汉字读音与假名选汉字（問題1・2，用 \`<u>...</u>\` 标出目标词）
   - B 词汇填空（問題3，留空 \`（　）\`）
   - C 近义替换（問題4，用 \`<u>...</u>\` 标出目标词）
   - D 单词正确用法（問題5，「〇〇」の正しい使い方はどれですか。）
   - E 语法填空（文法1，留空 \`（　）\`）
   - F 4选排序★（文法2，\`＿＿ ＿＿ ★ ＿＿\`）
   - 每题型 3–5 题（完整版各 5 题，共 60 题），**A–F 六个题型必须全部非空**。
2. **严禁中文阅读理解题**：题干 \`q\` 与 4 个选项 \`o\` 必须 100% 是日语 JLPT 等级考试原题形式，禁止出中文题干、中文选项或文章大意理解题；仅解析 \`e\` 使用简体中文。
3. **正确答案 1/2/3/4 平均分布**：每套题库中正确选项下标（\`0 / 1 / 2 / 3\`）必须均匀分散，禁止全部集中在第 1 项。服务端对 A–E 题型自动均衡洗牌（跳过解析中显式引用选项序号 \`(1)–(4)\` 的排序题或说明，确保解析编号始终准确）。
4. **题数实时统计与作答记录**：
   - 题库标签与「全部展开」按实际题数动态显示（不写死 30）；若某题型为空则给出明确提示。
   - 批改后清晰区分三态：正解标绿、误选以加粗红框高亮、未作答以虚线橙框标出。
   - 每题卡片与解析区均显示「你的选择」，顶部汇总栏分列答对 / 答错 / 未作答题数及错题/未作答题号明细，标准答案折叠区同步保留作答记录；支持 A/B 切换与可选随机 C 组卷。

## 四、页面结构（随文精读 + 独立辅助页）
1. **顶部固定 3 个主标签页**：\`原文精读 / JLPT 60题自测 / 知识速查\`。
2. **随文精读与左右对照译文布局**：
   - 卡片标题区下方以细横线分隔正文；每段正文在电脑端与 A4 打印时采用**左右对照双栏排版**（左侧日文原文约占 1.4 份宽、右侧中文译文约占 1 份宽，中间以垂直细线分隔）。
   - 隐藏中文译文时，自动收起右栏并恢复日文单栏满宽阅读；手机窄屏（\`< 640px\`）自动改为上下堆叠显示。
   - 生词表和精讲笔记不再单独开页，必须直接紧跟在「原文精读」对应段落或小节下方，**默认展开且支持折叠**，方便边读边查。
3. **新增「知识速查」独立页**：提炼文章中的历史年表、关键人物/数字、文化对比、高频句型或核心知识点卡片，做成一页速查视图。
4. **阅读与检索辅助**：提供注音（\`ruby\`）显隐切换、中文译文显隐切换、字号调节，以及按关键词或 JLPT 等级筛选内嵌生词的轻量检索条。
5. **60 题自测呈现**：支持 A/B 两套题库切换，每题答案与解析**默认收起**、可逐题展开查看（可选附加即时判分与整套自动批改）。

## 五、零 JS 静态直出（防手机端白屏）
1. **全内容静态写入 HTML DOM**：全部正文、生词表、精讲笔记、60 道题及解析、知识速查内容都必须直接静态写入 HTML DOM，**禁止靠 JS 动态拼接渲染**。
2. **纯 CSS 交互优先**：主标签页、A/B 套卷切换、注音/译文显隐优先使用纯 CSS \`radio / checkbox\` + \`label\` 与兄弟选择器（\`~\` / \`+\`）实现。
3. **原生折叠标签**：词表、精讲笔记与题目解析的展开/收起统一使用原生 HTML \`<details><summary>\` 标签，确保在 iPhone 预览器或禁用 JS 的环境下仍能完整显示和交互。

## 六、脚本、样式与工程兜底
1. **脚本兼容性**：渐进增强脚本尽量使用 ES5 兼容写法；避免裸调 \`localStorage\`（如需调用必须包裹 \`try / catch\`），防止隐私模式或受限 WebView 报错中断。
2. **视觉与防白屏兜底**：
   - 不使用首帧 \`opacity: 0\` 的入场动画。
   - 移动端禁用输入框自动放大（\`viewport\` 限制缩放 + \`text-size-adjust: 100%\` + 移动端表单 \`font-size: 16px\`）。
   - 手机窄屏下的生词表支持横向滚动（或堆叠卡片排版）防止溢出；桌面端工具栏尽量单行居中，手机端合理换行。
   - 兼顾亮/暗双主题与 A4 打印（打印时自动展开全部精讲、词表与题目解析）。
3. **数据容错与多接口安全**：
   - 后端代理支持多接口切换（Gemini / OpenAI 兼容 / Anthropic 等）与连通性测试，自动为特定商业接口附加稳定非 PII 标识，含 SSRF 防护与重定向拦截；导出/导入备份 JSON 时，API 配置（含密钥）**默认不勾选**。
   - 前端渲染使用安全的 \`<ruby>\` 解析器（避免 \`dangerouslySetInnerHTML\`）并配备数据归一化与异常恢复边界（恢复示范数据不清除已保存 API 配置）。
   - 构建与部署采用相对路径（\`./\`），兼容站点根目录与任意子目录（如 \`/wadoku/\`）及 Bluehost PHP 代理。
4. **交付前自检**：每次大改后校验输出文件**非 0 字节**且 HTML 首尾标签完整；必要时使用新文件名输出，避免客户端或 CDN 缓存旧页面。`;

export const QUIZ_TYPE_META: Record<QuizTypeKey, { short: string; full: string }> = {
  A: { short: 'A 汉字・假名', full: 'A. 汉字读音与假名选汉字（問題1・2）' },
  B: { short: 'B 词汇填空', full: 'B. 词汇填空选择（問題3）' },
  C: { short: 'C 近义替换', full: 'C. 近义词替换选择（問題4）' },
  D: { short: 'D 单词用法', full: 'D. 单词最正确用法（問題5）' },
  E: { short: 'E 语法填空', full: 'E. 语法填空选择（文法1）' },
  F: { short: 'F 4选排序★', full: 'F. 4选排序组合 ★（文法2）' },
};

export const QUIZ_KEYS: QuizTypeKey[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export function getLevelStyle(level: string): string {
  const s = String(level || '').toLowerCase();
  if (s.includes('1')) return 'bg-[#9f1239] text-white dark:bg-[#e11d48]';
  if (s.includes('2')) return 'bg-[#b45309] text-white dark:bg-[#d97706]';
  if (s.includes('4')) return 'bg-[#0f6b4b] text-white dark:bg-[#059669]';
  if (s.includes('惯') || s.includes('历') || s.includes('史')) {
    return 'bg-[#5b21b6] text-white dark:bg-[#7c3aed]';
  }
  return 'bg-[#0369a1] text-white dark:bg-[#0284c7]';
}

export function generateRandomBankC(quiz: QuizData): QuizBank {
  const out = {} as QuizBank;
  for (const key of QUIZ_KEYS) {
    const pool = [...(quiz.A?.[key] || []), ...(quiz.B?.[key] || [])];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    out[key] = pool.slice(0, 5);
  }
  return out;
}

export function downloadBlob(content: string | Blob, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeInlineHtmlForExport(str: string): string {
  const escaped = escapeHtml(str);
  return escaped.replace(/&lt;(\/?)(ruby|rt|rp|strong|b|u|em|i|br)\s*\/?&gt;/gi, '<$1$2>');
}

function getLevelBadgeColor(level: string): string {
  const s = String(level || '').toLowerCase();
  if (s.includes('1')) return '#9f1239';
  if (s.includes('2')) return '#b45309';
  if (s.includes('4')) return '#0f6b4b';
  if (s.includes('惯') || s.includes('历') || s.includes('史')) return '#5b21b6';
  return '#0369a1';
}

export function buildPrintableHtmlSnapshot(
  doc: WadokuDocument,
  quiz: QuizData,
  prefs: DisplayPrefs,
  stats: AiStats | null,
): string {
  const countBank = (b?: QuizBank) =>
    b ? QUIZ_KEYS.reduce((sum, k) => sum + (b[k]?.length || 0), 0) : 0;
  const countA = countBank(quiz.A);
  const countB = countBank(quiz.B);
  const totalQuizCount = countA + countB;

  const sections = Array.isArray(doc.sections) ? doc.sections : [];
  const facts = Array.isArray(doc.facts) ? doc.facts : [];
  const patterns = Array.isArray(doc.patterns) ? doc.patterns : [];
  const topVocab = Array.isArray(doc.topVocab) ? doc.topVocab : [];

  const sectionHtml = sections
    .map((sec, idx) => {
      const paras = (Array.isArray(sec.paragraphs) ? sec.paragraphs : [])
        .map(
          (p) =>
            `<div class="para"><p class="jp">${sanitizeInlineHtmlForExport(p.jp)}</p><p class="cn cn-text">${sanitizeInlineHtmlForExport(p.cn)}</p></div>`,
        )
        .join('');

      const vocabRows = (Array.isArray(sec.vocab) ? sec.vocab : [])
        .map((v) => {
          const plainWord = stripRubyToPlainText(v.word, false);
          const kanaWord = stripRubyToPlainText(v.word, true);
          const searchAttr = escapeHtml(`${plainWord} ${kanaWord} ${v.pos} ${v.meaning} ${v.level}`.toLowerCase());
          return `<tr class="v-row" data-lvl="${escapeHtml(v.level)}" data-q="${searchAttr}"><td class="jp ws">${sanitizeInlineHtmlForExport(v.word)}</td><td class="ws muted">${escapeHtml(v.pos)}</td><td class="ws"><span class="lvl" style="background:${getLevelBadgeColor(v.level)}">${escapeHtml(v.level)}</span></td><td>${escapeHtml(v.meaning)}</td></tr>`;
        })
        .join('');

      const vocabBlock = vocabRows
        ? `<div class="sub-block"><h4 class="sub-h">核心生词表（一词一行）</h4><div class="tbl-scroll"><table><thead><tr><th>词汇</th><th>词性</th><th>等级</th><th>中文释义</th></tr></thead><tbody>${vocabRows}</tbody></table></div></div>`
        : '';

      const grammarBlock = (Array.isArray(sec.grammar) ? sec.grammar : []).length
        ? `<div class="sub-block"><h4 class="sub-h">重点词汇与语法详解</h4><div class="box">${sec.grammar
            .map(
              (g, gi) =>
                `<div class="g-item"><div class="g-head"><span class="g-num">${gi + 1}</span><span class="lvl" style="background:${getLevelBadgeColor(g.level)}">${escapeHtml(g.level)}</span><strong>${sanitizeInlineHtmlForExport(g.head)}</strong></div>${
                  g.exJp
                    ? `<div class="jp g-ex">${sanitizeInlineHtmlForExport(g.exJp)}${
                        g.exCn ? ` <span class="cn-text muted">（${escapeHtml(g.exCn)}）</span>` : ''
                      }</div>`
                    : ''
                }${g.compare ? `<div class="cmp"><strong>易混对比：</strong>${sanitizeInlineHtmlForExport(g.compare)}</div>` : ''}</div>`,
            )
            .join('')}</div></div>`
        : '';

      const pitfallsBlock = (Array.isArray(sec.pitfalls) ? sec.pitfalls : []).length
        ? `<div class="pitfall"><strong>考试 / 日常口语高频易错补充</strong><ul>${sec.pitfalls
            .map((p) => `<li>${sanitizeInlineHtmlForExport(p)}</li>`)
            .join('')}</ul></div>`
        : '';

      const hasNotes = Boolean(vocabBlock || grammarBlock || pitfallsBlock);
      const notesHtml = hasNotes
        ? `<details open class="fold"><summary><span>生词表（一词一行）· 编号精讲与易错补充 <span class="sum-meta">${sec.vocab.length} 词 · ${sec.grammar.length} 条讲解</span></span></summary><div class="fold-body">${vocabBlock}${grammarBlock}${pitfallsBlock}</div></details>`
        : '';

      return `<section id="${escapeHtml(sec.id || `sec-${idx}`)}" class="${idx > 0 ? 'pb' : ''}">${
        sec.group ? `<h2>${escapeHtml(sec.group)}</h2>` : ''
      }<div class="card"><div class="meta">${escapeHtml(sec.tag)} · ${escapeHtml(sec.subMeta)}</div><h3 class="jp sec-title">${sanitizeInlineHtmlForExport(sec.jpTitle)}</h3>${
        sec.cnTitle ? `<p class="cn-sub cn-text">${escapeHtml(sec.cnTitle)}</p>` : ''
      }${paras}${notesHtml}</div></section>`;
    })
    .join('');

  const factsHtml = facts.length
    ? `<div class="facts">${facts
        .slice(0, 4)
        .map(
          (f) =>
            `<div class="fact"><div class="fact-v">${escapeHtml(Array.isArray(f) ? f[0] : '')}</div><div class="fact-l">${escapeHtml(Array.isArray(f) ? f[1] : '')}</div></div>`,
        )
        .join('')}</div>`
    : '';

  const knowledgeCards =
    Array.isArray(doc.knowledge) && doc.knowledge.length > 0
      ? doc.knowledge
      : [
          {
            category: '章节要点速览',
            title: '各节主题与核心内容索引',
            items: sections
              .filter((s) => s.jpTitle || s.cnTitle || s.group)
              .map((s, idx) => ({
                label: s.tag || `0${idx + 1}`,
                value: s.cnTitle || s.group || s.jpTitle,
              })),
          },
          {
            category: '易错提示汇总',
            title: '本篇高频易错与考场避坑点',
            items: sections
              .flatMap((s) => (Array.isArray(s.pitfalls) ? s.pitfalls : []))
              .slice(0, 8)
              .map((note, idx) => ({ label: `要点 ${idx + 1}`, value: note })),
          },
        ].filter((c) => c.items.length > 0);

  const knowledgeCardsHtml = knowledgeCards.length
    ? `<div class="k-grid">${knowledgeCards
        .map(
          (card) =>
            `<article class="card k-card"><div class="k-head"><span class="k-cat">${escapeHtml(card.category)}</span><h3>${escapeHtml(card.title)}</h3></div><dl>${card.items
              .map(
                (it) =>
                  `<div class="k-row"><dt>${sanitizeInlineHtmlForExport(it.label)}</dt><dd>${sanitizeInlineHtmlForExport(it.value)}</dd></div>`,
              )
              .join('')}</dl></article>`,
        )
        .join('')}</div>`
    : '';

  const patternsHtml = patterns.length
    ? `<div class="card"><h3>高频句型汇总</h3><div class="tbl-scroll"><table><thead><tr><th>句型</th><th>等级</th><th>用法</th><th>原文例句</th></tr></thead><tbody>${patterns
        .map(
          (p) =>
            `<tr><td class="jp ws"><strong>${sanitizeInlineHtmlForExport(p.pat)}</strong></td><td class="ws"><span class="lvl" style="background:${getLevelBadgeColor(p.level)}">${escapeHtml(p.level)}</span></td><td class="ws muted">${sanitizeInlineHtmlForExport(p.usage)}</td><td class="jp">${sanitizeInlineHtmlForExport(p.ex)}</td></tr>`,
        )
        .join('')}</tbody></table></div></div>`
    : '';

  const topVocabHtml = topVocab.length
    ? `<div class="card"><h3>高频新闻核心词速查（一词一行）</h3><div class="tbl-scroll"><table><thead><tr><th>#</th><th>词汇</th><th>等级</th><th>释义与常见搭配</th></tr></thead><tbody>${topVocab
        .map(
          (v, idx) =>
            `<tr><td class="muted">${idx + 1}</td><td class="jp ws"><strong>${sanitizeInlineHtmlForExport(v.word)}</strong></td><td class="ws"><span class="lvl" style="background:${getLevelBadgeColor(v.level)}">${escapeHtml(v.level)}</span></td><td>${sanitizeInlineHtmlForExport(v.meaning)}</td></tr>`,
        )
        .join('')}</tbody></table></div></div>`
    : '';

  const renderQuizBank = (bankKey: 'A' | 'B') => {
    const bank = quiz[bankKey];
    const cnt = bankKey === 'A' ? countA : countB;
    return `<div class="q-bank q-bank-${bankKey.toLowerCase()}"><h2>JLPT 自测题库 ${bankKey}（${cnt} 题）</h2>${QUIZ_KEYS.map(
      (k) => {
        const items = bank?.[k] || [];
        if (!items.length) return '';
        return `<div class="card"><h3>${escapeHtml(QUIZ_TYPE_META[k].full)}</h3>${items
          .map((q, i) => {
            const correctIdx = Number(q.a) || 0;
            const correctText = Array.isArray(q.o) ? q.o[correctIdx] || '' : '';
            return `<div class="q"><div class="jp q-stem"><strong>${i + 1}.</strong> ${sanitizeInlineHtmlForExport(q.q)}</div><div class="opts">${(
              Array.isArray(q.o) ? q.o : []
            )
              .map(
                (opt, oi) =>
                  `<div class="opt jp"><span class="opt-n">${oi + 1}.</span> ${sanitizeInlineHtmlForExport(opt)}</div>`,
              )
              .join('')}</div><details class="q-ans"><summary>查看本题答案与解析</summary><div class="q-ans-body"><strong>正解 ${correctIdx + 1}</strong>（<span class="jp">${sanitizeInlineHtmlForExport(correctText)}</span>）：${sanitizeInlineHtmlForExport(q.e)}</div></details></div>`;
          })
          .join('')}</div>`;
      },
    ).join('')}</div>`;
  };

  return `<!DOCTYPE html>
<html lang="zh-Hans">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${escapeHtml(doc.title)} — 和文精读社 V1.2 离线直出版</title>
<style>
@page{size:A4 portrait;margin:14mm 13mm}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif;background:#f7f5f0;color:#1c1917;margin:0;padding:0;font-size:${prefs.fontSize}px;line-height:1.65}
.sr-ctrl{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.topbar{position:sticky;top:0;z-index:20;background:rgba(255,255,255,0.96);border-bottom:1px solid #e5e0d8;backdrop-filter:blur(6px)}
.topbar-in{max-width:960px;margin:0 auto;padding:0 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;height:52px}
.brand{font-weight:700;font-size:1.05em;white-space:nowrap;color:#1c1917}
.tab-nav{display:flex;align-items:stretch;gap:8px;height:100%}
.tab-nav label{display:flex;align-items:center;padding:0 10px;font-size:0.88em;font-weight:500;color:#57534e;cursor:pointer;white-space:nowrap;border-bottom:2.5px solid transparent}
.print-btn{border:0;background:#1e3a8a;color:#fff;font-size:0.8em;font-weight:600;padding:6px 12px;border-radius:7px;cursor:pointer;white-space:nowrap}
main{max-width:${prefs.pageWidth};margin:0 auto;padding:18px 16px 48px}
.ctrl-bar{background:#fff;border:1px solid #e5e0d8;border-radius:10px;padding:10px 12px;margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.ctrl-group{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.chip{display:inline-flex;align-items:center;gap:4px;border:1px solid #d6cfc3;background:#faf8f4;color:#57534e;border-radius:7px;padding:5px 10px;font-size:0.8em;font-weight:500;cursor:pointer;user-select:none;white-space:nowrap}
.fs-btn{border:1px solid #d6cfc3;background:#faf8f4;color:#44403c;border-radius:7px;padding:5px 9px;font-size:0.8em;font-weight:600;cursor:pointer}
.v-search{border:1px solid #d6cfc3;background:#faf8f4;color:#1c1917;border-radius:7px;padding:5px 10px;font-size:16px;width:200px;max-width:100%}
@media(min-width:640px){.v-search{font-size:0.8em}}
.v-lvl-btn{border:1px solid #e5e0d8;background:#faf8f4;color:#57534e;border-radius:6px;padding:3px 8px;font-size:0.75em;cursor:pointer}
.v-lvl-btn.active{background:#1e3a8a;border-color:#1e3a8a;color:#fff;font-weight:600}
.doc-head{border-bottom:1px solid #d6cfc3;padding-bottom:14px;margin-bottom:16px}
.meta{color:#78716c;font-size:0.82em;margin:0 0 6px}
h1{font-size:1.5em;line-height:1.35;margin:4px 0 8px}
h2{background:#1e3a8a;color:#fff;padding:8px 14px;border-radius:8px;font-size:1.05em;margin:20px 0 10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h3{margin:4px 0 6px;font-size:1.05em}
.sec-title{font-size:1.12em}
.sub-block{margin-top:12px}
.sub-h{font-size:0.78em;color:#78716c;margin:0 0 6px;letter-spacing:0.04em}
.card{background:#fff;border:1px solid #e5e0d8;border-radius:10px;padding:14px 16px;margin-bottom:14px}
.facts{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:16px}
@media(min-width:640px){.facts{grid-template-columns:repeat(4,1fr)}}
.fact{background:#fff;border:1px solid #e5e0d8;border-radius:10px;padding:10px 12px}
.fact-v{font-weight:700;font-size:1.18em;color:#1c1917}
.fact-l{font-size:0.76em;color:#78716c;margin-top:2px}
.para{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:14px 0;border-bottom:1px solid #f0ece4}
.para:last-child{border-bottom:0}
.jp{font-family:"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif;line-height:2.05;margin:0}
.cn{color:#57534e;font-size:0.92em;line-height:1.9;margin:0}
.cn-sub{color:#57534e;font-size:0.9em;margin:0 0 12px;padding-bottom:10px;border-bottom:1px solid #e5e0d8}
@media(min-width:640px){
  .para{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:0}
  .para .jp{padding-right:22px}
  .para .cn{border-left:1px solid #d4cdc2;padding-left:22px}
}
.muted{color:#57534e}
.ws{white-space:nowrap}
ruby{ruby-position:over}
rt{font-size:0.56em;color:#78716c}
.fold{border-top:1px solid #e5e0d8;margin-top:10px;padding-top:6px}
.fold summary{cursor:pointer;font-weight:600;font-size:0.9em;color:#1e3a8a;padding:6px 0;list-style:none}
.fold summary::-webkit-details-marker{display:none}
.fold summary::before{content:"▾ ";display:inline-block}
.fold:not([open]) summary::before{content:"▸ "}
.sum-meta{font-weight:400;font-size:0.84em;color:#78716c;margin-left:6px}
.fold-body{padding-top:4px}
.tbl-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;font-size:0.88em;min-width:460px}
th,td{border-bottom:1px solid #e5e0d8;padding:6px 8px;text-align:left;vertical-align:top}
th{background:#f7f5f0;color:#57534e;font-weight:600;white-space:nowrap}
.lvl{display:inline-block;color:#fff;font-size:0.72em;font-weight:600;padding:2px 6px;border-radius:4px;line-height:1.2;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.box{background:#fffbeb;border:1px solid #e8d5a8;border-radius:8px;padding:8px 12px}
.g-item{padding:8px 0;border-bottom:1px dashed #e8d5a8}
.g-item:last-child{border-bottom:0}
.g-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;font-size:0.94em}
.g-num{display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;border-radius:999px;background:#b45309;color:#fff;font-size:0.72em;font-weight:700}
.g-ex{padding-left:25px;font-size:0.9em;margin-top:4px}
.cmp{margin-left:25px;margin-top:4px;background:#fff;border:1px solid #e5e0d8;border-radius:6px;padding:5px 8px;font-size:0.85em;color:#57534e}
.pitfall{background:#fff1f2;border:1px solid #f2ccd3;border-radius:8px;padding:10px 12px;margin-top:12px;font-size:0.88em}
.pitfall strong{color:#9f1239}
.pitfall ul{margin:6px 0 0;padding-left:20px}
.k-grid{display:grid;grid-template-columns:1fr;gap:14px;margin-bottom:14px}
@media(min-width:720px){.k-grid{grid-template-columns:1fr 1fr}}
.k-card{margin-bottom:0}
.k-head{border-bottom:1px solid #e5e0d8;padding-bottom:8px;margin-bottom:8px}
.k-cat{display:inline-block;background:#eff6ff;color:#1e3a8a;font-size:0.75em;font-weight:600;padding:2px 7px;border-radius:5px;margin-bottom:4px}
.k-card dl{margin:0}
.k-row{padding:6px 0;border-bottom:1px solid #f0ece4}
.k-row:last-child{border-bottom:0}
.k-row dt{font-size:0.78em;font-weight:600;color:#1e3a8a}
.k-row dd{margin:2px 0 0;font-size:0.88em;color:#1c1917}
.bank-switch{display:inline-flex;gap:4px;background:#ede9e0;padding:4px;border-radius:8px;margin-bottom:12px}
.bank-switch label{padding:6px 14px;font-size:0.85em;font-weight:500;color:#57534e;border-radius:6px;cursor:pointer;white-space:nowrap}
.q{padding:10px 0;border-bottom:1px solid #ece7dd}
.q:last-child{border-bottom:0}
.q-stem{font-size:0.95em;margin-bottom:6px}
.opts{display:grid;grid-template-columns:1fr;gap:6px;margin-bottom:8px}
@media(min-width:600px){.opts{grid-template-columns:1fr 1fr}}
.opt{border:1px solid #e5e0d8;background:#faf8f4;border-radius:7px;padding:6px 10px;font-size:0.9em}
.opt-n{font-weight:600;margin-right:4px}
.q-ans{background:#faf8f4;border:1px solid #e5e0d8;border-radius:7px;padding:6px 10px;font-size:0.85em}
.q-ans summary{cursor:pointer;color:#1e3a8a;font-weight:600}
.q-ans-body{margin-top:6px;padding-top:6px;border-top:1px solid #e5e0d8;color:#44403c}
.q-ans-body strong{color:#0f6b4b}
.footer{margin-top:20px;padding-top:12px;border-top:1px solid #d6cfc3;font-size:0.8em;color:#78716c}
/* Pure CSS zero-JS tab switching */
.tab-panel{display:none}
#wt-read:checked ~ .app .panel-read{display:block}
#wt-quiz:checked ~ .app .panel-quiz{display:block}
#wt-know:checked ~ .app .panel-know{display:block}
#wt-read:checked ~ .app .tab-nav label[for="wt-read"],
#wt-quiz:checked ~ .app .tab-nav label[for="wt-quiz"],
#wt-know:checked ~ .app .tab-nav label[for="wt-know"]{color:#1e3a8a;font-weight:700;border-bottom-color:#1e3a8a}
/* Pure CSS zero-JS quiz bank A/B switching */
.q-bank{display:none}
#wb-a:checked ~ .app .q-bank-a{display:block}
#wb-b:checked ~ .app .q-bank-b{display:block}
#wb-a:checked ~ .app .bank-switch label[for="wb-a"],
#wb-b:checked ~ .app .bank-switch label[for="wb-b"]{background:#fff;color:#1e3a8a;font-weight:700;box-shadow:0 1px 2px rgba(0,0,0,0.08)}
/* Pure CSS zero-JS ruby & Chinese translation toggles */
#opt-ruby:not(:checked) ~ .app rt,
#opt-ruby:not(:checked) ~ .app rp{display:none}
#opt-ruby:not(:checked) ~ .app .jp{line-height:1.75}
#opt-cn:not(:checked) ~ .app .cn-text{display:none}
#opt-cn:not(:checked) ~ .app .para{grid-template-columns:minmax(0,1fr)}
#opt-cn:not(:checked) ~ .app .para .jp{padding-right:0}
#opt-ruby:checked ~ .app label[for="opt-ruby"],
#opt-cn:checked ~ .app label[for="opt-cn"]{background:#eff6ff;border-color:#1e3a8a;color:#1e3a8a;font-weight:600}
@media print{
  body{background:#fff;font-size:9.2pt}
  .topbar,.ctrl-bar,.bank-switch,.print-btn{display:none!important}
  main{max-width:none;padding:0}
  .tab-panel,.q-bank{display:block!important}
  .pb{break-before:page;page-break-before:always}
  .card{border-color:#cbd5e1;break-inside:avoid-page}
  .para{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:0}
  .para .jp{padding-right:16px}
  .para .cn{border-left:1px solid #cbd5e1;padding-left:16px}
  table{min-width:0}
}
@media(max-width:600px){
  .topbar-in{flex-wrap:wrap;height:auto;padding:8px 12px 0}
  .print-btn{display:none}
  .tab-nav{width:100%;justify-content:space-around;border-top:1px solid #ece7dd;margin-top:6px}
  .tab-nav label{padding:9px 8px;flex:1;justify-content:center}
}
</style>
</head>
<body>
<input type="radio" name="wt" id="wt-read" class="sr-ctrl" checked>
<input type="radio" name="wt" id="wt-quiz" class="sr-ctrl">
<input type="radio" name="wt" id="wt-know" class="sr-ctrl">
<input type="checkbox" id="opt-ruby" class="sr-ctrl"${prefs.showRuby !== false ? ' checked' : ''}>
<input type="checkbox" id="opt-cn" class="sr-ctrl"${prefs.showCn !== false ? ' checked' : ''}>
<input type="radio" name="wb" id="wb-a" class="sr-ctrl" checked>
<input type="radio" name="wb" id="wb-b" class="sr-ctrl">

<div class="app">
  <header class="topbar">
    <div class="topbar-in">
      <div class="brand">和文精读社 · 和読ラボ</div>
      <nav class="tab-nav" aria-label="主标签页">
        <label for="wt-read">原文精读</label>
        <label for="wt-quiz">JLPT ${totalQuizCount}题自测</label>
        <label for="wt-know">知识速查</label>
      </nav>
      <button type="button" class="print-btn" onclick="window.print()">打印 A4</button>
    </div>
  </header>

  <main>
    <div class="ctrl-bar">
      <div class="ctrl-group">
        <label for="opt-ruby" class="chip">注音显隐</label>
        <label for="opt-cn" class="chip">译文显隐</label>
        <button type="button" class="fs-btn" id="btn-fs-dec">A-</button>
        <button type="button" class="fs-btn" id="btn-fs-inc">A+</button>
      </div>
      <div class="ctrl-group" id="vocab-filter-wrap">
        <input type="search" id="vocab-q" class="v-search" placeholder="检索内嵌生词 / 读音 / 释义">
        <button type="button" class="v-lvl-btn active" data-lvl="ALL">全部</button>
        <button type="button" class="v-lvl-btn" data-lvl="N5">N5</button>
        <button type="button" class="v-lvl-btn" data-lvl="N4">N4</button>
        <button type="button" class="v-lvl-btn" data-lvl="N3">N3</button>
        <button type="button" class="v-lvl-btn" data-lvl="N2">N2</button>
        <button type="button" class="v-lvl-btn" data-lvl="N1">N1</button>
        <button type="button" class="v-lvl-btn" data-lvl="惯用">惯用</button>
        <span class="meta" id="vocab-stat" style="margin:0 0 0 4px;"></span>
      </div>
    </div>

    <div class="tab-panel panel-read">
      <header class="doc-head">
        <p class="meta">${escapeHtml(doc.meta)}</p>
        <h1>${escapeHtml(doc.title)}</h1>
        <p class="muted" style="margin:0;">${escapeHtml(doc.intro)}</p>
      </header>
      ${factsHtml}
      ${sectionHtml}
    </div>

    <div class="tab-panel panel-quiz pb">
      <div class="bank-switch" role="tablist" aria-label="题库切换">
        <label for="wb-a">题库 A (${countA})</label>
        <label for="wb-b">题库 B (${countB})</label>
      </div>
      ${renderQuizBank('A')}
      ${renderQuizBank('B')}
    </div>

    <div class="tab-panel panel-know pb">
      <h2>知识速查｜年表・人物・核心术语与句型词汇</h2>
      ${factsHtml}
      ${knowledgeCardsHtml}
      ${patternsHtml}
      ${topVocabHtml}
    </div>

    <footer class="footer">和文精读社（和読ラボ）V1.2 零 JS 静态直出离线版${stats ? ` · 生成引擎：${escapeHtml(stats.model)} · 耗时 ${stats.elapsed}s` : ' · 内置示范精校 Demo'}</footer>
  </main>
</div>

<script>
(function () {
  try {
    var fs = ${Number(prefs.fontSize) || 15.5};
    try {
      var savedFs = parseFloat(window.localStorage.getItem('wadoku_offline_fs'));
      if (!isNaN(savedFs) && savedFs >= 12 && savedFs <= 22) {
        fs = savedFs;
        document.body.style.fontSize = fs + 'px';
      }
    } catch (e1) {}

    function setFontSize(next) {
      fs = Math.max(12, Math.min(22, next));
      document.body.style.fontSize = fs + 'px';
      try { window.localStorage.setItem('wadoku_offline_fs', String(fs)); } catch (e2) {}
    }
    var dec = document.getElementById('btn-fs-dec');
    var inc = document.getElementById('btn-fs-inc');
    if (dec) dec.onclick = function () { setFontSize(fs - 1); };
    if (inc) inc.onclick = function () { setFontSize(fs + 1); };

    var activeLvl = 'ALL';
    var qInput = document.getElementById('vocab-q');
    var statEl = document.getElementById('vocab-stat');
    var rows = document.getElementsByClassName('v-row');
    var lvlBtns = document.getElementsByClassName('v-lvl-btn');

    function applyFilter() {
      var q = qInput ? qInput.value.replace(/^\s+|\s+$/g, '').toLowerCase() : '';
      var matched = 0;
      var total = rows.length;
      for (var i = 0; i < total; i++) {
        var r = rows[i];
        var rl = String(r.getAttribute('data-lvl') || '');
        var rq = String(r.getAttribute('data-q') || '');
        var ok = true;
        if (activeLvl !== 'ALL') {
          if (activeLvl === '惯用') ok = rl.indexOf('惯') !== -1;
          else ok = rl.toUpperCase().indexOf(activeLvl) !== -1;
        }
        if (ok && q) ok = rq.indexOf(q) !== -1;
        r.style.display = ok ? '' : 'none';
        if (ok) matched++;
      }
      if (statEl && total > 0) {
        statEl.textContent = (q || activeLvl !== 'ALL') ? ('匹配 ' + matched + '/' + total + ' 词') : ('共 ' + total + ' 词');
      }
    }
    if (qInput) qInput.oninput = applyFilter;
    for (var j = 0; j < lvlBtns.length; j++) {
      lvlBtns[j].onclick = function () {
        activeLvl = this.getAttribute('data-lvl') || 'ALL';
        for (var k = 0; k < lvlBtns.length; k++) {
          lvlBtns[k].className = 'v-lvl-btn' + (lvlBtns[k] === this ? ' active' : '');
        }
        applyFilter();
      };
    }
    applyFilter();

    if (window.addEventListener) {
      window.addEventListener('beforeprint', function () {
        var ds = document.getElementsByTagName('details');
        for (var d = 0; d < ds.length; d++) ds[d].setAttribute('open', 'open');
      });
    }
  } catch (err) {}
})();
</script>
</body>
</html>`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = '';
  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(line);
      line = '';
      continue;
    }
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Generates a crisp, shareable PNG study card for a chapter using native Canvas 2D
 * (zero external CDN scripts, works offline and avoids Tailwind v4 oklch parsing failures).
 */
export function renderChapterCardPng(section: WadokuSection, meta: string): Promise<Blob> {
  const width = 1080;
  const pad = 72;
  const inner = width - pad * 2;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;

  const jpTitlePlain = stripRubyToPlainText(section.jpTitle, false);
  const leadCn = section.paragraphs[0] ? stripRubyToPlainText(section.paragraphs[0].cn, false) : '';
  const vocabList = section.vocab.slice(0, 6);
  const gramList = section.grammar.slice(0, 3);

  mctx.font = 'bold 42px "Noto Serif JP", "Noto Serif SC", serif';
  const titleLines = wrapCanvasText(mctx, jpTitlePlain, inner);

  mctx.font = '26px "Noto Sans SC", sans-serif';
  const cnTitleLines = wrapCanvasText(mctx, section.cnTitle, inner);

  mctx.font = '24px "Noto Sans SC", sans-serif';
  const summaryLines = wrapCanvasText(mctx, leadCn, inner).slice(0, 4);

  let yEst = 148 + titleLines.length * 58 + cnTitleLines.length * 38 + 36;
  if (summaryLines.length) yEst += summaryLines.length * 38 + 40;
  if (vocabList.length) yEst += 58 + Math.ceil(vocabList.length / 2) * 58 + 36;
  if (gramList.length) {
    yEst += 58;
    for (const g of gramList) {
      mctx.font = 'bold 23px "Noto Sans SC", sans-serif';
      const headLines = wrapCanvasText(mctx, `${g.level} · ${stripRubyToPlainText(g.head, false)}`, inner - 36);
      yEst += headLines.length * 34 + 34;
    }
    yEst += 20;
  }
  const height = Math.max(760, yEst + 120);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Archival paper background
  ctx.fillStyle = '#f7f5f0';
  ctx.fillRect(0, 0, width, height);

  // Inner white sheet
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = '#e5e0d8';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Top indigo rule
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(36, 36, width - 72, 10);

  let y = 96;
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 22px "Noto Sans SC", sans-serif';
  ctx.fillText(`和文精读社 · 和読ラボ  |  ${section.tag || '日语精读'}`, pad, y);

  y += 30;
  ctx.fillStyle = '#78716c';
  ctx.font = '20px "Noto Sans SC", sans-serif';
  ctx.fillText(section.subMeta || meta, pad, y);

  y += 58;
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 42px "Noto Serif JP", "Noto Serif SC", serif';
  for (const line of titleLines) {
    ctx.fillText(line, pad, y);
    y += 58;
  }

  ctx.fillStyle = '#57534e';
  ctx.font = '26px "Noto Sans SC", sans-serif';
  for (const line of cnTitleLines) {
    ctx.fillText(line, pad, y);
    y += 38;
  }

  y += 14;
  ctx.strokeStyle = '#e5e0d8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 40;

  if (summaryLines.length) {
    ctx.fillStyle = '#292524';
    ctx.font = '24px "Noto Sans SC", sans-serif';
    for (const line of summaryLines) {
      ctx.fillText(line, pad, y);
      y += 38;
    }
    y += 28;
  }

  if (vocabList.length) {
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 24px "Noto Sans SC", sans-serif';
    ctx.fillText('核心生词速记', pad, y);
    y += 30;

    const colW = (inner - 24) / 2;
    vocabList.forEach((v, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = pad + col * (colW + 24);
      const by = y + row * 58;
      ctx.fillStyle = '#f7f5f0';
      ctx.fillRect(bx, by, colW, 48);
      ctx.fillStyle = '#1c1917';
      ctx.font = 'bold 22px "Noto Sans JP", sans-serif';
      const wText = stripRubyToPlainText(v.word, false);
      ctx.fillText(`${wText} [${v.level}]`, bx + 14, by + 31);
      ctx.fillStyle = '#57534e';
      ctx.font = '20px "Noto Sans SC", sans-serif';
      const shortMean = v.meaning.length > 11 ? v.meaning.slice(0, 11) + '…' : v.meaning;
      ctx.fillText(shortMean, bx + colW - ctx.measureText(shortMean).width - 14, by + 31);
    });
    y += Math.ceil(vocabList.length / 2) * 58 + 38;
  }

  if (gramList.length) {
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 24px "Noto Sans SC", sans-serif';
    ctx.fillText('重点句型精讲', pad, y);
    y += 26;

    for (const g of gramList) {
      ctx.font = 'bold 23px "Noto Sans SC", sans-serif';
      const headLines = wrapCanvasText(ctx, `${g.level} · ${stripRubyToPlainText(g.head, false)}`, inner - 36);
      const boxH = headLines.length * 34 + 22;
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(pad, y, inner, boxH);
      ctx.strokeStyle = '#e8d5a8';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad, y, inner, boxH);
      ctx.fillStyle = '#451a03';
      let ly = y + 34;
      for (const line of headLines) {
        ctx.fillText(line, pad + 18, ly);
        ly += 34;
      }
      y += boxH + 14;
    }
  }

  // Footer
  ctx.fillStyle = '#78716c';
  ctx.font = '19px "Noto Sans SC", sans-serif';
  ctx.fillText('和文精读社｜和読ラボ · 手机端 / 电脑端 / A4 打印学习卡片', pad, height - 66);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('导出卡片图片失败'));
    }, 'image/png');
  });
}
