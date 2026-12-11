import { useTranslation } from 'react-i18next';
import { CheckCircle2, Circle, Disc } from 'lucide-react';
import { FILM_JOB_STAGES, type FilmJob, type FilmJobStage } from '../../types/domain';
import { formatDateTime } from '../../utils/format';

export interface FilmstripProgressRailProps {
  job: FilmJob;
}

/**
 * Renders the 8 backend-authoritative `FILM_JOB_STAGES` as a 35mm filmstrip contact rail.
 * Displays real recorded timestamps from `job.history` and never fabricates ETAs or steps.
 */
export function FilmstripProgressRail({ job }: FilmstripProgressRailProps) {
  const { t, i18n } = useTranslation(['workflow']);
  const activeIdx = FILM_JOB_STAGES.indexOf(job.stage);

  const recordedByStage = new Map<FilmJobStage, { createdAt: string; note?: string | null }>();
  for (const entry of job.history) {
    recordedByStage.set(entry.toStage, { createdAt: entry.createdAt, note: entry.note });
  }

  const latestEvent = job.history.length > 0 ? job.history[job.history.length - 1] : null;

  return (
    <div className="fl-filmstrip" data-testid={`filmstrip-rail-${job.id}`}>
      <div className="fl-filmstrip-sprockets" aria-hidden="true" />
      <ol className="fl-filmstrip-rail" aria-label={t('workflow:timelineTitle')}>
        {FILM_JOB_STAGES.map((stage, idx) => {
          const isCompleted = activeIdx >= 0 && idx < activeIdx;
          const isCurrent = idx === activeIdx;
          const state = isCompleted ? 'completed' : isCurrent ? 'current' : 'pending';
          const recorded = recordedByStage.get(stage);

          return (
            <li
              key={stage}
              className="fl-filmstrip-frame"
              data-state={state}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div className="fl-filmstrip-frame-top">
                <span className="fl-filmstrip-index">{String(idx + 1).padStart(2, '0')}A</span>
                <span className="fl-filmstrip-node" aria-hidden="true">
                  {isCompleted ? (
                    <CheckCircle2 size={15} />
                  ) : isCurrent ? (
                    <Disc size={15} />
                  ) : (
                    <Circle size={15} />
                  )}
                </span>
              </div>
              <span className="fl-filmstrip-label">{t(`workflow:stages.${stage}`)}</span>
              <span className="fl-filmstrip-meta">
                {recorded
                  ? formatDateTime(recorded.createdAt, i18n.language)
                  : t(`workflow:stageStates.${state}`)}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="fl-filmstrip-sprockets" aria-hidden="true" />
      {latestEvent && (
        <div className="fl-filmstrip-footnote">
          <span>{t(`workflow:stages.${latestEvent.toStage}`)}</span>
          <span>
            {formatDateTime(latestEvent.createdAt, i18n.language)}
            {latestEvent.note ? ` · ${latestEvent.note}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
