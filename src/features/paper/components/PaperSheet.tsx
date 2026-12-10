/** The whole A4 paper. Empty questions are left out and the numbers close up. */
import { Fragment } from 'react';
import { isEmptyContent } from '../../../core/domain/templates';
import type { Paper, Question, School, SchoolClass } from '../../../core/domain/types';
import { nep } from '../../../core/lib/nepali';
import { QuestionView } from './Render';

export const className = (c?: SchoolClass) => (c ? `${c.name}${c.section ? ` (${c.section})` : ''}` : '');

export function PaperSheet({ paper, school, klass, questions }: { paper: Paper; school?: School; klass?: SchoolClass; questions: Question[] }) {
  const written = questions.filter((q) => !isEmptyContent(q.content));
  const meta: [string, string][] = [
    ['', className(klass)],
    ['विषय', paper.subject],
    ['पूर्णाङ्क', nep(paper.full_marks)],
    ['उत्तीर्णाङ्क', nep(paper.pass_marks)],
    ['समय', nep(paper.time)],
  ];
  return (
    <div className="paper" lang="ne">
      <div className="paper-head">
        <div className="paper-school">{nep(school?.name ?? '')}</div>
        {school?.address && <div>{nep(school.address)}</div>}
        <div className="paper-exam">{nep(paper.exam_name)}</div>
      </div>
      <div className="paper-meta">
        {meta
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <span key={k}>
              {k && `${k}: `}
              {nep(v)}
            </span>
          ))}
      </div>
      {paper.instructions && <div className="paper-instructions">{nep(paper.instructions)}</div>}
      {written.map((q, i) => (
        <Fragment key={q.id}>
          {q.group_label && q.group_label !== written[i - 1]?.group_label && <div className="paper-group">समूह ‘{q.group_label}’</div>}
          <QuestionView content={q.content} number={i + 1} />
        </Fragment>
      ))}
      {written.length > 0 && <div className="paper-end">***</div>}
    </div>
  );
}
