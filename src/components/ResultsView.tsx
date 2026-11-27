import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExamResult } from '../shared/types';
import { apiFetch } from '../utils/api';

export function ResultsView() {
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ results: ExamResult[] }>('/api/results')
      .then((res) => setResults(res.results))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-emerald-950/70">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Verified Test & Merit Results
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Direct official links to SPSC, STS / IBA Sukkur, Sindh Police, and Education merit lists.
        </p>
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1712]" />
          ))}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {results.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-emerald-950/70 dark:bg-[#0D1712]"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.verificationStatus}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {item.announcedDate}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {item.organization} · {item.category}
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{item.summary}</p>
              </div>
              <a
                href={item.officialResultLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-600"
              >
                Check Official Result
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
