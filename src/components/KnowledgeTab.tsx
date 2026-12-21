import type { WadokuDocument } from '../types/wadoku';
import { renderRubyText } from '../utils/safeRuby';
import { getLevelStyle } from '../utils/wadokuUtils';

interface KnowledgeTabProps {
  doc: WadokuDocument;
}

export function KnowledgeTab({ doc }: KnowledgeTabProps) {
  const facts = Array.isArray(doc.facts) ? doc.facts : [];
  const patterns = Array.isArray(doc.patterns) ? doc.patterns : [];
  const topVocab = Array.isArray(doc.topVocab) ? doc.topVocab : [];
  const sections = Array.isArray(doc.sections) ? doc.sections : [];

  const cards =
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
              .map((note, idx) => ({
                label: `要点 ${idx + 1}`,
                value: note,
              })),
          },
        ].filter((c) => c.items.length > 0);

  return (
    <section id="knowledgeTab" className="print-break-before flex flex-col gap-4 scroll-mt-20">
      <h2 className="section-banner rounded-lg bg-[var(--accent)] px-4 py-2 text-[1.08em] font-semibold tracking-tight text-white">
        知识速查｜年表・人物・核心术语与句型词汇
      </h2>

      {facts.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {facts.slice(0, 4).map((fact, idx) => {
            const value = Array.isArray(fact) ? fact[0] : '';
            const label = Array.isArray(fact) ? fact[1] : '';
            return (
              <div
                key={idx}
                className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] px-4 py-3"
              >
                <div className="font-editorial text-[1.22em] font-bold text-[var(--ink)] tabular-nums">
                  {renderRubyText(value)}
                </div>
                <div className="mt-0.5 text-xs text-[var(--ink-subtle)]">
                  {renderRubyText(label)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cards.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {cards.map((card, idx) => (
            <article
              key={idx}
              className="print-card print-avoid-break flex flex-col gap-3 rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5"
            >
              <div className="space-y-1 border-b border-[var(--line)] pb-2.5">
                <span className="inline-block rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                  {card.category}
                </span>
                <h3 className="m-0 font-editorial text-[1em] font-bold text-[var(--ink)]">
                  {card.title}
                </h3>
              </div>

              <dl className="m-0 divide-y divide-[var(--line)]">
                {card.items.map((item, ii) => (
                  <div key={ii} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
                    <dt className="text-xs font-semibold text-[var(--accent)]">
                      {renderRubyText(item.label)}
                    </dt>
                    <dd className="m-0 text-[0.88em] leading-relaxed text-[var(--ink)]">
                      {renderRubyText(item.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      )}

      {patterns.length > 0 && (
        <div className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5">
          <h3 className="m-0 mb-3 font-editorial text-[1.02em] font-bold text-[var(--ink)]">
            高频句型汇总
          </h3>
          {/* Mobile stacked layout */}
          <div className="divide-y divide-[var(--line)] sm:hidden print:hidden">
            {patterns.map((p, idx) => (
              <div key={idx} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="jp-prose text-[0.98em] font-semibold leading-snug text-[var(--ink)]">
                    {renderRubyText(p.pat)}
                  </span>
                  <span
                    className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                      p.level,
                    )}`}
                  >
                    {p.level}
                  </span>
                  <span className="text-[0.82em] text-[var(--ink-muted)]">
                    {renderRubyText(p.usage)}
                  </span>
                </div>
                <p className="jp-prose m-0 text-[0.88em] leading-relaxed text-[var(--ink-muted)]">
                  {renderRubyText(p.ex)}
                </p>
              </div>
            ))}
          </div>
          {/* Desktop & Print table layout */}
          <div className="hidden overflow-x-auto sm:block print:block">
            <table className="w-full border-collapse text-left text-[0.88em]">
              <thead>
                <tr className="border-b border-[var(--line-strong)] bg-[var(--paper)] text-[0.86em] text-[var(--ink-muted)]">
                  <th className="px-2.5 py-2 font-semibold whitespace-nowrap">句型</th>
                  <th className="px-2.5 py-2 font-semibold whitespace-nowrap">等级</th>
                  <th className="px-2.5 py-2 font-semibold whitespace-nowrap">用法</th>
                  <th className="px-2.5 py-2 font-semibold">原文例句</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {patterns.map((p, idx) => (
                  <tr key={idx}>
                    <td className="jp-prose px-2.5 py-1.5 font-medium text-[var(--ink)] whitespace-nowrap">
                      {renderRubyText(p.pat)}
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">
                      <span
                        className={`lvl-badge inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                          p.level,
                        )}`}
                      >
                        {p.level}
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-[var(--ink-muted)] whitespace-nowrap">
                      {renderRubyText(p.usage)}
                    </td>
                    <td className="jp-prose px-2.5 py-1.5 text-[var(--ink)]">
                      {renderRubyText(p.ex)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {topVocab.length > 0 && (
        <div className="print-card rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-5">
          <h3 className="m-0 mb-3 font-editorial text-[1.02em] font-bold text-[var(--ink)]">
            高频新闻核心词速查（一词一行）
          </h3>
          {/* Mobile stacked layout */}
          <div className="divide-y divide-[var(--line)] sm:hidden print:hidden">
            {topVocab.map((item, idx) => (
              <div key={idx} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="shrink-0 text-xs text-[var(--ink-subtle)] tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="jp-prose text-[0.98em] font-semibold leading-snug text-[var(--ink)]">
                      {renderRubyText(item.word)}
                    </span>
                  </div>
                  <span
                    className={`lvl-badge shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ${getLevelStyle(
                      item.level,
                    )}`}
                  >
                    {item.level}
                  </span>
                </div>
                <p className="m-0 pl-5 text-[0.86em] leading-relaxed text-[var(--ink-muted)]">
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
                  <th className="w-10 px-2.5 py-2 font-semibold">#</th>
                  <th className="px-2.5 py-2 font-semibold whitespace-nowrap">词汇</th>
                  <th className="px-2.5 py-2 font-semibold whitespace-nowrap">等级</th>
                  <th className="px-2.5 py-2 font-semibold">释义与常见搭配</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {topVocab.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-2.5 py-1.5 text-[var(--ink-subtle)] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="jp-prose px-2.5 py-1.5 font-medium text-[var(--ink)] whitespace-nowrap">
                      {renderRubyText(item.word)}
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
    </section>
  );
}
