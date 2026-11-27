import { RotateCcw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language } from '../shared/i18n';
import type { Department, District, Job } from '../shared/types';
import { apiFetch } from '../utils/api';
import { JobCard } from './JobCard';

interface JobsDirectoryViewProps {
  initialSector?: string;
  initialQuery?: string;
  initialDistrict?: string;
  initialCategory?: string;
  initialProvince?: string;
  initialDepartment?: string;
  districts: District[];
  departments: Department[];
  savedJobIds: number[];
  onToggleSave: (jobId: number) => void;
  onOpenJob: (slug: string) => void;
  language?: Language;
}

const QUALIFICATIONS = ['All', 'Matric', 'Intermediate', 'Bachelor', 'Master', 'MBBS', 'Engineering', 'Nursing'];
const PROVINCES = ['All Pakistan', 'Sindh', 'Federal', 'Punjab', 'KPK', 'Balochistan'];

export function JobsDirectoryView({
  initialSector = 'All',
  initialQuery = '',
  initialDistrict = 'All',
  initialCategory = 'All',
  initialProvince = 'All Pakistan',
  initialDepartment = 'All',
  districts,
  departments,
  savedJobIds,
  onToggleSave,
  onOpenJob,
  language = 'en',
}: JobsDirectoryViewProps) {
  const [q, setQ] = useState(initialQuery);
  const [district, setDistrict] = useState(initialDistrict);
  const [province, setProvince] = useState(initialProvince);
  const [sector, setSector] = useState(initialSector);
  const [category, setCategory] = useState(initialCategory);
  const [department, setDepartment] = useState(initialDepartment);
  const [qualification, setQualification] = useState('All');
  const [deadline, setDeadline] = useState('All');
  const [status, setStatus] = useState<'active' | 'expired'>('active');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSector(initialSector);
  }, [initialSector]);

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setDistrict(initialDistrict);
  }, [initialDistrict]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setProvince(initialProvince || 'All Pakistan');
  }, [initialProvince]);

  useEffect(() => {
    setDepartment(initialDepartment || 'All');
  }, [initialDepartment]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (province && province !== 'All Pakistan') params.set('province', province);
    if (district !== 'All') params.set('district', district);
    if (sector !== 'All') params.set('sector', sector);
    if (category !== 'All') params.set('category', category);
    if (department !== 'All') params.set('department', department);
    if (qualification !== 'All') params.set('qualification', qualification);
    if (deadline !== 'All') params.set('deadline', deadline);
    if (status === 'expired') params.set('status', 'expired');

    apiFetch<{ jobs: Job[]; total: number }>(`/api/jobs?${params.toString()}`)
      .then((res) => {
        if (active) setJobs(res.jobs);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load jobs');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, province, district, sector, category, department, qualification, deadline, status]);

  const resetFilters = () => {
    setQ('');
    setProvince('All Pakistan');
    setDistrict('All');
    setSector('All');
    setCategory('All');
    setDepartment('All');
    setQualification('All');
    setDeadline('All');
    setStatus('active');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-emerald-950/70">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {sector === 'Government'
            ? 'Government Jobs (Sindh & Federal / Provinces)'
            : sector === 'Private'
            ? 'Private Sector & Banking Jobs'
            : 'Latest Verified Jobs – Sindh & Pakistan'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Filter official vacancies by province, Sindh district, department, qualification, and closing window.
        </p>
      </div>

      {/* Filter Panel */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="dir-search" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Keyword Search
            </label>
            <div className="relative mt-1 flex items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                id="dir-search"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Job title, SPSC, FPSC, STS..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dir-province" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Province / Region
            </label>
            <select
              id="dir-province"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            >
              {PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-district" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sindh District
            </label>
            <select
              id="dir-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            >
              <option value="All">All Sindh Districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-department" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Department
            </label>
            <select
              id="dir-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            >
              <option value="All">All Departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.name}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-qual" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Qualification
            </label>
            <select
              id="dir-qual"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            >
              {QUALIFICATIONS.map((qual) => (
                <option key={qual} value={qual}>
                  {qual === 'All' ? 'All Qualifications' : qual}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-sector" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sector
            </label>
            <select
              id="dir-sector"
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            >
              <option value="All">All Sectors</option>
              <option value="Government">Government</option>
              <option value="Semi-Government">Semi-Government</option>
              <option value="Private">Private</option>
              <option value="Internship">Internship</option>
            </select>
          </div>

          <div>
            <label htmlFor="dir-deadline" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Deadline Window
            </label>
            <select
              id="dir-deadline"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            >
              <option value="All">Any Closing Date</option>
              <option value="7days">Closing in 7 Days</option>
              <option value="14days">Closing in 14 Days</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="dir-status" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                id="dir-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'expired')}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
              >
                <option value="active">Active</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-700 hover:text-emerald-800 whitespace-nowrap dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <span className="font-mono tabular-nums">
          {loading ? 'Loading verified vacancies...' : `${jobs.length} matching vacancy listing(s)`}
        </span>
        <div className="flex items-center gap-3">
          {province !== 'All Pakistan' && (
            <span>
              Region: <strong className="text-emerald-800 dark:text-emerald-400">{province}</strong>
            </span>
          )}
          {category !== 'All' && (
            <span>
              Category: <strong className="text-emerald-800 dark:text-emerald-400">{category}</strong>
            </span>
          )}
        </div>
      </div>

      {/* States: Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-emerald-950/60 dark:bg-[#0D1712]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      ) : jobs.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-emerald-950/70 dark:bg-[#0D1712]">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No matching verified jobs found
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Try clearing one of your province, district, or qualification filters to view all active openings.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-600"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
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
      )}
    </div>
  );
}
