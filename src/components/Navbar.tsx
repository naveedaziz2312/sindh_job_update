import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  Languages,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { UI_COPY, type Language } from '../shared/i18n';
import {
  normalizeSearchQuery,
  splitHighlightSegments,
  type DepartmentSuggestion,
  type JobSuggestion,
  type SearchSuggestionsResponse,
} from '../shared/searchSuggestions';

export type NavRoute =
  | 'home'
  | 'latest'
  | 'government'
  | 'private'
  | 'departments'
  | 'results'
  | 'about'
  | 'contact'
  | 'saved'
  | 'admin'
  | 'privacy'
  | 'terms'
  | 'disclaimer';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onSelectJob?: (slug: string) => void;
  onSelectDepartment?: (departmentName: string) => void;
  onSearchSubmit?: (query: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  language: Language;
  onToggleLanguage: () => void;
  savedCount: number;
}

type FlatSuggestion =
  | { type: 'job'; item: JobSuggestion }
  | { type: 'department'; item: DepartmentSuggestion }
  | { type: 'all'; query: string };

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = splitHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark
            key={idx}
            className="rounded-xs bg-emerald-100 px-0.5 font-semibold text-emerald-950 dark:bg-emerald-900/70 dark:text-emerald-200"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}

export function Navbar({
  currentPath,
  onNavigate,
  onSelectJob,
  onSelectDepartment,
  onSearchSubmit,
  isDark,
  onToggleTheme,
  language,
  onToggleLanguage,
  savedCount,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestionsResponse>({
    query: '',
    jobs: [],
    departments: [],
  });
  const [isSearching, setIsSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const copy = UI_COPY[language];

  const navItems: { label: string; path: string }[] = [
    { label: copy.nav.home, path: '/' },
    { label: copy.nav.latest, path: '/jobs' },
    { label: copy.nav.gov, path: '/government-jobs' },
    { label: copy.nav.private, path: '/private-jobs' },
    { label: copy.nav.departments, path: '/departments' },
    { label: copy.nav.results, path: '/results' },
    { label: copy.nav.about, path: '/about' },
    { label: copy.nav.contact, path: '/contact' },
  ];

  // Real-time debounced suggestion fetch with AbortController
  useEffect(() => {
    const clean = normalizeSearchQuery(searchQuery);
    if (!clean) {
      setSuggestions({ query: '', jobs: [], departments: [] });
      setIsSearching(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(clean)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('Failed to fetch suggestions');
        const data = (await res.json()) as SearchSuggestionsResponse;
        setSuggestions(data);
        setActiveIndex(-1);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSuggestions({ query: clean, jobs: [], departments: [] });
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 160);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Close suggestion dropdown when clicking outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideDesktop = desktopSearchRef.current?.contains(target);
      const insideMobile = mobileSearchRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, [mobileSearchOpen]);

  const flatOptions = useMemo<FlatSuggestion[]>(() => {
    const clean = normalizeSearchQuery(searchQuery);
    if (!clean) return [];
    const list: FlatSuggestion[] = [
      ...suggestions.jobs.map((item) => ({ type: 'job' as const, item })),
      ...suggestions.departments.map((item) => ({ type: 'department' as const, item })),
      { type: 'all' as const, query: clean },
    ];
    return list;
  }, [searchQuery, suggestions]);

  const closeSearchUi = () => {
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    setMobileOpen(false);
    setActiveIndex(-1);
  };

  const handleChooseJob = (job: JobSuggestion) => {
    closeSearchUi();
    if (onSelectJob) {
      onSelectJob(job.slug);
    } else {
      onNavigate(`/jobs/${job.slug}`);
    }
  };

  const handleChooseDepartment = (dept: DepartmentSuggestion) => {
    closeSearchUi();
    if (onSelectDepartment) {
      onSelectDepartment(dept.name);
    } else {
      onNavigate('/departments');
    }
  };

  const handleTriggerFullSearch = (rawQuery?: string) => {
    const clean = normalizeSearchQuery(rawQuery ?? searchQuery);
    if (!clean) return;
    closeSearchUi();
    if (onSearchSubmit) {
      onSearchSubmit(clean);
    } else {
      onNavigate('/jobs');
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!dropdownOpen && normalizeSearchQuery(searchQuery)) {
        setDropdownOpen(true);
      }
      if (flatOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatOptions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatOptions.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? flatOptions.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && flatOptions[activeIndex]) {
        const picked = flatOptions[activeIndex];
        if (picked.type === 'job') handleChooseJob(picked.item);
        else if (picked.type === 'department') handleChooseDepartment(picked.item);
        else handleTriggerFullSearch(picked.query);
      } else {
        handleTriggerFullSearch();
      }
    }
  };

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    setDropdownOpen(false);
    onNavigate(path);
  };

  const cleanQuery = normalizeSearchQuery(searchQuery);
  const showDropdown = dropdownOpen && cleanQuery.length > 0;

  const renderDropdown = (idPrefix: string) => {
    if (!showDropdown) return null;
    let runningIndex = -1;

    return (
      <div
        id={`${idPrefix}-listbox`}
        role="listbox"
        aria-label={copy.search.ariaLabel}
        className="absolute top-full end-0 z-50 mt-2 w-full min-w-[290px] sm:w-[400px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-emerald-900 dark:bg-[#0D1712]"
      >
        {isSearching && (
          <div className="border-b border-slate-100 px-3.5 py-2 text-xs text-slate-500 dark:border-emerald-950/60 dark:text-slate-400">
            {copy.search.searching}
          </div>
        )}

        <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60">
          {suggestions.jobs.length > 0 && (
            <div className="py-1.5">
              <p className="px-3.5 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {copy.search.jobsGroup}
              </p>
              {suggestions.jobs.map((job) => {
                runningIndex += 1;
                const isActive = activeIndex === runningIndex;
                return (
                  <button
                    key={`job-${job.id}`}
                    id={`${idPrefix}-opt-${runningIndex}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(runningIndex)}
                    onClick={() => handleChooseJob(job)}
                    className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-start transition-colors ${
                      isActive
                        ? 'bg-emerald-50 dark:bg-emerald-950/70'
                        : 'hover:bg-slate-50 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <Briefcase
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        <HighlightedText text={job.title} query={cleanQuery} />
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {job.department} · {job.province !== 'Sindh' ? job.province : job.district}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {suggestions.departments.length > 0 && (
            <div className="py-1.5">
              <p className="px-3.5 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {copy.search.deptsGroup}
              </p>
              {suggestions.departments.map((dept) => {
                runningIndex += 1;
                const isActive = activeIndex === runningIndex;
                return (
                  <button
                    key={`dept-${dept.id}-${dept.name}`}
                    id={`${idPrefix}-opt-${runningIndex}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(runningIndex)}
                    onClick={() => handleChooseDepartment(dept)}
                    className={`flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-start transition-colors ${
                      isActive
                        ? 'bg-emerald-50 dark:bg-emerald-950/70'
                        : 'hover:bg-slate-50 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Building2
                        className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <HighlightedText text={dept.name} query={cleanQuery} />
                        </span>
                        {dept.officialDomain && (
                          <span className="block truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {dept.officialDomain}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-emerald-800 dark:text-emerald-400">
                      {dept.activeJobsCount} {copy.search.activeCount}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!isSearching && suggestions.jobs.length === 0 && suggestions.departments.length === 0 && (
            <div className="px-3.5 py-4 text-xs text-slate-500 dark:text-slate-400">
              {copy.search.noResults}
            </div>
          )}
        </div>

        {(() => {
          runningIndex += 1;
          const isAllActive = activeIndex === runningIndex;
          return (
            <button
              id={`${idPrefix}-opt-${runningIndex}`}
              type="button"
              role="option"
              aria-selected={isAllActive}
              onMouseEnter={() => setActiveIndex(runningIndex)}
              onClick={() => handleTriggerFullSearch(cleanQuery)}
              className={`flex w-full items-center justify-between gap-2 border-t border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 transition-colors dark:border-emerald-900 dark:text-emerald-400 ${
                isAllActive
                  ? 'bg-emerald-50 dark:bg-emerald-950/70'
                  : 'bg-slate-50/70 hover:bg-emerald-50 dark:bg-[#09110D] dark:hover:bg-emerald-950/50'
              }`}
            >
              <span className="truncate">
                {copy.search.viewAllPrefix} “{cleanQuery}”
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          );
        })()}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-emerald-950/70 dark:bg-[#09110D]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single clean wordmark */}
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="font-display text-lg font-extrabold tracking-tight text-emerald-800 whitespace-nowrap shrink-0 dark:text-emerald-400 focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          {copy.brand}
        </a>

        {/* Zone 2: Clean single-line typography navigation */}
        <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-3.5">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath.startsWith(item.path);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className={`text-xs font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 2xl:text-sm ${
                  active
                    ? 'border-emerald-700 text-emerald-800 dark:border-emerald-400 dark:text-emerald-300'
                    : 'border-transparent text-slate-600 hover:text-emerald-800 dark:text-slate-300 dark:hover:text-emerald-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Real-time search input + primary action + utility controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop/Tablet Inline Search Combobox */}
          <div ref={desktopSearchRef} className="relative hidden md:block w-52 lg:w-64 xl:w-52 2xl:w-60">
            <Search
              className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="search"
              role="combobox"
              aria-label={copy.search.ariaLabel}
              aria-expanded={showDropdown}
              aria-haspopup="listbox"
              aria-controls="navbar-desktop-search-listbox"
              aria-activedescendant={
                showDropdown && activeIndex >= 0
                  ? `navbar-desktop-search-opt-${activeIndex}`
                  : undefined
              }
              aria-autocomplete="list"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => {
                if (cleanQuery) setDropdownOpen(true);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={copy.search.placeholder}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/80 ps-8 pe-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-emerald-900 dark:bg-[#0D1712] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={copy.search.clear}
                onClick={() => {
                  setSearchQuery('');
                  setSuggestions({ query: '', jobs: [], departments: [] });
                  setDropdownOpen(false);
                }}
                className="absolute top-1/2 end-1.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {renderDropdown('navbar-desktop-search')}
          </div>

          {/* Mobile Search Toggle Button (keeps mobile sticky header <= 15%) */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setMobileSearchOpen((v) => !v);
            }}
            aria-label={copy.search.ariaLabel}
            aria-expanded={mobileSearchOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-800 md:hidden dark:border-emerald-900 dark:text-slate-200"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={language === 'en' ? 'Switch language to Urdu' : 'Switch language to English'}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-800 whitespace-nowrap shrink-0 dark:border-emerald-900 dark:text-slate-200 dark:hover:border-emerald-500"
          >
            <Languages className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{language === 'en' ? 'اردو' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              closeSearchUi();
              onNavigate('/saved');
            }}
            aria-label={`Saved jobs (${savedCount})`}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-800 whitespace-nowrap shrink-0 dark:border-emerald-900 dark:text-slate-200 dark:hover:border-emerald-500"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden 2xl:inline">{copy.nav.saved}</span>
            <span className="tabular-nums font-mono text-emerald-700 dark:text-emerald-400">
              {savedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-800 shrink-0 dark:border-emerald-900 dark:text-slate-200 dark:hover:border-emerald-500"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <a
            href="/admin"
            onClick={(e) => handleLink(e, '/admin')}
            className="hidden sm:inline-flex h-10 items-center rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {copy.nav.admin}
          </a>

          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen(false);
              setMobileOpen((v) => !v);
            }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 xl:hidden dark:border-emerald-900 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Expandable Real-Time Search Bar */}
      {mobileSearchOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-2.5 md:hidden dark:border-emerald-950 dark:bg-[#0C1712]">
          <div ref={mobileSearchRef} className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={mobileInputRef}
              type="text"
              inputMode="search"
              role="combobox"
              aria-label={copy.search.ariaLabel}
              aria-expanded={showDropdown}
              aria-haspopup="listbox"
              aria-controls="navbar-mobile-search-listbox"
              aria-activedescendant={
                showDropdown && activeIndex >= 0
                  ? `navbar-mobile-search-opt-${activeIndex}`
                  : undefined
              }
              aria-autocomplete="list"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => {
                if (cleanQuery) setDropdownOpen(true);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={copy.search.placeholder}
              className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 ps-9 pe-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-emerald-900 dark:bg-[#09110D] dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={copy.search.clear}
                onClick={() => {
                  setSearchQuery('');
                  setSuggestions({ query: '', jobs: [], departments: [] });
                  setDropdownOpen(false);
                }}
                className="absolute top-1/2 end-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {renderDropdown('navbar-mobile-search')}
          </div>
        </div>
      )}

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 xl:hidden dark:border-emerald-950 dark:bg-[#0C1712]">
          <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-2">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-slate-200 dark:hover:bg-emerald-950/60"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/admin"
              onClick={(e) => handleLink(e, '/admin')}
              className="col-span-2 mt-2 flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white sm:hidden dark:bg-emerald-600"
            >
              {copy.nav.admin}
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
