import { AlertTriangle, Bookmark, BookmarkCheck, Clock, ShieldCheck } from 'lucide-react';
import { UI_COPY, type Language } from '../shared/i18n';
import type { Job } from '../shared/types';
import { daysUntilDeadline, NOT_ANNOUNCED } from '../shared/verificationRules';

interface JobCardProps {
  job: Job;
  isSaved: boolean;
  onToggleSave: (jobId: number) => void;
  onOpenJob: (slug: string) => void;
  language?: Language;
}

export function JobCard({ job, isSaved, onToggleSave, onOpenJob, language = 'en' }: JobCardProps) {
  const daysLeft = daysUntilDeadline(job.deadline);
  const isExpired = job.verificationStatus === 'Expired' || (daysLeft !== null && daysLeft < 0);
  const copy = UI_COPY[language].jobCard;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-700/60 dark:border-emerald-950/70 dark:bg-[#0D1712] dark:hover:border-emerald-600/60">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
            <a
              href={`/jobs/${job.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onOpenJob(job.slug);
              }}
              className="hover:text-emerald-800 dark:hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              {job.title}
            </a>
          </h3>

          <button
            type="button"
            onClick={() => onToggleSave(job.id)}
            aria-label={isSaved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-emerald-900 dark:text-slate-300 dark:hover:border-emerald-500"
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Unboxed inline metadata with typographic separators */}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-medium text-slate-800 dark:text-slate-200">{job.organization}</span>
          <span aria-hidden="true">·</span>
          <span>{job.province !== 'Sindh' ? job.province : job.district}</span>
          <span aria-hidden="true">·</span>
          <span>{job.sector}</span>
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {job.summary}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs dark:border-emerald-950/60">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">{copy.qualification}</dt>
            <dd className="mt-0.5 truncate font-medium text-slate-800 dark:text-slate-200" title={job.qualification}>
              {job.qualification}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">{copy.deadline}</dt>
            <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
              {job.deadline}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-emerald-950/60">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          {isExpired ? (
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.expiredLabel}
            </span>
          ) : job.verificationStatus === 'Verified Official Source' ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.verifiedLabel}
              {daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && (
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  · {daysLeft}d left
                </span>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {job.verificationStatus}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenJob(job.slug)}
          className="inline-flex h-9 items-center rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          {copy.viewDetails}
        </button>
      </div>

      {job.vacancies === NOT_ANNOUNCED ? null : (
        <div className="mt-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Vacancies: {job.vacancies}
        </div>
      )}
    </article>
  );
}
