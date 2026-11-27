import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  FileSearch,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  AdminStats,
  Advertisement,
  AuditLog,
  AutomationLog,
  Department,
  District,
  Job,
  JobCategory,
  JobProvince,
  JobSector,
  JobSource,
  SiteSettings,
  UserReport,
} from '../shared/types';
import { NOT_ANNOUNCED } from '../shared/verificationRules';
import { apiFetch } from '../utils/api';

type AdminTab =
  | 'overview'
  | 'pending'
  | 'ai'
  | 'jobs'
  | 'automation'
  | 'reports'
  | 'settings';

interface AdminUser {
  sub: string;
  email: string;
  name: string;
  role: string;
}

interface AdminDashboardProps {
  onPublicDataChanged: () => void;
}

const CATEGORIES: JobCategory[] = [
  'Sindh Government',
  'Federal Government',
  'Punjab Government',
  'KPK Government',
  'Balochistan Government',
  'SPSC',
  'STS / IBA Sukkur',
  'Education Department',
  'Health Department',
  'Sindh Police',
  'Banking & Finance',
  'Teaching & University',
  'Engineering',
  'Medical',
  'Private Sector',
  'Internship & Fresh Graduates',
];

const SECTORS: JobSector[] = ['Government', 'Semi-Government', 'Private', 'Internship'];
const PROVINCES: JobProvince[] = ['Sindh', 'Federal', 'Punjab', 'KPK', 'Balochistan', 'All Pakistan'];

