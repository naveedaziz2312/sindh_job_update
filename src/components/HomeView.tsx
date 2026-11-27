import { ArrowRight, BookOpen, Building2, CheckCircle2, Globe2, MapPin, MessageCircle, Search, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { PORTAL_CONTACT, UI_COPY, type Language } from '../shared/i18n';
import type { Department, District, Job, JobProvince } from '../shared/types';
import { daysUntilDeadline, NOT_ANNOUNCED } from '../shared/verificationRules';
import { apiFetch } from '../utils/api';
import { JobCard } from './JobCard';

interface HomeViewProps {
  jobs: Job[];
  expiredJobs: Job[];
  departments: Department[];
  districts: District[];
  savedJobIds: number[];
  onToggleSave: (jobId: number) => void;
  onSearchNavigate: (query: string, district: string, category?: string, province?: string) => void;
  onNavigate: (path: string) => void;
  onOpenJob: (slug: string) => void;
  language?: Language;
}

const PROVINCE_CARDS: { key: JobProvince; label: string; labelUr: string; portal: string }[] = [
  { key: 'Sindh', label: 'Sindh Jobs', labelUr: 'سندھ جابز', portal: 'SPSC · STS · Police' },
  { key: 'Federal', label: 'Federal Govt', labelUr: 'وفاقی حکومت', portal: 'FPSC · Federal' },
  { key: 'Punjab', label: 'Punjab Jobs', labelUr: 'پنجاب جابز', portal: 'PPSC · Punjab' },
  { key: 'KPK', label: 'KPK Jobs', labelUr: 'خیبر پختونخوا', portal: 'KPPSC · KPK' },
  { key: 'Balochistan', label: 'Balochistan Jobs', labelUr: 'بلوچستان جابز', portal: 'BPSC · Balochistan' },
];

const GOV_CATEGORIES = [
  'SPSC',
  'STS / IBA Sukkur',
  'Education Department',
  'Health Department',
  'Sindh Police',
  'Banking & Finance',
  'Engineering',
  'Medical',
  'Teaching & University',
  'Internship & Fresh Graduates',
];

export function HomeView({
  jobs,
  expiredJobs,
  departments,
  districts,
  savedJobIds,
  onToggleSave,
  onSearchNavigate,
  onNavigate,
  onOpenJob,
  language = 'en',
}: HomeViewProps) {
  const copy = UI_COPY[language];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [activeTab, setActiveTab] = useState<'all' | 'Government' | 'Private'>('all');

  const [alertEmail, setAlertEmail] = useState('');
  const [alertDistrict, setAlertDistrict] = useState('Karachi');
  const [alertCategory, setAlertCategory] = useState('All');
  const [alertState, setAlertState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [alertMessage, setAlertMessage] = useState('');

  const [heroImgError, setHeroImgError] = useState(false);
  const [guideImg1Error, setGuideImg1Error] = useState(false);
  const [guideImg2Error, setGuideImg2Error] = useState(false);

  const filteredLatest = jobs
    .filter((j) => (activeTab === 'all' ? true : j.sector === activeTab))
    .slice(0, 6);

  const trendingJobs = jobs.filter((j) => j.isTrending).slice(0, 4);
  const upcomingDeadlines = [...jobs]
    .filter((j) => {
      const d = daysUntilDeadline(j.deadline);
      return d !== null && d >= 0;
    })
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 5);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchNavigate(searchQuery, selectedDistrict);
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertState('submitting');
    setAlertMessage('');
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({
          email: alertEmail,
          district: alertDistrict,
          category: alertCategory,
        }),
      });
      setAlertState('success');
      setAlertMessage(res.message);
      setAlertEmail('');
    } catch (err) {
      setAlertState('error');
      setAlertMessage(err instanceof Error ? err.message : 'Subscription failed.');
    }
  };

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-emerald-50/70 to-white dark:border-emerald-950/70 dark:from-[#0C1A13] dark:to-[#09110D]">
        <div className="mx-auto grid max-w-7xl items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-emerald-800 dark:text-emerald-400">
              {copy.hero.kicker}
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.15rem,4vw,3.35rem)] font-extrabold leading-[1.1] tracking-tight text-slate-900 text-balance dark:text-white">
              {copy.hero.title}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {copy.hero.desc}
            </p>

            {/* Primary Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="mt-8 grid gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-12 dark:border-emerald-900/70 dark:bg-[#101D16]"
            >
              <div className="sm:col-span-6">
                <label htmlFor="hero-search-input" className="sr-only">
                  Search job title, department, or keyword
                </label>
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="hero-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.hero.searchPlaceholder}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="hero-district-select" className="sr-only">
                  Filter by Sindh District
                </label>
                <select
                  id="hero-district-select"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                >
                  <option value="All">{copy.hero.allDistricts}</option>
                  {districts.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {copy.hero.searchBtn}
                </button>
              </div>
            </form>

            {/* Quick Contact & Alerts Strip */}
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <a
                href={PORTAL_CONTACT.whatsappQrUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-emerald-800 hover:underline dark:text-emerald-400"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.community.whatsappBtn}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={PORTAL_CONTACT.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="whitespace-nowrap font-semibold text-slate-700 hover:text-emerald-800 hover:underline dark:text-slate-300"
              >
                {copy.community.facebookLabel}
              </a>
              <span aria-hidden="true">·</span>
              <a
                href={PORTAL_CONTACT.telHref}
                className="whitespace-nowrap font-mono tabular-nums font-semibold text-slate-700 hover:text-emerald-800 dark:text-slate-300"
              >
                {PORTAL_CONTACT.phoneDisplay}
              </a>
            </div>

            {/* Adjacent Quantitative Trust Bar */}
            <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-200 pt-6 sm:gap-6 dark:border-emerald-950/70">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{copy.hero.activeVerified}</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-800 sm:text-2xl dark:text-emerald-400">
                  {jobs.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{copy.hero.sindhDistricts}</dt>
                <dd className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 sm:text-2xl dark:text-white">
                  {districts.filter((d) => d.division !== 'Provincial').length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{copy.hero.dailyUpdate}</dt>
                <dd className="mt-1 whitespace-nowrap font-mono text-sm font-semibold tabular-nums text-slate-900 sm:text-lg dark:text-white">
                  {copy.hero.dailyUpdateVal}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-emerald-950 dark:border-emerald-900/70">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_sindh_careers_1795763402922.jpg"
                  alt="Modern civic institutional building in Karachi, Sindh"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-gradient-to-br from-emerald-900 to-emerald-950 p-6 text-center text-white">
                  <ShieldCheck className="h-10 w-10 text-emerald-300" />
                  <p className="mt-3 font-display text-lg font-bold">Sindh Public &amp; Private Careers</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-5 text-white">
                <p className="text-xs font-medium text-emerald-200">
                  {copy.hero.gateTitle}
                </p>
                <p className="mt-1 text-sm font-medium leading-snug">
                  {copy.hero.gateDesc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Latest Verified Jobs + Regional Portals */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {/* Regional & Provincial Portals Strip */}
        <div className="mb-12 rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {copy.sections.provincesTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {copy.sections.provincesDesc}
              </p>
            </div>
            <Globe2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {PROVINCE_CARDS.map((prov) => (
              <button
                key={prov.key}
                type="button"
                onClick={() => onSearchNavigate('', 'All', 'All', prov.key)}
                className="flex min-h-[54px] flex-col justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-emerald-700 dark:border-emerald-900 dark:bg-[#09110D] dark:hover:border-emerald-500"
              >
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'ur' ? prov.labelUr : prov.label}
                </span>
                <span className="mt-0.5 text-[11px] font-mono text-emerald-800 dark:text-emerald-400">
                  {prov.portal}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {copy.sections.latestTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {copy.sections.latestDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#101D16]">
              {(['all', 'Government', 'Private'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === tab
                      ? 'bg-white text-emerald-800 shadow-sm dark:bg-emerald-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab === 'all'
                    ? copy.sections.allSectors
                    : tab === 'Government'
                    ? copy.sections.government
                    : copy.sections.private}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/jobs')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:border-emerald-700 whitespace-nowrap dark:border-emerald-900 dark:text-emerald-400"
            >
              {copy.sections.browseAll}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredLatest.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isSaved={savedJobIds.includes(job.id)}
              onToggleSave={onToggleSave}
              onOpenJob={onOpenJob}
              language={language}
            />
          ))}
        </div>
      </section>

      {/* 3. Government Job Categories & District-Wise Explorer */}
      <section className="border-y border-slate-200 bg-slate-50/70 dark:border-emerald-950/70 dark:bg-[#0B140F]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {copy.sections.categoriesTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {copy.sections.categoriesDesc}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {GOV_CATEGORIES.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => onSearchNavigate('', 'All', category)}
                    className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-emerald-950 dark:bg-[#0F1B15] dark:text-slate-200 dark:hover:border-emerald-500"
                  >
                    <span className="truncate">{category}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  </button>
                ))}
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onNavigate('/departments')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline dark:text-emerald-400"
                >
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  Explore {departments.length} Official Sindh Departments
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex items-end justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {copy.sections.districtsTitle}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {copy.sections.districtsDesc}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {districts.slice(0, 16).map((dist) => (
                  <button
                    key={dist.id}
                    type="button"
                    onClick={() => onSearchNavigate('', dist.name)}
                    className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-emerald-950 dark:bg-[#0F1B15] dark:text-slate-200 dark:hover:border-emerald-500"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span className="truncate">{dist.name}</span>
                    </span>
                    <span className="ml-2 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {dist.activeJobsCount ?? 0}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/departments')}
                  className="text-xs font-semibold text-emerald-800 hover:underline dark:text-emerald-400"
                >
                  View all {districts.length} Sindh districts and divisions →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Trending Vacancies, Upcoming Deadlines & Recently Expired */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Trending */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {copy.sections.trendingTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Most viewed verified announcements this week.
            </p>
            <ul className="mt-5 divide-y divide-slate-100 dark:divide-emerald-950/60">
              {trendingJobs.map((job) => (
                <li key={job.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onOpenJob(job.slug)}
                    className="w-full text-left group"
                  >
                    <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800 dark:text-slate-100 dark:group-hover:text-emerald-300">
                      {job.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {job.organization} ·{' '}
                      <span className="font-mono tabular-nums">{job.viewsCount} views</span>
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Upcoming Deadlines */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {copy.sections.deadlinesTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Apply before closing date via official portals.
            </p>
            <ul className="mt-5 divide-y divide-slate-100 dark:divide-emerald-950/60">
              {upcomingDeadlines.map((job) => {
                const days = daysUntilDeadline(job.deadline);
                return (
                  <li key={job.id} className="py-3 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onOpenJob(job.slug)}
                      className="flex w-full items-start justify-between gap-3 text-left group"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800 dark:text-slate-100 dark:group-hover:text-emerald-300">
                          {job.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {job.district} · Closes {job.deadline}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                        {days !== null ? `${days}d` : NOT_ANNOUNCED}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Recently Expired */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {copy.sections.expiredTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Automatically flagged at 04:00 AM PKT after closing date.
            </p>
            {expiredJobs.length === 0 ? (
              <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                No recently expired listings archived yet.
              </p>
            ) : (
              <ul className="mt-5 divide-y divide-slate-100 dark:divide-emerald-950/60">
                {expiredJobs.slice(0, 4).map((job) => (
                  <li key={job.id} className="py-3 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onOpenJob(job.slug)}
                      className="w-full text-left group"
                    >
                      <p className="text-sm font-semibold text-slate-700 group-hover:text-emerald-800 dark:text-slate-300 dark:group-hover:text-emerald-300">
                        {job.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {job.organization} · Closed{' '}
                        <span className="font-mono tabular-nums">{job.deadline}</span>
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 5. Career Guidance & Newsletter Subscription */}
      <section className="border-t border-slate-200 bg-slate-50/70 dark:border-emerald-950/70 dark:bg-[#0B140F]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Career Guidance */}
            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {copy.sections.guidanceTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Practical preparation and safety advice for Sindh &amp; Pakistan job seekers.
              </p>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <article className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-emerald-950/70 dark:bg-[#0D1712]">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-emerald-950">
                    {!guideImg1Error ? (
                      <img
                        src="/src/assets/images/sindh_public_services_1795763403434.jpg"
                        alt="Educators and graduates preparing for public service examinations"
                        referrerPolicy="no-referrer"
                        onError={() => setGuideImg1Error(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-emerald-700">
                        <BookOpen className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      01. How to Verify Genuine SPSC &amp; STS Challans
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      Always generate challan slips directly inside spsc.gos.pk or apply.sts.net.pk
                      and deposit only at authorized NBP/ABL branches. Never send fees to personal
                      mobile wallets.
                    </p>
                  </div>
                </article>

                <article className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-emerald-950/70 dark:bg-[#0D1712]">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-emerald-950">
                    {!guideImg2Error ? (
                      <img
                        src="/src/assets/images/sindh_engineering_tech_1795763404952.jpg"
                        alt="Engineers reviewing technical plans in a sunlit workspace"
                        referrerPolicy="no-referrer"
                        onError={() => setGuideImg2Error(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-emerald-700">
                        <ShieldCheck className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      02. Domicile, PRC &amp; Attested Document Checklist
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      Keep valid CNIC, Sindh Domicile, Form-D (PRC), HEC-verified transcripts, and
                      valid PEC/PMDC/PNC registrations ready before applying for district quota seats.
                    </p>
                  </div>
                </article>
              </div>
            </div>

            {/* Newsletter Subscription */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {copy.sections.alertsTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {copy.sections.alertsDesc}
                </p>

                <form onSubmit={handleNewsletterSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="newsletter-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Email Address
                    </label>
                    <input
                      id="newsletter-email"
                      type="email"
                      required
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="newsletter-district"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        District
                      </label>
                      <select
                        id="newsletter-district"
                        value={alertDistrict}
                        onChange={(e) => setAlertDistrict(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                      >
                        {districts.map((d) => (
                          <option key={d.id} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="newsletter-category"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Category
                      </label>
                      <select
                        id="newsletter-category"
                        value={alertCategory}
                        onChange={(e) => setAlertCategory(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                      >
                        <option value="All">All Categories</option>
                        {GOV_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={alertState === 'submitting'}
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    {alertState === 'submitting' ? 'Subscribing...' : copy.sections.subscribeBtn}
                  </button>

                  {alertState === 'success' && (
                    <p className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {alertMessage}
                    </p>
                  )}
                  {alertState === 'error' && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {alertMessage}
                    </p>
                  )}
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
