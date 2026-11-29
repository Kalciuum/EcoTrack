import { ArrowRight, Building2 } from 'lucide-react';
import { Student } from '../types';

interface DepartmentsViewProps {
  students: Student[];
  onViewDepartmentStudents: (departmentName: string) => void;
}

export function DepartmentsView({
  students,
  onViewDepartmentStudents,
}: DepartmentsViewProps) {
  const deptMap = new Map<
    string,
    {
      total: number;
      active: number;
      gpaSum: number;
      programs: Set<string>;
    }
  >();

  for (const st of students) {
    const entry = deptMap.get(st.department) || {
      total: 0,
      active: 0,
      gpaSum: 0,
      programs: new Set<string>(),
    };
    entry.total += 1;
    if (st.status === 'Active') entry.active += 1;
    entry.gpaSum += st.gpa;
    entry.programs.add(st.program);
    deptMap.set(st.department, entry);
  }

  const departments = Array.from(deptMap.entries())
    .map(([name, info]) => ({
      name,
      total: info.total,
      active: info.active,
      avgGpa: info.total > 0 ? info.gpaSum / info.total : 0,
      programs: Array.from(info.programs).sort(),
    }))
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Academic Departments
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Overview of {departments.length} university departments, degree programs, and
          active enrollment counts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {departments.map((dept) => {
          const activePct =
            dept.total > 0 ? Math.round((dept.active / dept.total) * 100) : 0;
          return (
            <div
              key={dept.name}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {dept.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {dept.programs.length} degree{' '}
                      {dept.programs.length === 1 ? 'program' : 'programs'}
                    </p>
                  </div>
                  <Building2
                    className="h-5 w-5 text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-100 py-3">
                  <div>
                    <span className="block text-[11px] text-slate-500">
                      Total Students
                    </span>
                    <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {dept.total}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Active</span>
                    <span className="font-mono text-base font-semibold text-emerald-700 tabular-nums">
                      {dept.active} ({activePct}%)
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Avg GPA</span>
                    <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {dept.avgGpa.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="mt-3">
                  <p className="text-xs font-medium text-slate-500">Programs:</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {dept.programs.join(' · ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onViewDepartmentStudents(dept.name)}
                className="mt-5 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
              >
                <span>View Department Students</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
