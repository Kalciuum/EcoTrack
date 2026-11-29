import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  GraduationCap,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react';
import { NavView, Student, YearLevel } from '../types';
import { StudentStatusBadge } from './StudentStatusBadge';

interface StudentDashboardProps {
  students: Student[];
  onNavigate: (view: NavView) => void;
  onSelectStudent: (studentId: string) => void;
  onOpenAddModal: () => void;
}

const YEAR_LEVELS: YearLevel[] = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

export function StudentDashboard({
  students,
  onNavigate,
  onSelectStudent,
  onOpenAddModal,
}: StudentDashboardProps) {
  const [hoveredDept, setHoveredDept] = useState<string | null>(null);

  const totalStudents = students.length;
  const activeStudents = students.filter((s) => s.status === 'Active');
  const activeRate =
    totalStudents > 0 ? Math.round((activeStudents.length / totalStudents) * 100) : 0;

  const departmentsMap = new Map<
    string,
    { total: number; active: number; programs: Set<string> }
  >();

  for (const st of students) {
    const entry = departmentsMap.get(st.department) || {
      total: 0,
      active: 0,
      programs: new Set<string>(),
    };
    entry.total += 1;
    if (st.status === 'Active') entry.active += 1;
    entry.programs.add(st.program);
    departmentsMap.set(st.department, entry);
  }

  const departmentStats = Array.from(departmentsMap.entries())
    .map(([name, info]) => ({
      name,
      shortName: name.split('&')[0].trim(),
      total: info.total,
      active: info.active,
      programCount: info.programs.size,
    }))
    .sort((a, b) => b.total - a.total);

  const totalDepartments = departmentStats.length;
  const uniqueProgramsCount = new Set(students.map((s) => s.program)).size;
  const avgGpa =
    totalStudents > 0
      ? students.reduce((sum, s) => sum + s.gpa, 0) / totalStudents
      : 0;

  const yearBreakdown = YEAR_LEVELS.map((year) => ({
    year,
    count: students.filter((s) => s.yearLevel === year).length,
  }));

  const statusBreakdown = [
    {
      label: 'Active',
      count: students.filter((s) => s.status === 'Active').length,
      barClass: 'bg-emerald-700',
    },
    {
      label: 'On Leave',
      count: students.filter((s) => s.status === 'On Leave').length,
      barClass: 'bg-amber-500',
    },
    {
      label: 'Graduated',
      count: students.filter((s) => s.status === 'Graduated').length,
      barClass: 'bg-sky-600',
    },
    {
      label: 'Inactive',
      count: students.filter((s) => s.status === 'Inactive').length,
      barClass: 'bg-slate-400',
    },
  ];

  // SVG Vertical Bar Chart Geometry
  const maxDeptCount = Math.max(...departmentStats.map((d) => d.total), 4);
  const chartW = 560;
  const chartH = 220;
  const padL = 32;
  const padR = 16;
  const padT = 16;
  const padB = 40;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const recentStudents = [...students]
    .sort((a, b) => b.enrollmentDate.localeCompare(a.enrollmentDate))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-emerald-700">
            Academic Year 2026–2027 · Student Information Overview
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Campus Student Dashboard
          </h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Monitor enrollment across{' '}
            <span className="font-medium text-slate-900 tabular-nums">
              {totalDepartments} departments
            </span>{' '}
            and{' '}
            <span className="font-medium text-slate-900 tabular-nums">
              {uniqueProgramsCount} degree programs
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Student</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <span>Student Directory</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Students</span>
            <Users className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {totalStudents}
            </span>
            <span className="text-xs text-slate-500">enrolled records</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Across {uniqueProgramsCount} academic programs
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Students</span>
            <UserCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {activeStudents.length}
            </span>
            <span className="font-mono text-xs font-medium text-emerald-700 tabular-nums">
              {activeRate}% active
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {totalStudents - activeStudents.length} on leave, graduated, or inactive
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Departments</span>
            <Building2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {totalDepartments}
            </span>
            <span className="text-xs text-slate-500">academic units</span>
          </div>
          <p className="mt-1.5 truncate text-xs text-slate-500">
            Largest: {departmentStats[0]?.name || '—'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Average GPA</span>
            <GraduationCap className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {avgGpa.toFixed(2)}
            </span>
            <span className="text-xs text-slate-500">/ 4.00 scale</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {students.filter((s) => s.yearLevel === '4th Year').length} senior-year
            candidates
          </p>
        </div>
      </div>

      {/* Charts Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Students by Department Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Students by Department
              </h2>
              <p className="text-xs text-slate-500">
                Total enrollment (light) vs. active students (emerald) per department
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="self-start text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 sm:self-auto"
            >
              All departments →
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-56 w-full min-w-[380px]"
              role="img"
              aria-label="Bar chart of students by department"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padT + plotH - ratio * plotH;
                const val = Math.round(ratio * maxDeptCount);
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 6}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 font-mono text-[10px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {departmentStats.map((dept, idx) => {
                const slotW = plotW / Math.max(departmentStats.length, 1);
                const barW = Math.min(46, slotW * 0.55);
                const x = padL + idx * slotW + (slotW - barW) / 2;
                const totalH = (dept.total / maxDeptCount) * plotH;
                const activeH = (dept.active / maxDeptCount) * plotH;
                const isHovered = hoveredDept === dept.name;

                return (
                  <g
                    key={dept.name}
                    onMouseEnter={() => setHoveredDept(dept.name)}
                    onMouseLeave={() => setHoveredDept(null)}
                    className="cursor-pointer"
                  >
                    {/* Total Student Bar */}
                    <rect
                      x={x}
                      y={padT + plotH - totalH}
                      width={barW}
                      height={Math.max(totalH, 2)}
                      rx={4}
                      fill={isHovered ? '#CBD5E1' : '#E2E8F0'}
                    />
                    {/* Active Student Overlay Bar */}
                    <rect
                      x={x}
                      y={padT + plotH - activeH}
                      width={barW}
                      height={Math.max(activeH, 0)}
                      rx={4}
                      fill={isHovered ? '#166534' : '#15803D'}
                    />
                    {/* Value Label */}
                    <text
                      x={x + barW / 2}
                      y={padT + plotH - totalH - 6}
                      textAnchor="middle"
                      className="fill-slate-700 font-mono text-[11px] font-semibold"
                    >
                      {dept.total}
                    </text>
                    {/* Department Short Label */}
                    <text
                      x={x + barW / 2}
                      y={chartH - 12}
                      textAnchor="middle"
                      className="fill-slate-600 text-[10px]"
                    >
                      {dept.shortName}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
            {hoveredDept ? (
              (() => {
                const d = departmentStats.find((x) => x.name === hoveredDept);
                if (!d) return null;
                return (
                  <span className="tabular-nums">
                    <strong className="text-slate-900">{d.name}:</strong>{' '}
                    <span className="font-mono text-emerald-700">{d.active}</span> active
                    out of <span className="font-mono">{d.total}</span> students across{' '}
                    {d.programCount} programs
                  </span>
                );
              })()
            ) : (
              <span>Hover over any department bar to inspect active vs. total count.</span>
            )}
          </div>
        </div>

        {/* Right: Year Level & Enrollment Status Charts */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Year Level Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Student distribution across undergraduate standing
            </p>

            <div className="mt-4 space-y-3">
              {yearBreakdown.map((item) => {
                const pct =
                  totalStudents > 0
                    ? Math.round((item.count / totalStudents) * 100)
                    : 0;
                return (
                  <div key={item.year}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{item.year}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-700 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Enrollment Status Breakdown
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {statusBreakdown.map((st) => (
                <div
                  key={st.label}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                >
                  <span className="text-xs font-medium text-slate-700">
                    {st.label}
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {st.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Students Preview */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Student Records
            </h2>
            <p className="text-xs text-slate-500">
              Click any student to open their full academic profile
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
          >
            View full list →
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {recentStudents.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => onSelectStudent(student.id)}
              className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-900">{student.name}</span>
                  <span className="font-mono text-xs text-slate-500">
                    {student.studentId}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {student.program} · {student.yearLevel} · {student.department}
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  GPA {student.gpa.toFixed(2)}
                </span>
                <StudentStatusBadge status={student.status} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
