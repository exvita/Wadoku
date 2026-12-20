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

export const WADOKU_SKILL_MD = `# 和文精读社 · 和読ラボ（WadokuLab）日语精读分析 Skill
- 中文名：和文精读社｜日文名：和読ラボ
- 规则：
  1. 忠实核验原文数字、人名、地名与事实；全汉字用 <ruby>漢字<rt>かんじ</rt></ruby> 标注平假名。
  2. 逐段中日对照：日文段落 + 中文译文。
  3. 生词表严格「一词一行」，禁止用斜杠合并多个词；每个词标明唯一词性与 JLPT 等级（N4/N3/N2/N1/惯用）。
  4. 详细讲解逐条编号（1. 2. 3. ...），每个词汇或语法点独立成条，必配带注音例句与中文翻译，以及易混词/语法对比。
  5. 每组末尾如有考试或日常口语高频易错点，必须额外附「高频易错补充」列表。
  6. 基于文章语料生成 JLPT 6大题型（A汉字假名/B词汇填空/C近义替换/D单词用法/E语法填空/F4选排序★）× A/B 两套完全不同题库（每类5题，共60题）。`;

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

export function buildPrintableHtmlSnapshot(
  doc: WadokuDocument,
  quiz: QuizData,
  prefs: DisplayPrefs,
  stats: AiStats | null,
): string {
  const sectionHtml = doc.sections
    .map((sec, idx) => {
      const paras = sec.paragraphs
        .map(
          (p) =>
            `<p class="jp">${sanitizeInlineHtmlForExport(p.jp)}</p><p class="cn">${sanitizeInlineHtmlForExport(p.cn)}</p>`,
        )
        .join('');
      const vocab = sec.vocab.length
        ? `<table><thead><tr><th>词汇</th><th>词性</th><th>等级</th><th>释义</th></tr></thead><tbody>${sec.vocab
            .map(
              (v) =>
                `<tr><td class="jp">${sanitizeInlineHtmlForExport(v.word)}</td><td>${escapeHtml(v.pos)}</td><td>${escapeHtml(v.level)}</td><td>${escapeHtml(v.meaning)}</td></tr>`,
            )
            .join('')}</tbody></table>`
        : '';
      const grammar = sec.grammar.length
        ? `<div class="box">${sec.grammar
            .map(
              (g, gi) =>
                `<div class="g-item"><div><strong>${gi + 1}. [${escapeHtml(g.level)}] ${sanitizeInlineHtmlForExport(g.head)}</strong></div><div class="jp">${sanitizeInlineHtmlForExport(g.exJp)} <span>（${escapeHtml(g.exCn)}）</span></div><div class="cmp">易混对比：${sanitizeInlineHtmlForExport(g.compare)}</div></div>`,
            )
            .join('')}</div>`
        : '';
      const pitfalls = sec.pitfalls.length
        ? `<div class="pitfall"><strong>高频易错补充</strong><ul>${sec.pitfalls
            .map((p) => `<li>${sanitizeInlineHtmlForExport(p)}</li>`)
            .join('')}</ul></div>`
        : '';
      return `<section class="${idx > 0 ? 'pb' : ''}">${sec.group ? `<h2>${escapeHtml(sec.group)}</h2>` : ''}<div class="card"><div class="meta">${escapeHtml(sec.tag)} · ${escapeHtml(sec.subMeta)}</div><h3 class="jp">${sanitizeInlineHtmlForExport(sec.jpTitle)}</h3><p class="cn-sub">${escapeHtml(sec.cnTitle)}</p>${paras}${vocab}${grammar}${pitfalls}</div></section>`;
    })
    .join('');

  const quizHtml = (['A', 'B'] as const)
    .map((bankKey) => {
      const bank = quiz[bankKey];
      return `<section class="pb"><h2>实战题库 ${bankKey}（30 题）</h2>${QUIZ_KEYS.map((k) => {
        const items = bank?.[k] || [];
        return `<div class="card"><h3>${escapeHtml(QUIZ_TYPE_META[k].full)}</h3>${items
          .map(
            (q, i) =>
              `<div class="q"><div><strong>${i + 1}.</strong> ${sanitizeInlineHtmlForExport(q.q)}</div><div class="opts">${q.o
                .map((opt, oi) => `<span>${oi + 1}. ${sanitizeInlineHtmlForExport(opt)}</span>`)
                .join('')}</div><div class="ans">答案 ${q.a + 1}：${sanitizeInlineHtmlForExport(q.e)}</div></div>`,
          )
          .join('')}</div>`;
      }).join('')}</section>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="zh-Hans">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>${escapeHtml(doc.title)} — 和文精读社离线版</title>
<style>
@page{size:A4 portrait;margin:14mm 13mm}
body{font-family:"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif;background:#f7f5f0;color:#1c1917;margin:0;padding:24px 16px;font-size:${prefs.fontSize}px;line-height:1.65}
main{max-width:${prefs.pageWidth};margin:0 auto}
h1{font-size:1.5em;margin:4px 0 8px}
h2{background:#1e3a8a;color:#fff;padding:7px 12px;border-radius:6px;font-size:1.1em;margin:20px 0 10px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h3{margin:6px 0}
.card{background:#fff;border:1px solid #e5e0d8;border-radius:10px;padding:14px 16px;margin-bottom:14px}
.meta,.cn-sub{color:#57534e;font-size:0.88em;margin:0 0 8px}
.jp{font-family:"Noto Sans JP","Hiragino Kaku Gothic ProN",sans-serif;line-height:2.1;margin:8px 0 4px}
.cn{color:#57534e;font-size:0.92em;margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #eee}
ruby{ruby-position:over}rt{font-size:0.56em;color:#78716c}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:0.9em}
th,td{border-bottom:1px solid #e5e0d8;padding:6px 8px;text-align:left}
th{background:#f7f5f0}
.box{background:#fffbeb;border:1px solid #e8d5a8;border-radius:8px;padding:10px 12px;margin:10px 0}
.g-item{padding:6px 0;border-bottom:1px dashed #e8d5a8}.g-item:last-child{border-bottom:0}
.cmp{font-size:0.88em;color:#57534e;margin-top:2px}
.pitfall{background:#fff1f2;border:1px solid #f2ccd3;border-radius:8px;padding:10px 12px;font-size:0.9em}
.q{padding:8px 0;border-bottom:1px solid #eee}.opts{display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;margin:4px 0;font-size:0.92em}
.ans{font-size:0.85em;color:#0f6b4b;margin-top:2px}
@media print{body{background:#fff;padding:0;font-size:9.2pt}.pb{break-before:page;page-break-before:always}.card{border-color:#cbd5e1;break-inside:avoid-page}}
</style>
</head>
<body>
<main>
<header><p class="meta">${escapeHtml(doc.meta)}</p><h1>${escapeHtml(doc.title)}</h1><p>${escapeHtml(doc.intro)}</p></header>
${sectionHtml}
${quizHtml}
<footer class="meta" style="margin-top:18px;padding-top:10px;border-top:1px solid #e5e0d8;">和文精读社（和読ラボ）离线打印版${stats ? ` · 生成引擎：${escapeHtml(stats.model)} · 耗时 ${stats.elapsed}s` : ' · 内置示范精校 Demo'}</footer>
</main>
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
