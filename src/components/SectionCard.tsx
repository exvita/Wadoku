import { ChevronDown, Share2 } from 'lucide-react';
import type { WadokuSection } from '../types/wadoku';
import { renderRubyText } from '../utils/safeRuby';
import { getLevelStyle } from '../utils/wadokuUtils';
import { BilingualDiagram } from './BilingualDiagram';

interface SectionCardProps {
  section: WadokuSection;
  index: number;
  foldsOpen: boolean;
  onExportCard: (section: WadokuSection) => void;
}

export function SectionCard({ section, index, foldsOpen, onExportCard }: SectionCardProps) {
  const paragraphs = Array.isArray(section.paragraphs) ? section.paragraphs : [];
  const vocab = Array.isArray(section.vocab) ? section.vocab : [];
  const grammar = Array.isArray(section.grammar) ? section.grammar : [];
  const pitfalls = Array.isArray(section.pitfalls) ? section.pitfalls : [];
  const hasStudyNotes = vocab.length > 0 || grammar.length > 0 || pitfalls.length > 0;

  return (
    <section
      id={section.id || `sec-${index}`}
      className="flex flex-col gap-3 scroll-mt-20"
    >
      {section.group && (
        <h2
          className={`section-banner rounded-lg bg-[var(--accent)] px-4 py-2 text-[1.08em] font-semibold tracking-tight text-white ${
            index > 0 ? 'print-break-before mt-4 print:mt-0' : ''
          }`}
        >
          {section.group}
        </h2>
      )}

      <article className="print-card flex flex-col gap-4 rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-subtle)]">
              <span className="font-semibold text-[var(--accent)]">{section.tag || 'N3 精读'}</span>
              {section.subMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{section.subMeta}</span>
                </>
              )}
            </div>
            <h3 className="jp-prose font-jp-serif text-[1.12em] font-bold leading-snug text-[var(--ink)]">
              {renderRubyText(section.jpTitle)}
            </h3>
            {section.cnTitle && (
              <p className="text-[0.9em] text-[var(--ink-muted)]">{renderRubyText(section.cnTitle)}</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onExportCard(section)}
            className="no-print inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">导出卡片</span>
          </button>
        </div>

        {section.svgDiagram && <BilingualDiagram kind={section.svgDiagram} />}

        <div className="flex flex-col divide-y divide-[var(--line)]">
          {paragraphs.map((para, pi) => (
            <div key={pi} className={pi === 0 ? 'pb-3.5' : 'py-3.5 last:pb-0'}>
              <p className="jp-prose m-0 text-[1em] text-[var(--ink)]">
                {renderRubyText(para.jp)}
              </p>
              <p className="mt-1.5 mb-0 text-[0.9em] leading-relaxed text-[var(--ink-muted)]">
                {renderRubyText(para.cn)}
              </p>
            </div>
          ))}
        </div>

        {hasStudyNotes && (
          <details
            className="study-fold border-t border-[var(--line)] pt-1"
            open={foldsOpen}
          >
            <summary className="flex items-center justify-between py-2 text-[0.9em] font-semibold text-[var(--accent)] select-none">
              <span>
                生词表（一词一行）· 编号精讲与易错补充
                <span className="ml-2 text-xs font-normal text-[var(--ink-subtle)] tabular-nums">
                  {vocab.length} 词 · {grammar.length} 条讲解
                </span>
              </span>
              <ChevronDown className="fold-chevron h-4 w-4 shrink-0" />
            </summary>

            <div className="study-fold-content flex flex-col gap-5 pt-2 pb-1">
              {vocab.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold tracking-wider text-[var(--ink-subtle)]">
                    核心生词表
                  </h4>
                  {/* Mobile stacked layout */}
                  <div className="divide-y divide-[var(--line)] sm:hidden print:hidden">
                    {vocab.map((item, vi) => (
                      <div key={vi} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                            <span className="jp-prose text-[0.96em] font-semibold leading-snug text-[var(--ink)]">
                              {renderRubyText(item.word)}
                            </span>
                            <span className="text-[0.8em] text-[var(--ink-subtle)]">{item.pos}</span>
                          </div>
                          <span
                            className={`lvl-badge shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                              item.level,
                            )}`}
                          >
                            {item.level}
                          </span>
                        </div>
                        <p className="m-0 text-[0.86em] leading-relaxed text-[var(--ink-muted)]">
                          {renderRubyText(item.meaning)}
                        </p>
                      </div>
                    ))}
                  </div>
                  {/* Desktop & Print table layout */}
                  <div className="hidden overflow-x-auto sm:block print:block">
                    <table className="w-full border-collapse text-left text-[0.88em]">
                      <thead>
                        <tr className="border-b border-[var(--line-strong)] bg-[var(--paper)] text-[0.86em] text-[var(--ink-muted)]">
                          <th className="px-2.5 py-2 font-semibold whitespace-nowrap">词汇</th>
                          <th className="px-2.5 py-2 font-semibold whitespace-nowrap">词性</th>
                          <th className="px-2.5 py-2 font-semibold whitespace-nowrap">等级</th>
                          <th className="px-2.5 py-2 font-semibold">中文释义</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {vocab.map((item, vi) => (
                          <tr key={vi} className="align-middle">
                            <td className="jp-prose px-2.5 py-1.5 font-medium text-[var(--ink)] whitespace-nowrap">
                              {renderRubyText(item.word)}
                            </td>
                            <td className="px-2.5 py-1.5 whitespace-nowrap text-[var(--ink-muted)]">
                              {item.pos}
                            </td>
                            <td className="px-2.5 py-1.5 whitespace-nowrap">
                              <span
                                className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                                  item.level,
                                )}`}
                              >
                                {item.level}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-[var(--ink)]">
                              {renderRubyText(item.meaning)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {grammar.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold tracking-wider text-[var(--ink-subtle)]">
                    重点词汇与语法详解
                  </h4>
                  <div className="amber-panel divide-y divide-[var(--amber-line)] rounded-lg border border-[var(--amber-line)] bg-[var(--amber-soft)] px-3.5 py-2 sm:px-4">
                    {grammar.map((g, gi) => (
                      <div key={gi} className="print-avoid-break py-3 first:pt-1.5 last:pb-1.5">
                        <div className="flex flex-wrap items-baseline gap-2 text-[0.94em] font-semibold leading-relaxed text-[var(--ink)]">
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--amber)] text-[11px] font-bold text-white tabular-nums">
                            {gi + 1}
                          </span>
                          <span
                            className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                              g.level,
                            )}`}
                          >
                            {g.level}
                          </span>
                          <span className="font-jp">{renderRubyText(g.head)}</span>
                        </div>
                        {g.exJp && (
                          <p className="jp-prose mt-1.5 mb-0 pl-7 text-[0.92em] text-[var(--ink)]">
                            {renderRubyText(g.exJp)}
                            {g.exCn && (
                              <span className="ml-1 font-sans text-[0.92em] text-[var(--ink-muted)]">
                                （{renderRubyText(g.exCn)}）
                              </span>
                            )}
                          </p>
                        )}
                        {g.compare && (
                          <div className="mt-1.5 ml-7 rounded border border-[var(--line)] bg-[var(--sheet)] px-2.5 py-1.5 text-[0.86em] leading-relaxed text-[var(--ink-muted)]">
                            <strong className="font-semibold text-[var(--ink)]">易混对比：</strong>
                            {renderRubyText(g.compare)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pitfalls.length > 0 && (
                <div className="vermilion-panel print-avoid-break rounded-lg border border-[var(--vermilion-line)] bg-[var(--vermilion-soft)] px-3.5 py-3 text-[0.88em] leading-relaxed">
                  <div className="mb-1.5 font-semibold text-[var(--vermilion)]">
                    考试 / 日常口语高频易错补充
                  </div>
                  <ul className="m-0 list-disc space-y-1 pl-5 text-[var(--ink)]">
                    {pitfalls.map((note, ni) => (
                      <li key={ni}>{renderRubyText(note)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </details>
        )}
      </article>
    </section>
  );
}
