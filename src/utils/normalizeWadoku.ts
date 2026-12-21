import type {
  AiStats,
  GrammarItem,
  KnowledgeCard,
  ParagraphItem,
  PatternItem,
  QuizBank,
  QuizData,
  QuizQuestion,
  TopVocabItem,
  VocabItem,
  WadokuDocument,
  WadokuSection,
} from '../types/wadoku';
import { DEMO_DOCUMENT, DEMO_QUIZ } from '../data/demoData';
import { QUIZ_KEYS } from './wadokuUtils';

function isRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

export function asText(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (isRecord(val)) {
    for (const key of ['text', 'jp', 'cn', 'value', 'content', 'word', 'meaning', 'title', 'name']) {
      if (typeof val[key] === 'string') return val[key] as string;
    }
  }
  return '';
}

function asArray<T = unknown>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

export function normalizeFacts(raw: unknown): Array<[string, string]> {
  const list = asArray(raw);
  const out: Array<[string, string]> = [];
  for (const item of list) {
    if (Array.isArray(item)) {
      const a = asText(item[0]).trim();
      const b = asText(item[1]).trim();
      if (a || b) out.push([a || '—', b]);
    } else if (isRecord(item)) {
      const a = asText(item.value ?? item.num ?? item.number ?? item.key ?? item.title ?? item[0]).trim();
      const b = asText(item.label ?? item.desc ?? item.description ?? item.text ?? item.note ?? item[1]).trim();
      if (a || b) out.push([a || '—', b]);
    } else if (typeof item === 'string' && item.trim()) {
      const parts = item.split(/[:：｜|]/);
      if (parts.length >= 2) {
        out.push([parts[0].trim(), parts.slice(1).join('：').trim()]);
      } else {
        out.push([item.trim(), '']);
      }
    }
  }
  return out;
}

export function normalizeSection(raw: unknown, index: number): WadokuSection {
  const obj = isRecord(raw) ? raw : {};

  const rawParagraphs =
    obj.paragraphs ?? obj.content ?? obj.body ?? obj.lines ?? obj.sentences ?? obj.text_pairs;
  const paragraphs: ParagraphItem[] = asArray(rawParagraphs)
    .map((p) => {
      if (typeof p === 'string') return { jp: p, cn: '' };
      if (!isRecord(p)) return null;
      return {
        jp: asText(p.jp ?? p.japanese ?? p.ja ?? p.text_jp ?? p.original ?? p.text),
        cn: asText(p.cn ?? p.chinese ?? p.zh ?? p.text_cn ?? p.translation ?? p.trans),
      };
    })
    .filter((p): p is ParagraphItem => Boolean(p && (p.jp || p.cn)));

  const rawVocab =
    obj.vocab ?? obj.vocabulary ?? obj.words ?? obj.vocab_list ?? obj.core_vocab ?? obj.new_words;
  const vocab: VocabItem[] = asArray(rawVocab)
    .map((v) => {
      if (!isRecord(v)) return null;
      return {
        word: asText(v.word ?? v.term ?? v.jp ?? v.kanji),
        pos: asText(v.pos ?? v.partOfSpeech ?? v.part_of_speech ?? v.type),
        level: asText(v.level ?? v.jlpt) || 'N3',
        meaning: asText(v.meaning ?? v.cn ?? v.def ?? v.definition ?? v.translation),
      };
    })
    .filter((v): v is VocabItem => Boolean(v && (v.word || v.meaning)));

  const rawGrammar =
    obj.grammar ??
    obj.grammar_notes ??
    obj.grammarPoints ??
    obj.grammar_points ??
    obj.notes ??
    obj.explanations;
  const grammar: GrammarItem[] = asArray(rawGrammar)
    .map((g) => {
      if (!isRecord(g)) return null;
      return {
        level: asText(g.level ?? g.jlpt) || 'N3',
        head: asText(g.head ?? g.title ?? g.point ?? g.pattern ?? g.name),
        exJp: asText(g.exJp ?? g.ex_jp ?? g.exampleJp ?? g.example_jp ?? g.ex ?? g.example),
        exCn: asText(g.exCn ?? g.ex_cn ?? g.exampleCn ?? g.example_cn ?? g.translation),
        compare: asText(g.compare ?? g.note ?? g.diff ?? g.comparison),
      };
    })
    .filter((g): g is GrammarItem => Boolean(g && (g.head || g.exJp || g.compare)));

  const rawPitfalls = obj.pitfalls ?? obj.common_mistakes ?? obj.mistakes ?? obj.tips;
  const pitfalls: string[] = asArray(rawPitfalls)
    .map((item) => asText(item).trim())
    .filter(Boolean);

  const svgDiagram =
    obj.svgDiagram === 'logistics' || obj.svgDiagram === 'heritage' ? obj.svgDiagram : undefined;

  return {
    id: asText(obj.id).trim() || `sec-${index + 1}`,
    group: asText(obj.group).trim(),
    tag: asText(obj.tag).trim() || 'N3 精读',
    subMeta: asText(obj.subMeta ?? obj.sub_meta).trim(),
    jpTitle: asText(obj.jpTitle ?? obj.jp_title ?? obj.titleJp ?? obj.title),
    cnTitle: asText(obj.cnTitle ?? obj.cn_title ?? obj.titleCn),
    svgDiagram,
    paragraphs,
    vocab,
    grammar,
    pitfalls,
  };
}