export function AdminDashboard({ onPublicDataChanged }: AdminDashboardProps) {
  // Token kept strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [bootstrap, setBootstrap] = useState<{
    hasEnvPasscode: boolean;
    hasClaimedAdmin: boolean;
    needsInitialClaim: boolean;
  } | null>(null);

  const [authEmail, setAuthEmail] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [autoLogs, setAutoLogs] = useState<AutomationLog[]>([]);
  const [sources, setSources] = useState<JobSource[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    keyCount: number;
    connected: boolean;
    model: string;
    message: string;
  } | null>(null);
  const [aiStatusTesting, setAiStatusTesting] = useState(false);
  const [pubHistory, setPubHistory] = useState<
    Array<{
      id: number;
      jobId: number;
      jobTitle: string;
      jobSlug: string;
      verifiedBy: string;
      status: string;
      isPublished: boolean;
      sourceUrl: string;
      notes: string;
      verifiedAt: string;
    }>
  >([]);

  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // AI Extractor state
  const [aiText, setAiText] = useState('');
  const [aiSourceUrl, setAiSourceUrl] = useState('');
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiRunning, setAiRunning] = useState(false);
  const [aiExtracted, setAiExtracted] = useState<Record<string, unknown> | null>(null);
  const [aiDuplicate, setAiDuplicate] = useState<{ isDuplicate: boolean; similarity: number } | null>(null);

  // Manual Job Creation / Edit state
  const [showJobForm, setShowJobForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [jobForm, setJobForm] = useState({
    title: '',
    department: '',
    organization: '',
    sector: 'Government' as JobSector,
    province: 'Sindh' as JobProvince,
    category: 'Sindh Government' as JobCategory,
    location: 'Karachi',
    district: 'Karachi',
    vacancies: '',
    qualification: '',
    experience: '',
    ageLimit: '',
    startDate: '',
    deadline: '',
    salary: '',
    applicationProcedure: '',
    officialAdvertisement: '',
    officialApplicationLink: '',
    originalSourceLink: '',
    summary: '',
    isTrending: false,
  });

  // Automation scan state
  const [scanBusy, setScanBusy] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceCat, setNewSourceCat] = useState('Sindh Government');

  // Settings / Taxonomy forms
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptDomain, setNewDeptDomain] = useState('');
  const [newDistName, setNewDistName] = useState('');
  const [newDistDiv, setNewDistDiv] = useState('Hyderabad');
  const [newResultTitle, setNewResultTitle] = useState('');
  const [newResultOrg, setNewResultOrg] = useState('');
  const [newResultLink, setNewResultLink] = useState('');

  useEffect(() => {
    apiFetch<{
      hasEnvPasscode: boolean;
      hasClaimedAdmin: boolean;
      needsInitialClaim: boolean;
    }>('/api/admin/bootstrap-status')
      .then(setBootstrap)
      .catch(() => {});
  }, []);

  const loadAllAdminData = useCallback(async (activeToken: string) => {
    try {
      const [statsRes, jobsRes, autoRes, repRes, auditRes, setRes, deptRes, distRes, aiRes, pubRes] =
        await Promise.all([
          apiFetch<AdminStats>('/api/admin/stats', { token: activeToken }),
          apiFetch<{ jobs: Job[] }>('/api/admin/jobs', { token: activeToken }),
          apiFetch<{ logs: AutomationLog[]; sources: JobSource[]; settings: SiteSettings }>(
            '/api/admin/automation',
            { token: activeToken }
          ),
          apiFetch<{ reports: UserReport[] }>('/api/admin/reports', { token: activeToken }),
          apiFetch<{ logs: AuditLog[] }>('/api/admin/audit-logs', { token: activeToken }),
          apiFetch<{ settings: SiteSettings; advertisements: Advertisement[] }>('/api/admin/settings', {
            token: activeToken,
          }),
          apiFetch<{ departments: Department[] }>('/api/departments'),
          apiFetch<{ districts: District[] }>('/api/districts'),
          apiFetch<{
            configured: boolean;
            keyCount: number;
            connected: boolean;
            model: string;
            message: string;
          }>('/api/admin/ai/status', { token: activeToken }),
          apiFetch<{
            history: Array<{
              id: number;
              jobId: number;
              jobTitle: string;
              jobSlug: string;
              verifiedBy: string;
              status: string;
              isPublished: boolean;
              sourceUrl: string;
              notes: string;
              verifiedAt: string;
            }>;
          }>('/api/admin/publishing-history', { token: activeToken }),
        ]);
      setStats(statsRes);
      setJobs(jobsRes.jobs);
      setAutoLogs(autoRes.logs);
      setSources(autoRes.sources);
      setReports(repRes.reports);
      setAuditLogs(auditRes.logs);
      setSettings(setRes.settings);
      setAds(setRes.advertisements);
      setDepartments(deptRes.departments);
      setDistricts(distRes.districts);
      setAiStatus(aiRes);
      setPubHistory(pubRes.history);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadAllAdminData(token);
    }
  }, [token, loadAllAdminData]);

  const notify = (msg: string) => {
    setActionError('');
    setActionNotice(msg);
    setTimeout(() => setActionNotice(''), 5000);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const endpoint = bootstrap?.needsInitialClaim ? '/api/admin/claim' : '/api/admin/login';
      const payload = bootstrap?.needsInitialClaim
        ? { email: authEmail, name: authName, password: authPassword }
        : { email: authEmail, password: authPassword };
      const res = await apiFetch<{ token: string; admin: AdminUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(res.token);
      setAdminUser(res.admin);
      setAuthPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyDecision = async (
    jobId: number,
    decision: 'Verified Official Source' | 'Suspicious – Rejected' | 'Verification Pending' | 'Expired',
    isPublished?: boolean
  ) => {
    if (!token) return;
    try {
      await apiFetch(`/api/admin/jobs/${jobId}/verify`, {
        method: 'POST',
        token,
        body: JSON.stringify({ decision, isPublished }),
      });
      await loadAllAdminData(token);
      onPublicDataChanged();
      notify(`Updated job #${jobId} to "${decision}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  const handleDeleteJob = async (jobId: number) => {
    if (!token) return;
    try {
      await apiFetch(`/api/admin/jobs/${jobId}`, { method: 'DELETE', token });
      await loadAllAdminData(token);
      onPublicDataChanged();
      notify(`Deleted job #${jobId}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleRunAiExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setAiRunning(true);
    setActionError('');
    try {
      const fd = new FormData();
      fd.append('text', aiText);
      if (aiSourceUrl.trim()) fd.append('sourceUrl', aiSourceUrl.trim());
      if (aiFile) fd.append('file', aiFile);

      const res = await apiFetch<{
        extracted: Record<string, unknown>;
        duplicateCheck: { isDuplicate: boolean; similarity: number };
      }>('/api/admin/ai/extract', {
        method: 'POST',
        token,
        body: fd,
      });
      setAiExtracted(res.extracted);
      setAiDuplicate(res.duplicateCheck);
      notify('Gemini AI extraction and fraud analysis complete.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'AI extraction failed.');
    } finally {
      setAiRunning(false);
    }
  };

  const handleSaveAiToPending = async () => {
    if (!token || !aiExtracted) return;
    try {
      await apiFetch('/api/admin/jobs', {
        method: 'POST',
        token,
        body: JSON.stringify({
          ...aiExtracted,
          verificationStatus: 'Verification Pending',
          isPublished: false,
          allowDuplicate: true,
        }),
      });
      await loadAllAdminData(token);
      setAiExtracted(null);
      setAiText('');
      setAiFile(null);
      setActiveTab('pending');
      notify('Extracted vacancy queued in Admin Pending Approval.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not queue extracted job.');
    }
  };

  const handleSaveJobForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      if (editingJobId) {
        await apiFetch(`/api/admin/jobs/${editingJobId}`, {
          method: 'PUT',
          token,
          body: JSON.stringify(jobForm),
        });
        notify(`Updated job #${editingJobId}.`);
      } else {
        await apiFetch('/api/admin/jobs', {
          method: 'POST',
          token,
          body: JSON.stringify({
            ...jobForm,
            verificationStatus: 'Verification Pending',
            isPublished: false,
          }),
        });
        notify('New job saved to Verification Pending queue.');
      }
      setShowJobForm(false);
      setEditingJobId(null);
      await loadAllAdminData(token);
      onPublicDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save job.');
    }
  };

  const handleManualScan = async (mode: 'manual' | 'retry') => {
    if (!token) return;
    setScanBusy(true);
    setActionError('');
    try {
      const res = await apiFetch<{ ok: boolean; log: AutomationLog }>('/api/admin/automation/run', {
        method: 'POST',
        token,
        body: JSON.stringify({ mode }),
      });
      await loadAllAdminData(token);
      onPublicDataChanged();
      notify(
        `Automation scan finished (${res.log.status}): ${res.log.savedPending} queued pending, ${res.log.expiredMarked} marked expired.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Automation scan failed.');
    } finally {
      setScanBusy(false);
    }
  };

  const handleToggleAutomation = async (enabled: boolean) => {
    if (!token) return;
    await apiFetch('/api/admin/automation/toggle', {
      method: 'POST',
      token,
      body: JSON.stringify({ enabled }),
    });
    await loadAllAdminData(token);
    notify(`Daily 04:00 AM PKT automation turned ${enabled ? 'ON' : 'OFF'}.`);
  };

  const handleTestAiConnection = async () => {
    if (!token) return;
    setAiStatusTesting(true);
    setActionError('');
    try {
      const res = await apiFetch<{
        configured: boolean;
        keyCount: number;
        connected: boolean;
        model: string;
        message: string;
      }>('/api/admin/ai/status?live=1', { token });
      setAiStatus(res);
      notify(res.message);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to verify Gemini API status.');
    } finally {
      setAiStatusTesting(false);
    }
  };

  const handleUpdateReport = async (
    id: number,
    status: UserReport['status'],
    rejectRelatedJob = false
  ) => {
    if (!token) return;
    await apiFetch(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({
        status,
        adminNotes: `Reviewed by ${adminUser?.email || 'admin'}`,
        rejectRelatedJob,
      }),
    });
    await loadAllAdminData(token);
    onPublicDataChanged();
    notify(`Report #${id} marked as ${status}.`);
  };

  const handleDownloadBackup = async () => {
    if (!token) return;
    const res = await fetch('/api/admin/backup', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sindh-jobs-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!token || !adminUser) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-emerald-950/70 dark:bg-[#0D1712]">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Protected Admin Access
            </span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {bootstrap?.needsInitialClaim
              ? 'Claim Administrator Account'
              : 'Administrator Sign In'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {bootstrap?.needsInitialClaim
              ? 'First-run setup: create your protected administrator password to manage approvals, AI scanning, and security logs.'
              : 'Sign in with your administrator email and password or configured server passcode.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {(bootstrap?.needsInitialClaim || !bootstrap?.hasEnvPasscode) && (
              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Administrator Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required={Boolean(bootstrap?.needsInitialClaim)}
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="admin@sindhjobs.pk"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                />
              </div>
            )}

            {bootstrap?.needsInitialClaim && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Full Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Chief Editor"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {bootstrap?.hasEnvPasscode ? 'Admin Passcode / Password' : 'Password (min 8 chars)'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
              />
            </div>

            {authError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 dark:bg-emerald-600"
            >
              {authLoading
                ? 'Verifying...'
                : bootstrap?.needsInitialClaim
                ? 'Create Admin & Enter Dashboard'
                : 'Sign In to Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const pendingJobs = jobs.filter((j) => j.verificationStatus === 'Verification Pending');
  const maxDailyViews = Math.max(1, ...(stats?.dailyTraffic.map((d) => d.views) || [1]));

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'pending', label: 'Pending Approvals', count: pendingJobs.length },
    { id: 'ai', label: 'AI Ad Extractor' },
    { id: 'jobs', label: 'Manage Jobs', count: jobs.length },
    { id: 'automation', label: 'Automation & Sources' },
    { id: 'reports', label: 'Reports & Audit Log', count: stats?.openReports },
    { id: 'settings', label: 'SEO, Taxonomy & Ads' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-emerald-950/70">
        <div>
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
            Sindh Jobs / Administration · {adminUser.name} ({adminUser.role})
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Verification & Automation Control Center
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setToken(null);
            setAdminUser(null);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:border-red-500 hover:text-red-700 dark:border-emerald-900 dark:text-slate-200"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      {actionNotice && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {actionNotice}
        </div>
      )}
      {actionError && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {actionError}
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <nav aria-label="Admin sections" className="flex flex-wrap gap-1.5 lg:flex-col">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex min-h-[42px] items-center justify-between rounded-lg px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                  activeTab === t.id
                    ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-700 dark:border-emerald-950 dark:bg-[#0D1712] dark:text-slate-200'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="ml-2 font-mono tabular-nums opacity-85">{t.count}</span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9">
          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Total Jobs', value: stats.totalJobs },
                  { label: 'Verified Live', value: stats.verifiedJobs },
                  { label: 'Pending Approval', value: stats.pendingJobs },
                  { label: 'Rejected Fake', value: stats.rejectedJobs },
                  { label: 'Expired Jobs', value: stats.expiredJobs },
                  { label: 'Open Reports', value: stats.openReports },
                  { label: 'Subscribers', value: stats.newsletterCount },
                  { label: 'Total Views', value: stats.totalViews },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-emerald-950/70 dark:bg-[#0D1712]"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {/* Traffic Analytics */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Website Traffic Analytics (Daily Views)
                  </h2>
                  <div className="mt-5 flex h-36 items-end gap-2">
                    {stats.dailyTraffic.map((d) => (
                      <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                          {d.views}
                        </span>
                        <div
                          className="w-full rounded-t bg-emerald-700 dark:bg-emerald-500"
                          style={{ height: `${Math.max(8, (d.views / maxDailyViews) * 90)}px` }}
                          title={`${d.date}: ${d.views} views`}
                        />
                        <span className="font-mono text-[10px] text-slate-400">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Daily Automation & API Status */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Daily Automation Status (04:00 AM PKT)
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Scheduler:{' '}
                    <strong className={stats.automationEnabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700'}>
                      {stats.automationEnabled ? 'Active (04:00 AM Asia/Karachi)' : 'Paused'}
                    </strong>
                  </p>
                  {aiStatus && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs dark:border-emerald-950/60 dark:bg-[#09110D]">
                      <div className="flex items-center gap-2">
                        <Wifi
                          className={`h-3.5 w-3.5 shrink-0 ${
                            aiStatus.connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-slate-700 dark:text-slate-200">
                          Gemini AI ({aiStatus.model}):{' '}
                          <strong>{aiStatus.connected ? 'Ready' : 'Issue'}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={aiStatusTesting}
                        onClick={handleTestAiConnection}
                        className="font-semibold text-emerald-800 underline hover:no-underline disabled:opacity-50 dark:text-emerald-400"
                      >
                        {aiStatusTesting ? 'Testing...' : 'Test API'}
                      </button>
                    </div>
                  )}
                  {stats.lastRun ? (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-[#09110D] dark:text-slate-300">
                      <p>
                        Last Run: <span className="font-mono">{stats.lastRun.startedAt.slice(0, 16).replace('T', ' ')}</span> · Status:{' '}
                        <strong>{stats.lastRun.status}</strong>
                      </p>
                      <p className="mt-1">{stats.lastRun.details}</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">No scans recorded yet.</p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={scanBusy}
                      onClick={() => handleManualScan('manual')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 dark:bg-emerald-600"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {scanBusy ? 'Scanning...' : 'Run Manual Scan Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pending')}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:text-slate-200"
                    >
                      Review {pendingJobs.length} Pending
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PENDING APPROVALS */}
          {activeTab === 'pending' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Pending Administrator Approval
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Nothing publishes publicly until you verify the original official source and approve.
                  </p>
                </div>
              </div>

              {pendingJobs.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-emerald-950/70 dark:bg-[#0D1712] dark:text-slate-300">
                  No jobs waiting in Pending Approval. Run an AI scan or use the AI Ad Extractor to queue candidates.
                </div>
              ) : (
                pendingJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                          Verification Pending · Fraud Risk: {job.fraudRiskLevel}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                          {job.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {job.organization} · {job.district} · Deadline: {job.deadline}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleVerifyDecision(job.id, 'Verified Official Source', true)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-600"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Approve & Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyDecision(job.id, 'Suspicious – Rejected', false)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Reject (Suspicious)
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{job.summary}</p>
                    <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      Original Source:{' '}
                      <a
                        href={job.originalSourceLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-emerald-800 underline dark:text-emerald-400"
                      >
                        {job.originalSourceLink}
                      </a>
                    </div>

                    {job.fraudFlags.length > 0 && (
                      <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        <strong>Verification Checks:</strong> {job.fraudFlags.join(' · ')}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* 3. AI AD EXTRACTOR */}
          {activeTab === 'ai' && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-emerald-950/70 dark:bg-[#0D1712]">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400">
                <Bot className="h-5 w-5" />
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Gemini AI Job Advertisement Analyzer (Urdu & English / PDF / Image)
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Paste Urdu or English advertisement text or upload an official newspaper cutting (PDF, PNG, JPG). Gemini extracts structured fields, detects missing details, and runs anti-fraud rules without inventing missing values.
              </p>

              <form onSubmit={handleRunAiExtract} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="ai-source-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Official Source URL (e.g. https://spsc.gos.pk/...)
                  </label>
                  <input
                    id="ai-source-url"
                    type="url"
                    value={aiSourceUrl}
                    onChange={(e) => setAiSourceUrl(e.target.value)}
                    placeholder="https://spsc.gos.pk"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                </div>

                <div>
                  <label htmlFor="ai-ad-text" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Advertisement Text (English or Urdu)
                  </label>
                  <textarea
                    id="ai-ad-text"
                    rows={5}
                    value={aiText}
                    onChange={(e) => setAiText(e.target.value)}
                    placeholder="Paste job circular text here..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                </div>

                <div>
                  <label htmlFor="ai-file" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Or Upload Official Ad PDF / Image
                  </label>
                  <input
                    id="ai-file"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => setAiFile(e.target.files?.[0] || null)}
                    className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-800 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={aiRunning}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 dark:bg-emerald-600"
                >
                  <FileSearch className="h-4 w-4" />
                  {aiRunning ? 'Analyzing with Gemini...' : 'Extract & Check for Fraud'}
                </button>
              </form>

              {aiExtracted && (
                <div className="mt-6 border-t border-slate-200 pt-6 dark:border-emerald-950/70">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Extracted Result Preview
                    </h3>
                    <button
                      type="button"
                      onClick={handleSaveAiToPending}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white dark:bg-emerald-600"
                    >
                      Save to Pending Approvals
                    </button>
                  </div>

                  {aiDuplicate?.isDuplicate && (
                    <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Duplicate Warning: {Math.round(aiDuplicate.similarity * 100)}% overlap with an existing job in database.
                    </p>
                  )}

                  <dl className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
                    {Object.entries(aiExtracted).map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-slate-50 p-3 dark:bg-[#09110D]">
                        <dt className="font-semibold text-slate-500 dark:text-slate-400">{k}</dt>
                        <dd className="mt-1 text-slate-900 dark:text-slate-100">
                          {Array.isArray(v) ? (v.length ? v.join(', ') : 'None') : String(v)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          )}

          {/* 4. MANAGE JOBS */}
          {activeTab === 'jobs' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  All Jobs Database ({jobs.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingJobId(null);
                    setShowJobForm((v) => !v);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white dark:bg-emerald-600"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showJobForm ? 'Close Form' : 'Add New Job'}
                </button>
              </div>

              {showJobForm && (
                <form
                  onSubmit={handleSaveJobForm}
                  className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-emerald-950/70 dark:bg-[#0D1712]"
                >
                  <input
                    required
                    placeholder="Job Title *"
                    value={jobForm.title}
                    onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    required
                    placeholder="Organization Name *"
                    value={jobForm.organization}
                    onChange={(e) => setJobForm({ ...jobForm, organization: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    placeholder="Department Name"
                    value={jobForm.department}
                    onChange={(e) => setJobForm({ ...jobForm, department: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <select
                    value={jobForm.sector}
                    onChange={(e) => setJobForm({ ...jobForm, sector: e.target.value as JobSector })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  >
                    {SECTORS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Province"
                    value={jobForm.province}
                    onChange={(e) => setJobForm({ ...jobForm, province: e.target.value as JobProvince })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  >
                    {PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <select
                    value={jobForm.category}
                    onChange={(e) => setJobForm({ ...jobForm, category: e.target.value as JobCategory })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={jobForm.district}
                    onChange={(e) => setJobForm({ ...jobForm, district: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  >
                    {districts.map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Vacancies (leave blank if not announced)"
                    value={jobForm.vacancies}
                    onChange={(e) => setJobForm({ ...jobForm, vacancies: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    placeholder="Qualification"
                    value={jobForm.qualification}
                    onChange={(e) => setJobForm({ ...jobForm, qualification: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    placeholder="Deadline (YYYY-MM-DD)"
                    value={jobForm.deadline}
                    onChange={(e) => setJobForm({ ...jobForm, deadline: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    placeholder="Salary (only if officially announced)"
                    value={jobForm.salary}
                    onChange={(e) => setJobForm({ ...jobForm, salary: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    placeholder="Official Application URL (https://...)"
                    value={jobForm.officialApplicationLink}
                    onChange={(e) => setJobForm({ ...jobForm, officialApplicationLink: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    placeholder="Original Source URL (https://...)"
                    value={jobForm.originalSourceLink}
                    onChange={(e) => setJobForm({ ...jobForm, originalSourceLink: e.target.value })}
                    className="h-10 rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <textarea
                    placeholder="Summary & Application Procedure"
                    value={jobForm.summary}
                    onChange={(e) => setJobForm({ ...jobForm, summary: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button
                      type="submit"
                      className="h-10 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white dark:bg-emerald-600"
                    >
                      {editingJobId ? 'Save Changes' : 'Queue in Pending Approval'}
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-emerald-950 dark:bg-[#09110D] dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Job Title</th>
                      <th className="px-4 py-3 font-semibold">District</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Deadline</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60">
                    {jobs.map((job) => (
                      <tr key={job.id} className="hover:bg-slate-50/70 dark:hover:bg-emerald-950/20">
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {job.title}
                          <div className="text-[11px] text-slate-500">{job.organization}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {job.district}
                          <div className="text-[11px] text-slate-500">{job.province}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-emerald-800 dark:text-emerald-400">
                            {job.verificationStatus}
                          </span>
                          <div className="text-[11px] text-slate-500">
                            {job.isPublished ? 'Published' : 'Unpublished'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {job.deadline}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleVerifyDecision(
                                  job.id,
                                  'Verified Official Source',
                                  !job.isPublished
                                )
                              }
                              className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:border-emerald-700 dark:border-emerald-900"
                            >
                              {job.isPublished ? 'Unpublish' : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingJobId(job.id);
                                setJobForm({
                                  title: job.title,
                                  department: job.department,
                                  organization: job.organization,
                                  sector: job.sector,
                                  province: job.province,
                                  category: job.category,
                                  location: job.location,
                                  district: job.district,
                                  vacancies: job.vacancies === NOT_ANNOUNCED ? '' : job.vacancies,
                                  qualification: job.qualification,
                                  experience: job.experience,
                                  ageLimit: job.ageLimit,
                                  startDate: job.startDate,
                                  deadline: job.deadline,
                                  salary: job.salary === NOT_ANNOUNCED ? '' : job.salary,
                                  applicationProcedure: job.applicationProcedure,
                                  officialAdvertisement: job.officialAdvertisement,
                                  officialApplicationLink: job.officialApplicationLink,
                                  originalSourceLink: job.originalSourceLink,
                                  summary: job.summary,
                                  isTrending: job.isTrending,
                                });
                                setShowJobForm(true);
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold hover:border-emerald-700 dark:border-emerald-900"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${job.title}`}
                              onClick={() => handleDeleteJob(job.id)}
                              className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. AUTOMATION & SOURCES */}
          {activeTab === 'automation' && settings && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Daily Server Automation (04:00 AM Asia/Karachi)
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Runs automatically on the server via node-cron (0 4 * * * PKT) and Netlify Scheduled Functions (0 23 * * * UTC) even when your device is offline.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleAutomation(!settings.automationEnabled)}
                    className={`h-9 rounded-lg px-3.5 text-xs font-semibold ${
                      settings.automationEnabled
                        ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                        : 'border border-slate-300 text-slate-700 dark:border-emerald-900 dark:text-slate-200'
                    }`}
                  >
                    Automation: {settings.automationEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    disabled={scanBusy}
                    onClick={() => handleManualScan('manual')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-700 px-3 text-xs font-semibold text-emerald-800 dark:text-emerald-400"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {scanBusy ? 'Running...' : 'Manual Scan'}
                  </button>
                  <button
                    type="button"
                    disabled={scanBusy}
                    onClick={() => handleManualScan('retry')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Failed
                  </button>
                </div>
              </div>

              {/* API Connection & Scheduled Task Status */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Gemini API Connection Status
                    </h3>
                    <button
                      type="button"
                      disabled={aiStatusTesting}
                      onClick={handleTestAiConnection}
                      className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:border-emerald-700 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-400"
                    >
                      {aiStatusTesting ? 'Pinging...' : 'Test Live API'}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    {aiStatus ? aiStatus.message : 'Checking configuration...'}
                  </p>
                  {aiStatus && (
                    <p className="mt-2 font-mono text-[11px] text-slate-500">
                      Model: {aiStatus.model} · Keys configured: {aiStatus.keyCount}
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Scheduled Task Status
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Daily Run: <strong>04:00 AM PKT (Asia/Karachi)</strong> · Cron: <span className="font-mono">0 4 * * *</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Last Run: {settings.lastAutomationRun ? settings.lastAutomationRun.slice(0, 16).replace('T', ' ') : 'Not yet executed'}
                  </p>
                </div>
              </div>

              {/* Execution History */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Execution History & Error Reports
                </h3>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500 dark:border-emerald-950">
                      <tr>
                        <th className="py-2 pr-3">Started</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Pending</th>
                        <th className="py-2 pr-3">Duplicates</th>
                        <th className="py-2 pr-3">Expired</th>
                        <th className="py-2">Notes / Errors</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60">
                      {autoLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums">{log.startedAt.slice(0, 16).replace('T', ' ')}</td>
                          <td className="py-2.5 pr-3">{log.runType}</td>
                          <td className="py-2.5 pr-3 font-semibold">{log.status}</td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums">{log.savedPending}</td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums">{log.duplicatesSkipped}</td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums">{log.expiredMarked}</td>
                          <td className="py-2.5 text-slate-600 dark:text-slate-300">
                            {log.errorMessage || log.details}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Source Monitoring */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Official Source Monitoring
                </h3>
                <div className="mt-3 space-y-2">
                  {sources.map((src) => (
                    <div
                      key={src.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-xs dark:border-emerald-950/60"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{src.name}</p>
                        <p className="font-mono text-slate-500">{src.url} · {src.lastStatus}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/sources/${src.id}`, {
                            method: 'PATCH',
                            token,
                            body: JSON.stringify({ isEnabled: !src.isEnabled }),
                          });
                          if (token) loadAllAdminData(token);
                        }}
                        className="rounded border border-slate-200 px-3 py-1 font-semibold dark:border-emerald-900"
                      >
                        {src.isEnabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!token) return;
                    await apiFetch('/api/admin/sources', {
                      method: 'POST',
                      token,
                      body: JSON.stringify({
                        name: newSourceName,
                        url: newSourceUrl,
                        category: newSourceCat,
                      }),
                    });
                    setNewSourceName('');
                    setNewSourceUrl('');
                    loadAllAdminData(token);
                    notify('Added official job source.');
                  }}
                  className="mt-4 grid gap-2 sm:grid-cols-4"
                >
                  <input
                    required
                    placeholder="Source Name"
                    value={newSourceName}
                    onChange={(e) => setNewSourceName(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    required
                    type="url"
                    placeholder="https://official.gos.pk"
                    value={newSourceUrl}
                    onChange={(e) => setNewSourceUrl(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <select
                    value={newSourceCat}
                    onChange={(e) => setNewSourceCat(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 px-2 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white dark:bg-emerald-600"
                  >
                    Add Source
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* 6. USER REPORTS & AUDIT LOG */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  User Fraud Investigation Panel ({reports.length})
                </h2>
                {reports.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No user reports filed yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="rounded-lg border border-slate-100 p-4 text-xs dark:border-emerald-950/60"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {rep.jobTitle} · <span className="text-red-700 dark:text-red-400">{rep.reason}</span>
                          </p>
                          <span className="font-mono">{rep.status}</span>
                        </div>
                        <p className="mt-1.5 text-slate-600 dark:text-slate-300">{rep.details}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateReport(rep.id, 'investigating')}
                            className="rounded border border-slate-200 px-2.5 py-1 font-semibold dark:border-emerald-900"
                          >
                            Mark Investigating
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateReport(rep.id, 'resolved_fake', true)}
                            className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white"
                          >
                            Confirm Fake & Unpublish Job
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateReport(rep.id, 'dismissed')}
                            className="rounded border border-slate-200 px-2.5 py-1 font-semibold dark:border-emerald-900"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Publishing & Verification History ({pubHistory.length})
                </h2>
                {pubHistory.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No verification approvals recorded yet.</p>
                ) : (
                  <div className="mt-4 max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs dark:divide-emerald-950/60">
                    {pubHistory.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{item.jobTitle}</p>
                          <p className="mt-0.5 text-slate-500">
                            {item.status} · Verified by <span className="font-mono">{item.verifiedBy}</span>
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold text-emerald-800 dark:text-emerald-400">
                            {item.isPublished ? 'Published Live' : 'Unpublished'}
                          </span>
                          <p className="font-mono text-[11px] text-slate-400">
                            {item.verifiedAt.slice(0, 16).replace('T', ' ')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Permanent Audit Log
                </h2>
                <div className="mt-4 max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs dark:divide-emerald-950/60">
                  {auditLogs.map((a) => (
                    <div key={a.id} className="py-2.5">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {a.action} · <span className="font-mono text-emerald-800 dark:text-emerald-400">{a.actor}</span>
                      </p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                        {a.notes || `${a.targetType}#${a.targetId}: ${a.previousState} → ${a.newState}`}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">{a.createdAt}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 7. SETTINGS, TAXONOMY, SEO, MONETIZATION & BACKUP */}
          {activeTab === 'settings' && settings && (
            <div className="space-y-6">
              {/* Backup & Export */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Database Backup Export
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Download full JSON backup of all jobs, audit logs, sources, and reports.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white dark:bg-emerald-600"
                >
                  <Database className="h-4 w-4" />
                  Download JSON Backup
                </button>
              </div>

              {/* SEO & Monetization Settings */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token) return;
                  await apiFetch('/api/admin/settings', {
                    method: 'PUT',
                    token,
                    body: JSON.stringify(settings),
                  });
                  onPublicDataChanged();
                  notify('Saved SEO and monetization settings.');
                }}
                className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]"
              >
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  SEO & Future Monetization (AdSense / Sponsorships)
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold">SEO Title Suffix</label>
                    <input
                      value={settings.seoTitleSuffix}
                      onChange={(e) => setSettings({ ...settings, seoTitleSuffix: e.target.value })}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">Google AdSense Publisher ID</label>
                    <input
                      placeholder="ca-pub-xxxxxxxxxxxxxxxx"
                      value={settings.adsensePublisherId}
                      onChange={(e) => setSettings({ ...settings, adsensePublisherId: e.target.value })}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm dark:border-emerald-900 dark:bg-[#09110D]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={settings.monetizationEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, monetizationEnabled: e.target.checked })
                    }
                  />
                  Enable approved monetization & sponsored placements (only enable after AdSense approval)
                </label>

                {ads.map((ad) => (
                  <div key={ad.id} className="rounded-lg border border-slate-100 p-3 text-xs dark:border-emerald-950/60">
                    <div className="flex items-center justify-between">
                      <strong>{ad.title}</strong>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!token) return;
                          await apiFetch(`/api/admin/advertisements/${ad.id}`, {
                            method: 'PUT',
                            token,
                            body: JSON.stringify({ ...ad, isActive: !ad.isActive }),
                          });
                          loadAllAdminData(token);
                          onPublicDataChanged();
                        }}
                        className="rounded border border-slate-200 px-2.5 py-1 font-semibold dark:border-emerald-900"
                      >
                        {ad.isActive ? 'Slot Active' : 'Slot Inactive'}
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white dark:bg-emerald-600"
                >
                  Save SEO & Monetization Settings
                </button>
              </form>

              {/* Manage Departments, Districts & Results */}
              <div className="grid gap-4 md:grid-cols-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!token) return;
                    await apiFetch('/api/admin/departments', {
                      method: 'POST',
                      token,
                      body: JSON.stringify({ name: newDeptName, officialDomain: newDeptDomain }),
                    });
                    setNewDeptName('');
                    setNewDeptDomain('');
                    loadAllAdminData(token);
                    onPublicDataChanged();
                    notify('Department added.');
                  }}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-emerald-950/70 dark:bg-[#0D1712]"
                >
                  <h3 className="text-sm font-bold">Add Department</h3>
                  <input
                    required
                    placeholder="Department Name"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    required
                    placeholder="Official Domain (e.g. sindh.gov.pk)"
                    value={newDeptDomain}
                    onChange={(e) => setNewDeptDomain(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <button type="submit" className="h-9 w-full rounded-lg bg-emerald-800 text-xs font-semibold text-white">
                    Add Department
                  </button>
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!token) return;
                    await apiFetch('/api/admin/districts', {
                      method: 'POST',
                      token,
                      body: JSON.stringify({ name: newDistName, division: newDistDiv }),
                    });
                    setNewDistName('');
                    loadAllAdminData(token);
                    onPublicDataChanged();
                    notify('District added.');
                  }}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-emerald-950/70 dark:bg-[#0D1712]"
                >
                  <h3 className="text-sm font-bold">Add District</h3>
                  <input
                    required
                    placeholder="District Name"
                    value={newDistName}
                    onChange={(e) => setNewDistName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    required
                    placeholder="Division"
                    value={newDistDiv}
                    onChange={(e) => setNewDistDiv(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <button type="submit" className="h-9 w-full rounded-lg bg-emerald-800 text-xs font-semibold text-white">
                    Add District
                  </button>
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!token) return;
                    await apiFetch('/api/admin/results', {
                      method: 'POST',
                      token,
                      body: JSON.stringify({
                        title: newResultTitle,
                        organization: newResultOrg,
                        officialResultLink: newResultLink,
                      }),
                    });
                    setNewResultTitle('');
                    setNewResultOrg('');
                    setNewResultLink('');
                    notify('Exam result published.');
                  }}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-emerald-950/70 dark:bg-[#0D1712]"
                >
                  <h3 className="text-sm font-bold">Publish Exam Result</h3>
                  <input
                    required
                    placeholder="Result Title"
                    value={newResultTitle}
                    onChange={(e) => setNewResultTitle(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    required
                    placeholder="Organization (e.g. SPSC)"
                    value={newResultOrg}
                    onChange={(e) => setNewResultOrg(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <input
                    required
                    type="url"
                    placeholder="https://spsc.gos.pk/..."
                    value={newResultLink}
                    onChange={(e) => setNewResultLink(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-emerald-900 dark:bg-[#09110D]"
                  />
                  <button type="submit" className="h-9 w-full rounded-lg bg-emerald-800 text-xs font-semibold text-white">
                    Add Official Result
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
