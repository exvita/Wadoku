import { CheckCircle2, ChevronDown, RotateCcw, Shuffle } from 'lucide-react';
import type { QuizBank, QuizBankKey, QuizFilterKey, QuizTypeKey } from '../types/wadoku';
import { renderRubyText } from '../utils/safeRuby';
import { QUIZ_KEYS, QUIZ_TYPE_META } from '../utils/wadokuUtils';

interface QuizSectionProps {
  bankKey: QuizBankKey;
  typeFilter: QuizFilterKey;
  activeBank: QuizBank;
  bankCounts: Record<QuizBankKey, number>;
  userAnswers: Record<string, number>;
  isGraded: boolean;
  answerFoldOpen: boolean;
  onChangeBank: (bank: QuizBankKey) => void;
  onChangeType: (type: QuizFilterKey) => void;
  onReshuffleC: () => void;
  onSelectOption: (qKey: string, optionIdx: number) => void;
  onGrade: () => void;
  onReset: () => void;
  onToggleAnswerFold: (open: boolean) => void;
}

export function QuizSection({
  bankKey,
  typeFilter,
  activeBank,
  bankCounts,
  userAnswers,
  isGraded,
  answerFoldOpen,
  onChangeBank,
  onChangeType,
  onReshuffleC,
  onSelectOption,
  onGrade,
  onReset,
  onToggleAnswerFold,
}: QuizSectionProps) {
  const visibleTypes: QuizTypeKey[] = typeFilter === 'ALL' ? QUIZ_KEYS : [typeFilter];

  let viewTotal = 0;
  let viewCorrect = 0;
  let viewAnswered = 0;
  for (const t of visibleTypes) {
    (activeBank[t] || []).forEach((item, idx) => {
      viewTotal++;
      const key = `${bankKey}_${t}_${idx}`;
      if (userAnswers[key] !== undefined) {
        viewAnswered++;
        if (userAnswers[key] === item.a) viewCorrect++;
      }
    });
  }

  let fullCorrect = 0;
  let fullAnswered = 0;
  for (const t of QUIZ_KEYS) {
    (activeBank[t] || []).forEach((item, idx) => {
      const key = `${bankKey}_${t}_${idx}`;
      if (userAnswers[key] !== undefined) {
        fullAnswered++;
        if (userAnswers[key] === item.a) fullCorrect++;
      }
    });
  }

  const pct = viewTotal ? Math.round((viewCorrect / viewTotal) * 100) : 0;

  return (
    <section id="quizSection" className="print-break-before flex flex-col gap-3 scroll-mt-20">
      <h2 className="section-banner rounded-lg bg-[var(--accent)] px-4 py-2 text-[1.08em] font-semibold tracking-tight text-white">
        实战小练习｜JLPT 6 大题型（题库 {bankKey}）
      </h2>

      <div className="print-card flex flex-col gap-4 rounded-xl border border-[var(--line)] bg-[var(--sheet)] p-4 sm:p-6">
        <div className="space-y-1">
          <h3 className="font-editorial text-[1.08em] font-bold text-[var(--ink)]">
            A/B 双题库 + C 随机组卷
          </h3>
          <p className="text-[0.86em] text-[var(--ink-muted)]">
            点击选项作答后，按「自动批改打分」查看得分与错题解析；选择「随机 C」可反复从 A+B 题库中重新随机抽题。
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--line)] pb-3.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[var(--sheet-dim)] p-1">
            {([
              { key: 'A', label: `题库 A (${bankCounts.A})` },
              { key: 'B', label: `题库 B (${bankCounts.B})` },
              { key: 'C', label: `随机 C (${bankCounts.C})` },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeBank(tab.key)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  bankKey === tab.key
                    ? 'bg-[var(--sheet)] text-[var(--accent)] font-semibold shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {bankKey === 'C' && (
              <button
                type="button"
                onClick={onReshuffleC}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                重新随机
              </button>
            )}
            <button
              type="button"
              onClick={onGrade}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--positive)] px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              自动批改打分
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              清空重做
            </button>
          </div>
        </div>

        <div className="no-print flex flex-wrap gap-1.5">
          {QUIZ_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeType(key)}
              className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                typeFilter === key
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
              }`}
            >
              {QUIZ_TYPE_META[key].short} ({activeBank[key]?.length || 0})
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChangeType('ALL')}
            className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors tabular-nums ${
              typeFilter === 'ALL'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
            }`}
          >
            全部展开 ({bankCounts[bankKey]})
          </button>
        </div>

        {isGraded && (
          <div className="positive-panel rounded-lg border border-[var(--positive)]/35 bg-[var(--positive-soft)] px-4 py-3 text-[0.9em] leading-relaxed">
            <div className="font-semibold text-[var(--ink)] tabular-nums">
              批改结果（题库 {bankKey}）：当前视图答对 {viewCorrect} / {viewTotal} 题（得分 {pct} 分），已作答 {viewAnswered} 题
              {typeFilter !== 'ALL' && (
                <span className="font-normal text-[var(--ink-muted)]">
                  {' '}
                  · 整套累计已做 {fullAnswered} 题、答对 {fullCorrect} 题
                </span>
              )}
            </div>
            <p className="mt-1 mb-0 text-xs text-[var(--ink-muted)]">
              绿色标记正确答案，红色标记错选；下方已自动展开标准答案与解析。
            </p>
          </div>
        )}

        <div className="flex flex-col gap-5">
          {visibleTypes.map((typeKey) => {
            const list = activeBank[typeKey] || [];
            return (
              <div key={typeKey} className="flex flex-col gap-2.5">
                <h4 className="border-b border-[var(--line)] pb-1 text-[0.95em] font-semibold text-[var(--accent)]">
                  {QUIZ_TYPE_META[typeKey].full}
                </h4>
                {list.length === 0 && (
                  <p className="m-0 rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-3.5 py-3 text-xs text-[var(--ink-subtle)]">
                    当前题库暂未生成此类题型（部分轻量模型会跳过题型或未按规范出题），可重新生成或切换其他模型重试。
                  </p>
                )}
                {list.map((item, idx) => {
                  const qKey = `${bankKey}_${typeKey}_${idx}`;
                  const chosen = userAnswers[qKey];
                  return (
                    <div
                      key={qKey}
                      className="print-avoid-break rounded-lg border border-[var(--line)] bg-[var(--paper)] p-3.5"
                    >
                      <p className="jp-prose m-0 mb-2.5 text-[0.96em] text-[var(--ink)]">
                        <strong className="mr-1.5 font-semibold tabular-nums">{idx + 1}.</strong>
                        {renderRubyText(item.q)}
                      </p>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {(Array.isArray(item.o) ? item.o : []).map((opt, oi) => {
                          let stateCls =
                            'border-[var(--line-strong)] bg-[var(--sheet)] text-[var(--ink)] hover:border-[var(--accent)]';
                          if (isGraded) {
                            if (oi === item.a) {
                              stateCls =
                                'border-[var(--positive)] bg-[var(--positive-soft)] text-[var(--positive)] font-semibold';
                            } else if (chosen === oi) {
                              stateCls =
                                'border-[var(--vermilion)] bg-[var(--vermilion-soft)] text-[var(--vermilion)]';
                            }
                          } else if (chosen === oi) {
                            stateCls =
                              'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold';
                          }

                          return (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => onSelectOption(qKey, oi)}
                              disabled={isGraded}
                              className={`jp-prose min-h-[44px] rounded-lg border px-3 py-2 text-left text-[0.9em] leading-snug transition-colors disabled:cursor-default ${stateCls}`}
                            >
                              <span className="mr-1.5 tabular-nums font-medium">{oi + 1}.</span>
                              {renderRubyText(opt)}
                              {isGraded && oi === item.a && (
                                <span className="ml-1.5 text-xs font-sans">（正解）</span>
                              )}
                              {isGraded && chosen === oi && oi !== item.a && (
                                <span className="ml-1.5 text-xs font-sans">（误选）</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {isGraded && (
                        <div className="mt-2.5 rounded border border-[var(--line)] bg-[var(--sheet)] px-3 py-2 text-[0.85em] leading-relaxed text-[var(--ink-muted)]">
                          <strong className="font-semibold text-[var(--accent)]">
                            正解 {item.a + 1}：
                          </strong>
                          {renderRubyText(item.e)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <details
          className="study-fold border-t border-[var(--line)] pt-1"
          open={answerFoldOpen}
          onToggle={(e) => onToggleAnswerFold((e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary className="flex items-center justify-between py-2 text-[0.9em] font-semibold text-[var(--accent)] select-none">
            <span>查看当前题型标准答案与解析</span>
            <ChevronDown className="fold-chevron h-4 w-4 shrink-0" />
          </summary>
          <div className="study-fold-content space-y-3 pt-2 text-[0.86em] text-[var(--ink-muted)]">
            {visibleTypes.map((typeKey) => (
              <div key={typeKey} className="space-y-1">
                <div className="font-semibold text-[var(--ink)]">{QUIZ_TYPE_META[typeKey].full}</div>
                {(activeBank[typeKey] || []).map((item, idx) => (
                  <p key={idx} className="m-0 leading-relaxed">
                    <strong className="tabular-nums text-[var(--ink)]">{idx + 1}.</strong> 答案{' '}
                    <strong className="tabular-nums text-[var(--positive)]">{(Number(item.a) || 0) + 1}</strong>（
                    <span className="font-jp">{renderRubyText(Array.isArray(item.o) ? item.o[item.a] : '')}</span>）—{' '}
                    {renderRubyText(item.e)}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}
