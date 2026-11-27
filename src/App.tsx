import { MessageCircle } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { DepartmentsDistrictsView } from './components/DepartmentsDistrictsView';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { JobDetailView } from './components/JobDetailView';
import { JobsDirectoryView } from './components/JobsDirectoryView';
import { Navbar } from './components/Navbar';
import { ResultsView } from './components/ResultsView';
import {
  AboutView,
  ContactView,
  LegalView,
  SavedJobsView,
} from './components/StaticPages';
import { PORTAL_CONTACT, UI_COPY, type Language } from './shared/i18n';
import type { Advertisement, Department, District, Job } from './shared/types';
import { apiFetch } from './utils/api';
import { updatePageSeo } from './utils/seo';

const SAVED_JOBS_STORAGE_KEY = 'sindh_jobs_saved_ids';
const THEME_STORAGE_KEY = 'sindh_jobs_theme';
const LANG_STORAGE_KEY = 'sindh_jobs_lang';
const CLIENT_ID_STORAGE_KEY = 'sindh_jobs_client_id';

function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated = `sj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'sj_guest_client_01';
  }
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [clientId] = useState<string>(() => getOrCreateClientId());

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });

  const [savedJobIds, setSavedJobIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_JOBS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  const [activeJobs, setActiveJobs] = useState<Job[]>([]);
  const [expiredJobs, setExpiredJobs] = useState<Job[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [publicConfig, setPublicConfig] = useState<{
    monetizationEnabled: boolean;
    adsensePublisherId: string;
    contactEmail: string;
    advertisements: Advertisement[];
  }>({
    monetizationEnabled: false,
    adsensePublisherId: '',
    contactEmail: 'editorial@sindhjobs.pk',
    advertisements: [],
  });

  const [dirSearchState, setDirSearchState] = useState<{
    query: string;
    district: string;
    category: string;
    province: string;
    department: string;
  }>({ query: '', district: 'All', category: 'All', province: 'All Pakistan', department: 'All' });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage failures
    }
  }, [language]);

  const refreshPublicData = useCallback(async () => {
    try {
      const [jobsRes, expRes, deptRes, distRes, cfgRes] = await Promise.all([
        apiFetch<{ jobs: Job[] }>('/api/jobs'),
        apiFetch<{ jobs: Job[] }>('/api/jobs?status=expired'),
        apiFetch<{ departments: Department[] }>('/api/departments'),
        apiFetch<{ districts: District[] }>('/api/districts'),
        apiFetch<{
          monetizationEnabled: boolean;
          adsensePublisherId: string;
          contactEmail: string;
          advertisements: Advertisement[];
        }>('/api/settings/public'),
      ]);
      setActiveJobs(jobsRes.jobs);
      setExpiredJobs(expRes.jobs);
      setDepartments(deptRes.departments);
      setDistricts(distRes.districts);
      setPublicConfig(cfgRes);
    } catch {
      // Initial load failure handled gracefully per view
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  // Sync DB-backed saved jobs on mount
  useEffect(() => {
    apiFetch<{ jobIds: number[] }>(`/api/saved-jobs?clientId=${encodeURIComponent(clientId)}`)
      .then((res) => {
        if (Array.isArray(res.jobIds) && res.jobIds.length > 0) {
          setSavedJobIds((prev) => {
            const merged = Array.from(new Set([...res.jobIds, ...prev]));
            try {
              localStorage.setItem(SAVED_JOBS_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // Ignore storage restrictions
            }
            return merged;
          });
        }
      })
      .catch(() => {});
  }, [clientId]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    apiFetch('/api/analytics/pageview', {
      method: 'POST',
      body: JSON.stringify({ path }),
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (currentPath === '/') {
      updatePageSeo({
        title: 'Sindh Jobs – Pakistan Jobs Portal | Verified Government & Private Vacancies',
        description:
          'Discover verified Sindh Government, Federal, Punjab, KPK, Balochistan, SPSC, STS IBA Sukkur, Education, Health, Police, and Private jobs.',
        canonicalPath: '/',
      });
    } else if (currentPath === '/government-jobs') {
      updatePageSeo({
        title: 'Sindh & Pakistan Government Jobs – SPSC, FPSC, STS, Police & Health | Sindh Jobs',
        description:
          'Browse source-verified Sindh, Federal, Punjab, KPK, and Balochistan Government vacancies.',
        canonicalPath: '/government-jobs',
      });
    } else if (currentPath === '/private-jobs') {
      updatePageSeo({
        title: 'Private Sector & Banking Jobs in Sindh | Sindh Jobs',
        description:
          'Verified private, engineering, banking, and fresh graduate internship opportunities across Sindh & Pakistan.',
        canonicalPath: '/private-jobs',
      });
    } else if (currentPath === '/results') {
      updatePageSeo({
        title: 'SPSC, STS IBA Sukkur & Sindh Police Results | Sindh Jobs',
        description: 'Official merit lists, written test results, and roll number portals in Sindh.',
        canonicalPath: '/results',
      });
    }
  }, [currentPath]);

  const toggleSaveJob = (jobId: number) => {
    const isCurrentlySaved = savedJobIds.includes(jobId);
    setSavedJobIds((prev) => {
      const next = prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId];
      try {
        localStorage.setItem(SAVED_JOBS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });

    if (isCurrentlySaved) {
      apiFetch(`/api/saved-jobs/${jobId}?clientId=${encodeURIComponent(clientId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    } else {
      apiFetch('/api/saved-jobs', {
        method: 'POST',
        body: JSON.stringify({ clientId, jobId }),
      }).catch(() => {});
    }
  };

  const handleSearchNavigate = (
    query: string,
    district: string,
    category = 'All',
    province = 'All Pakistan',
    department = 'All'
  ) => {
    setDirSearchState({ query, district, category, province, department });
    navigate('/jobs');
  };

  const jobDetailMatch = currentPath.match(/^\/jobs\/([^/]+)$/);
  const copy = UI_COPY[language];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-white text-slate-900 dark:bg-[#09110D] dark:text-slate-100">
        <Navbar
          currentPath={currentPath}
          onNavigate={navigate}
          onSelectJob={(slug) => navigate(`/jobs/${slug}`)}
          onSelectDepartment={(deptName) => {
            setDirSearchState({
              query: '',
              district: 'All',
              category: 'All',
              province: 'All Pakistan',
              department: deptName,
            });
            navigate('/jobs');
          }}
          onSearchSubmit={(query) => handleSearchNavigate(query, 'All')}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          language={language}
          onToggleLanguage={() => setLanguage((l) => (l === 'en' ? 'ur' : 'en'))}
          savedCount={savedJobIds.length}
        />

        <main className="flex-1">
          {currentPath === '/' && (
            <HomeView
              jobs={activeJobs}
              expiredJobs={expiredJobs}
              departments={departments}
              districts={districts}
              savedJobIds={savedJobIds}
              onToggleSave={toggleSaveJob}
              onSearchNavigate={handleSearchNavigate}
              onNavigate={navigate}
              onOpenJob={(slug) => navigate(`/jobs/${slug}`)}
              language={language}
            />
          )}

          {(currentPath === '/jobs' ||
            currentPath === '/government-jobs' ||
            currentPath === '/private-jobs') && (
            <JobsDirectoryView
              initialSector={
                currentPath === '/government-jobs'
                  ? 'Government'
                  : currentPath === '/private-jobs'
                  ? 'Private'
                  : 'All'
              }
              initialQuery={dirSearchState.query}
              initialDistrict={dirSearchState.district}
              initialCategory={dirSearchState.category}
              initialProvince={dirSearchState.province}
              initialDepartment={dirSearchState.department}
              districts={districts}
              departments={departments}
              savedJobIds={savedJobIds}
              onToggleSave={toggleSaveJob}
              onOpenJob={(slug) => navigate(`/jobs/${slug}`)}
              language={language}
            />
          )}

          {jobDetailMatch && (
            <JobDetailView
              slug={decodeURIComponent(jobDetailMatch[1])}
              savedJobIds={savedJobIds}
              onToggleSave={toggleSaveJob}
              onBack={() => navigate('/jobs')}
              monetizationEnabled={publicConfig.monetizationEnabled}
              advertisements={publicConfig.advertisements}
            />
          )}

          {currentPath === '/departments' && (
            <DepartmentsDistrictsView
              departments={departments}
              districts={districts}
              onFilterByDepartment={(deptName) => {
                setDirSearchState({
                  query: '',
                  district: 'All',
                  category: 'All',
                  province: 'All Pakistan',
                  department: deptName,
                });
                navigate('/jobs');
              }}
              onFilterByDistrict={(districtName) => {
                setDirSearchState({
                  query: '',
                  district: districtName,
                  category: 'All',
                  province: 'Sindh',
                  department: 'All',
                });
                navigate('/jobs');
              }}
            />
          )}

          {currentPath === '/results' && <ResultsView />}

          {currentPath === '/saved' && (
            <SavedJobsView
              allJobs={[...activeJobs, ...expiredJobs]}
              savedJobIds={savedJobIds}
              onToggleSave={toggleSaveJob}
              onOpenJob={(slug) => navigate(`/jobs/${slug}`)}
              onBrowseJobs={() => navigate('/jobs')}
              language={language}
            />
          )}

          {currentPath === '/about' && <AboutView />}
          {currentPath === '/contact' && <ContactView contactEmail={publicConfig.contactEmail} />}
          {currentPath === '/privacy' && <LegalView type="privacy" />}
          {currentPath === '/terms' && <LegalView type="terms" />}
          {currentPath === '/disclaimer' && <LegalView type="disclaimer" />}
          {currentPath === '/admin' && <AdminDashboard onPublicDataChanged={refreshPublicData} />}
        </main>

        <Footer onNavigate={navigate} language={language} />

        {/* Compact Floating WhatsApp Button (respects RTL/LTR) */}
        <a
          href={PORTAL_CONTACT.whatsappQrUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={copy.community.whatsappTitle}
          aria-label={copy.community.whatsappBtn}
          className={`fixed bottom-4 z-40 inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-105 hover:bg-emerald-800 whitespace-nowrap dark:bg-emerald-600 ${
            language === 'ur' ? 'left-4' : 'right-4'
          }`}
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{copy.community.whatsappBtn}</span>
        </a>
      </div>
    </MotionConfig>
  );
}
