import { Building2, MapPin } from 'lucide-react';
import type { Department, District } from '../shared/types';

interface DepartmentsDistrictsViewProps {
  departments: Department[];
  districts: District[];
  onFilterByDepartment: (deptName: string) => void;
  onFilterByDistrict: (districtName: string) => void;
}

export function DepartmentsDistrictsView({
  departments,
  districts,
  onFilterByDepartment,
  onFilterByDistrict,
}: DepartmentsDistrictsViewProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-emerald-950/70">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Sindh Departments & All Districts
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Browse verified recruitment authorities and district-wise job availability across Sindh.
        </p>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Official Recruiting Departments & Portals
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-emerald-950/70 dark:bg-[#0D1712]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Building2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {dept.activeJobsCount ?? 0} active
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                  {dept.name}
                </h3>
                <p className="mt-1 text-xs font-mono text-emerald-800 dark:text-emerald-400">
                  {dept.officialDomain} · {dept.sector}
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{dept.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onFilterByDepartment(dept.name)}
                className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-emerald-800 hover:border-emerald-700 dark:border-emerald-900 dark:text-emerald-400"
              >
                View Department Vacancies
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          All Districts & Divisions of Sindh
        </h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {districts.map((dist) => (
            <button
              key={dist.id}
              type="button"
              onClick={() => onFilterByDistrict(dist.name)}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-700 dark:border-emerald-950/70 dark:bg-[#0D1712] dark:hover:border-emerald-500"
            >
              <div className="flex items-center justify-between">
                <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-800 dark:text-emerald-400">
                  {dist.activeJobsCount ?? 0}
                </span>
              </div>
              <span className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                {dist.name}
              </span>
              <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {dist.division} Division
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
