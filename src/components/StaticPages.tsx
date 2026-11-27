import { CheckCircle2, ExternalLink, MessageCircle, Phone, Share2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { PORTAL_CONTACT, type Language } from '../shared/i18n';
import type { Job } from '../shared/types';
import { apiFetch } from '../utils/api';
import { JobCard } from './JobCard';

export function SavedJobsView({
  allJobs,
  savedJobIds,
  onToggleSave,
  onOpenJob,
  onBrowseJobs,
  language = 'en',
}: {
  allJobs: Job[];
  savedJobIds: number[];
  onToggleSave: (jobId: number) => void;
  onOpenJob: (slug: string) => void;
  onBrowseJobs: () => void;
  language?: Language;
}) {
  const savedJobs = allJobs.filter((j) => savedJobIds.includes(j.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-emerald-950/70">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Saved Jobs
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Bookmarked opportunities synced with our database for quick access before closing dates.
        </p>
      </div>

      {savedJobs.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-emerald-950/70 dark:bg-[#0D1712]">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No saved jobs yet
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Tap the bookmark icon on any verified vacancy to keep track of its application deadline.
          </p>
          <button
            type="button"
            onClick={onBrowseJobs}
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-600"
          >
            Browse Latest Jobs
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {savedJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isSaved={true}
              onToggleSave={onToggleSave}
              onOpenJob={onOpenJob}
              language={language}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function AboutView() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        About Sindh Jobs – Pakistan Jobs Portal
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
        Sindh Jobs is built to give citizens across every district of Sindh—from Karachi and
        Hyderabad to Sukkur, Larkana, Jacobabad, Kandhkot, Kashmore, Shikarpur, Khairpur, Ghotki,
        Dadu, Badin, and Thatta—as well as Federal, Punjab, KPK, and Balochistan applicants a
        reliable, scam-free platform to discover genuine employment.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]">
          <ShieldCheck className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            01. Daily 04:00 AM PKT Official Scan
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Every automated discovery at 04:00 AM PKT (Asia/Karachi) and manual submission enters an
            unpublished Verification Pending queue. Administrators verify the official circular and
            domain before publishing.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]">
          <ShieldCheck className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            02. Zero Fabricated Details
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            When an official advertisement omits salary, exact seat count, or experience, we display
            “Not officially announced” rather than guessing or padding vacancies.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactView({ contactEmail }: { contactEmail: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setFeedback('');
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setStatus('sent');
      setFeedback(res.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setFeedback(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        Contact &amp; Official Community Channels
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Reach our verification desk at <span className="font-mono">{contactEmail}</span> or connect
        directly via phone, WhatsApp, and Facebook below.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <a
          href={PORTAL_CONTACT.telHref}
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-700 dark:border-emerald-950/70 dark:bg-[#0D1712]"
        >
          <Phone className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Direct Helpline</p>
            <p className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {PORTAL_CONTACT.phoneDisplay}
            </p>
          </div>
        </a>

        <a
          href={PORTAL_CONTACT.whatsappQrUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-700 bg-emerald-800 p-4 text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-700"
        >
          <div className="flex items-center gap-3">
            <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs text-emerald-100">WhatsApp Link / QR</p>
              <p className="text-sm font-bold">Chat on WhatsApp</p>
            </div>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>

        <a
          href={PORTAL_CONTACT.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-700 dark:border-emerald-950/70 dark:bg-[#0D1712]"
        >
          <div className="flex items-center gap-3">
            <Share2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Facebook Page</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Sindh Jobs Official</p>
            </div>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </a>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Full Name
            </label>
            <input
              id="contact-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Email Address
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Subject
          </label>
          <input
            id="contact-subject"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
          />
        </div>

        <div>
          <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Message
          </label>
          <textarea
            id="contact-message"
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
          />
        </div>

        {status === 'sent' && (
          <p className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {feedback}
          </p>
        )}
        {status === 'error' && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{feedback}</p>
        )}

        <button
          type="submit"
          disabled={status === 'sending'}
          className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 dark:bg-emerald-600"
        >
          {status === 'sending' ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}

export function LegalView({ type }: { type: 'privacy' | 'terms' | 'disclaimer' }) {
  const title =
    type === 'privacy'
      ? 'Privacy Policy'
      : type === 'terms'
      ? 'Terms and Conditions'
      : 'Official Source Disclaimer';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        {title}
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {type === 'privacy' && (
          <>
            <p>
              Sindh Jobs collects only the information you explicitly provide when subscribing to
              district job alerts, submitting a contact inquiry, or reporting a suspicious
              advertisement.
            </p>
            <p>
              Saved jobs are stored locally in your browser. We do not sell personal email addresses
              to recruitment agencies or third-party marketers. Future Google AdSense integrations,
              when enabled by the administrator after approval, remain strictly separated from
              editorial verification.
            </p>
          </>
        )}
        {type === 'terms' && (
          <>
            <p>
              Sindh Jobs is an informational job discovery portal. Applicants must submit
              applications directly on the official portal of SPSC, STS / IBA Sukkur, Sindh Police,
              or the respective employer.
            </p>
            <p>
              Sindh Jobs never charges fees for employment, never conducts interviews, and never
              authorizes third-party agents to collect cash or mobile wallet deposits.
            </p>
          </>
        )}
        {type === 'disclaimer' && (
          <>
            <p>
              While Sindh Jobs verifies each listing against official government websites and
              authorized employer pages and uses automated AI fraud checks as an additional safety
              layer, AI fraud detection cannot guarantee every fraudulent external advertisement is
              detected.
            </p>
            <p>
              Job seekers should always confirm closing dates, challan instructions, and eligibility
              rules directly on the linked official source before submitting documents or fees.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
