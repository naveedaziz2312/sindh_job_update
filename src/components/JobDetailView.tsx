import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Advertisement, Job } from '../shared/types';
import { NOT_ANNOUNCED, validateSafeHttpUrl } from '../shared/verificationRules';
import { apiFetch } from '../utils/api';
import { updatePageSeo } from '../utils/seo';

interface JobDetailViewProps {
  slug: string;
  savedJobIds: number[];
  onToggleSave: (jobId: number) => void;
  onBack: () => void;
  monetizationEnabled: boolean;
  advertisements: Advertisement[];
}

export function JobDetailView({
  slug,
  savedJobIds,
  onToggleSave,
  onBack,
  monetizationEnabled,
  advertisements,
}: JobDetailViewProps) {
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareNote, setShareNote] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Demanding money / EasyPaisa fee');
  const [reportEmail, setReportEmail] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportEvidence, setReportEvidence] = useState('');
  const [reportStatus, setReportStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [reportMessage, setReportMessage] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiFetch<{ job: Job }>(`/api/jobs/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setJob(res.job);
        updatePageSeo({
          title: `${res.job.title} – ${res.job.organization} | Sindh Jobs`,
          description: `${res.job.title} in ${res.job.district}, Sindh. Qualification: ${res.job.qualification}. Deadline: ${res.job.deadline}.`,
          canonicalPath: `/jobs/${res.job.slug}`,
          jobPosting: res.job,
        });
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load job details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share && job) {
        await navigator.share({
          title: `${job.title} – Sindh Jobs`,
          text: `${job.organization} (${job.district}) · Closing ${job.deadline}`,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fallback to clipboard copy
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareNote('Link copied to clipboard');
      setTimeout(() => setShareNote(''), 3000);
    } catch {
      setShareNote('Copy the URL from your browser address bar');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    setReportStatus('submitting');
    setReportMessage('');
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          jobId: job.id,
          jobTitle: job.title,
          reporterEmail: reportEmail,
          reason: reportReason,
          details: reportDetails,
          evidenceUrl: reportEvidence,
        }),
      });
      setReportStatus('sent');
      setReportMessage('Report submitted to our Anti-Fraud Investigation Team.');
      setReportDetails('');
      setReportEvidence('');
    } catch (err) {
      setReportStatus('error');
      setReportMessage(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-emerald-950" />
        <div className="mt-6 h-80 animate-pulse rounded-xl bg-slate-100 dark:bg-[#0D1712]" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Vacancy Not Available
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {error || 'This job advertisement could not be found.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white dark:bg-emerald-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Jobs
        </button>
      </div>
    );
  }

  const isSaved = savedJobIds.includes(job.id);
  const appUrlSafe = validateSafeHttpUrl(job.officialApplicationLink).valid;
  const sourceUrlSafe = validateSafeHttpUrl(job.originalSourceLink).valid;

  const detailRows: { label: string; value: string; mono?: boolean }[] = [
    { label: 'Job Title', value: job.title },
    { label: 'Department Name', value: job.department },
    { label: 'Organization Name', value: job.organization },
    { label: 'Job Location', value: `${job.location} (${job.district})` },
    { label: 'Number of Vacancies', value: job.vacancies, mono: true },
    { label: 'Required Qualification', value: job.qualification },
    { label: 'Required Experience', value: job.experience },
    { label: 'Age Requirements', value: job.ageLimit },
    { label: 'Application Start Date', value: job.startDate, mono: true },
    { label: 'Application Deadline', value: job.deadline, mono: true },
    { label: 'Salary', value: job.salary },
    { label: 'Official Advertisement', value: job.officialAdvertisement },
    { label: 'Verification Status', value: job.verificationStatus },
    { label: 'Last Verified Date', value: job.lastVerifiedDate, mono: true },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 hover:underline dark:text-emerald-400"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Job Listings
      </button>

      {/* Main Header Card */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-emerald-950/70 dark:bg-[#0D1712]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-emerald-950/60">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            {job.verificationStatus === 'Verified Official Source' ? (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-emerald-800 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Verified Official Source
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-amber-700 dark:text-amber-400">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                {job.verificationStatus}
              </span>
            )}
            <span aria-hidden="true" className="text-slate-300 dark:text-emerald-900">·</span>
            <span className="whitespace-nowrap text-slate-600 dark:text-slate-300">
              Last Verified: <span className="font-mono tabular-nums">{job.lastVerifiedDate}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSave(job.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:border-emerald-700 whitespace-nowrap shrink-0 dark:border-emerald-900 dark:text-slate-200"
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" />
                  Save Job
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:border-emerald-700 whitespace-nowrap shrink-0 dark:border-emerald-900 dark:text-slate-200"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>

            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Fake Ad
            </button>
          </div>
        </div>

        {shareNote && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {shareNote}
          </p>
        )}

        <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {job.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {job.organization} · {job.department} · {job.sector}
        </p>

        <p className="mt-5 text-base leading-relaxed text-slate-700 dark:text-slate-200">
          {job.summary}
        </p>

        {/* Primary Official Links */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {appUrlSafe ? (
            <a
              href={job.officialApplicationLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Official Application Portal
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex h-11 items-center rounded-lg border border-slate-200 px-4 text-xs font-medium text-slate-500 dark:border-emerald-900 dark:text-slate-400">
              Official Application Link: {NOT_ANNOUNCED}
            </span>
          )}

          {sourceUrlSafe && (
            <a
              href={job.originalSourceLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-emerald-900 dark:text-slate-200"
            >
              View Original Source
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Complete 17-Field Specification Grid */}
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-emerald-950/70">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Complete Vacancy Specification
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {detailRows.map((row) => (
              <div
                key={row.label}
                className="rounded-lg border border-slate-100 bg-slate-50/60 p-3.5 dark:border-emerald-950/50 dark:bg-[#09110D]"
              >
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {row.label}
                </dt>
                <dd
                  className={`mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 ${
                    row.mono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {row.value || NOT_ANNOUNCED}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Application Procedure */}
        <div className="mt-8 border-t border-slate-200 pt-6 dark:border-emerald-950/70">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            How to Apply (Official Instructions)
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {job.applicationProcedure}
          </p>
        </div>

        {/* Missing Details Transparency */}
        {job.missingDetails.length > 0 && (
          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-emerald-950 dark:bg-[#09110D] dark:text-slate-300">
            <strong className="text-slate-800 dark:text-slate-200">
              Transparency Note (Not Officially Announced):
            </strong>{' '}
            {job.missingDetails.join(' · ')}. Sindh Jobs never guesses or invents unpublished
            details.
          </div>
        )}

        {/* Anti-Fraud Notice */}
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800 dark:text-emerald-400" />
          <p className="leading-relaxed">
            <strong>Anti-Fraud Safeguard:</strong> Apply only through the official portal or
            testing agency listed above. Never pay any recruitment agent or transfer fees to personal
            EasyPaisa / JazzCash accounts. Automated AI checks assist our review, but always confirm
            challans on the official department website.
          </p>
        </div>
      </div>

      {/* Monetization / Sponsored Slot (strictly separated from verification) */}
      {monetizationEnabled && advertisements.length > 0 && (
        <aside
          aria-label="Sponsored advertisement"
          className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sponsored Partner Resource (Separate from Editorial Verification)
          </p>
          {advertisements.map((ad) => (
            <div key={ad.id} className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{ad.title}</h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {ad.sponsorName} · {ad.copy}
                </p>
              </div>
              {validateSafeHttpUrl(ad.targetUrl).valid && (
                <a
                  href={ad.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="inline-flex h-9 shrink-0 items-center rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:border-emerald-700 dark:border-emerald-900 dark:text-slate-200"
                >
                  Learn More
                </a>
              )}
            </div>
          ))}
        </aside>
      )}

      {/* Report Fake Advertisement Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-emerald-900 dark:bg-[#0D1712]">
            <div className="flex items-center justify-between">
              <h2 id="report-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Report Suspicious or Fake Advertisement
              </h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report dialog"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-emerald-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="report-reason" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Reason
                </label>
                <select
                  id="report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                >
                  <option>Demanding money / EasyPaisa fee</option>
                  <option>Broken or unofficial application link</option>
                  <option>Expired or cancelled circular</option>
                  <option>Impersonating Sindh Government department</option>
                  <option>Incorrect deadline or qualification</option>
                </select>
              </div>

              <div>
                <label htmlFor="report-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Your Email (Optional, for follow-up)
                </label>
                <input
                  id="report-email"
                  type="email"
                  value={reportEmail}
                  onChange={(e) => setReportEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="report-evidence" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Official Corrigendum or Evidence Link (Optional)
                </label>
                <input
                  id="report-evidence"
                  type="url"
                  value={reportEvidence}
                  onChange={(e) => setReportEvidence(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="report-details" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Details
                </label>
                <textarea
                  id="report-details"
                  required
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe what appears suspicious or inaccurate..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                />
              </div>

              {reportStatus === 'sent' && (
                <p className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  {reportMessage}
                </p>
              )}
              {reportStatus === 'error' && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{reportMessage}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:text-slate-200"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={reportStatus === 'submitting'}
                  className="h-10 rounded-lg bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {reportStatus === 'submitting' ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
