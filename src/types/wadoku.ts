export interface ParagraphItem {
  jp: string;
  cn: string;
}

export interface VocabItem {
  word: string;
  pos: string;
  level: string;
  meaning: string;
}

export interface GrammarItem {
  level: string;
  head: string;
  exJp: string;
  exCn: string;
  compare: string;
}

export interface WadokuSection {
  id: string;
  group: string;
  tag: string;
  subMeta: string;
  jpTitle: string;
  cnTitle: string;
  svgDiagram?: 'logistics' | 'heritage';
  paragraphs: ParagraphItem[];
  vocab: VocabItem[];
  grammar: GrammarItem[];
  pitfalls: string[];
}

export interface PatternItem {
  pat: string;
  level: string;
  usage: string;
  ex: string;
}

export interface TopVocabItem {
  word: string;
  level: string;
  meaning: string;
}

export interface KnowledgeCardItem {
  label: string;
  value: string;
}

export interface KnowledgeCard {
  category: string;
  title: string;
  items: KnowledgeCardItem[];
}

export interface WadokuDocument {
  meta: string;
  title: string;
  intro: string;
  facts: Array<[string, string]>;
  sections: WadokuSection[];
  patterns: PatternItem[];
  topVocab: TopVocabItem[];
  knowledge?: KnowledgeCard[];
}

export type QuizTypeKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type QuizFilterKey = QuizTypeKey | 'ALL';
export type QuizBankKey = 'A' | 'B' | 'C';

export interface QuizQuestion {
  q: string;
  o: string[];
  a: number;
  e: string;
}

export type QuizBank = Record<QuizTypeKey, QuizQuestion[]>;

export interface QuizData {
  A: QuizBank;
  B: QuizBank;
}

export interface AiUsage {
  input: number;
  output: number;
  total: number;
}

export interface AiStats {
  model: string;
  usage: AiUsage;
  elapsed: number;
  generatedAt: string;
}

export type PageWidthOption = '780px' | '980px' | '1240px';
export type ThemeMode = 'light' | 'dark' | 'auto';

export type MainTabKey = 'read' | 'quiz' | 'knowledge';

export interface DisplayPrefs {
  fontSize: number;
  pageWidth: PageWidthOption;
  theme: ThemeMode;
  showRuby: boolean;
  showCn: boolean;
}

export interface ServerHealth {
  ok: boolean;
  provider: 'gemini' | 'openai';
  model: string;
  configured: boolean;
  supportsPdf: boolean;
}

export type ApiProtocol = 'openai' | 'gemini' | 'anthropic';

export interface SavedApiConfig {
  id: string;
  name: string;
  proto: ApiProtocol;
  base: string;
  model: string;
  key: string;
}