export function normalizeDocument(raw: unknown, fallback: WadokuDocument = DEMO_DOCUMENT): WadokuDocument {
  if (!isRecord(raw)) return fallback;

  const rawSections = raw.sections ?? raw.articles ?? raw.chapters ?? raw.pages;
  let sections = asArray(rawSections).map((s, idx) => normalizeSection(s, idx));

  // If the model returned paragraphs/vocab/grammar at top level without wrapping in sections
  const hasAnySectionContent = sections.some(
    (s) => s.paragraphs.length > 0 || s.vocab.length > 0 || s.grammar.length > 0,
  );
  if (
    !hasAnySectionContent &&
    (Array.isArray(raw.paragraphs) ||
      Array.isArray(raw.content) ||
      Array.isArray(raw.body) ||
      Array.isArray(raw.vocab) ||
      Array.isArray(raw.vocabulary) ||
      Array.isArray(raw.grammar))
  ) {
    sections = [normalizeSection(raw, 0)];
  }

  const rawPatterns = raw.patterns ?? raw.sentence_patterns;
  const patterns: PatternItem[] = asArray(rawPatterns)
    .map((p) => {
      if (!isRecord(p)) return null;
      return {
        pat: asText(p.pat ?? p.pattern ?? p.head ?? p.word),
        level: asText(p.level ?? p.jlpt) || 'N3',
        usage: asText(p.usage ?? p.meaning ?? p.cn),
        ex: asText(p.ex ?? p.example ?? p.exJp ?? p.ex_jp),
      };
    })
    .filter((p): p is PatternItem => Boolean(p && (p.pat || p.usage || p.ex)));

  const rawTopVocab = raw.topVocab ?? raw.top_vocab ?? raw.coreVocab ?? raw.key_vocab;
  const topVocab: TopVocabItem[] = asArray(rawTopVocab)
    .map((v) => {
      if (!isRecord(v)) return null;
      return {
        word: asText(v.word ?? v.term ?? v.jp),
        level: asText(v.level ?? v.jlpt) || 'N3',
        meaning: asText(v.meaning ?? v.cn ?? v.def ?? v.definition),
      };
    })
    .filter((v): v is TopVocabItem => Boolean(v && (v.word || v.meaning)));

  const rawKnowledge = raw.knowledge;
  const knowledge: KnowledgeCard[] = asArray(rawKnowledge)
    .map((card): KnowledgeCard | null => {
      if (!isRecord(card)) return null;
      const items = asArray(card.items)
        .map((it) => {
          if (!isRecord(it)) return null;
          const label = asText(it.label ?? it.key ?? it.title).trim();
          const value = asText(it.value ?? it.desc ?? it.text ?? it.content).trim();
          return label || value ? { label, value } : null;
        })
        .filter((it): it is { label: string; value: string } => Boolean(it));
      const title = asText(card.title).trim();
      const category = asText(card.category).trim() || '知识点';
      if (!title && items.length === 0) return null;
      return { category, title, items };
    })
    .filter((card): card is KnowledgeCard => Boolean(card));

  return {
    meta: asText(raw.meta),
    title: asText(raw.title).trim() || '日语精读学习稿',
    intro: asText(raw.intro),
    facts: normalizeFacts(raw.facts),
    sections,
    patterns,
    topVocab,
    ...(knowledge.length > 0 ? { knowledge } : {}),
  };
}

function emptyBank(): QuizBank {
  return { A: [], B: [], C: [], D: [], E: [], F: [] };
}

export function normalizeQuizBank(raw: unknown): QuizBank {
  const bank = emptyBank();
  if (!isRecord(raw)) return bank;

  for (const key of QUIZ_KEYS) {
    const list = asArray(raw[key] ?? raw[key.toLowerCase()]);
    bank[key] = list
      .map((item): QuizQuestion | null => {
        if (!isRecord(item)) return null;
        const q = asText(item.q ?? item.question ?? item.prompt);
        const options = asArray(item.o ?? item.options).map((opt) => asText(opt));
        if (!q || options.length === 0) return null;

        let ans = Number(item.a ?? item.answer);
        if (!Number.isFinite(ans) || ans < 0 || ans >= options.length) {
          ans = 0;
        }
        return {
          q,
          o: options,
          a: Math.floor(ans),
          e: asText(item.e ?? item.explanation ?? item.reason),
        };
      })
      .filter((q): q is QuizQuestion => Boolean(q));
  }
  return bank;
}

export function normalizeQuizData(raw: unknown, fallback: QuizData = DEMO_QUIZ): QuizData {
  if (!isRecord(raw)) return fallback;
  return {
    A: normalizeQuizBank(raw.A ?? raw.quizA),
    B: normalizeQuizBank(raw.B ?? raw.quizB),
  };
}

export function normalizeStats(raw: unknown): AiStats | null {
  if (!isRecord(raw)) return null;
  const usage = isRecord(raw.usage) ? raw.usage : {};
  return {
    model: asText(raw.model) || 'AI 引擎',
    usage: {
      input: Number(usage.input) || 0,
      output: Number(usage.output) || 0,
      total: Number(usage.total) || 0,
    },
    elapsed: Number(raw.elapsed) || 0,
    generatedAt: asText(raw.generatedAt) || new Date().toISOString(),
  };
}
