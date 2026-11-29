import { useState } from 'react';
import {
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Student, StudentStatus, YearLevel } from '../types';
import { StudentStatusBadge } from './StudentStatusBadge';

interface StudentListProps {
  students: Student[];
  programs: string[];
  initialDepartmentFilter?: string;
  onSelectStudent: (studentId: string) => void;
  onOpenAddModal: () => void;
  onOpenEditModal: (student: Student) => void;
  onDeleteStudent: (studentId: string) => void;
}

const YEAR_LEVELS: YearLevel[] = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const STATUSES: StudentStatus[] = ['Active', 'On Leave', 'Graduated', 'Inactive'];

export function StudentList({
  students,
  programs,
  initialDepartmentFilter = 'all',
  onSelectStudent,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteStudent,
}: StudentListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [programFilter, setProgramFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>(
    initialDepartmentFilter
  );
  const [deleteConfirmStudent, setDeleteConfirmStudent] = useState<Student | null>(
    null
  );

  const departments = Array.from(new Set(students.map((s) => s.department))).sort();

  const filteredStudents = students.filter((student) => {
    if (programFilter !== 'all' && student.program !== programFilter) return false;
    if (yearFilter !== 'all' && student.yearLevel !== yearFilter) return false;
    if (statusFilter !== 'all' && student.status !== statusFilter) return false;
    if (departmentFilter !== 'all' && student.department !== departmentFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matches =
        student.name.toLowerCase().includes(q) ||
        student.studentId.toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    programFilter !== 'all' ||
    yearFilter !== 'all' ||
    statusFilter !== 'all' ||
    departmentFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setProgramFilter('all');
    setYearFilter('all');
    setStatusFilter('all');
    setDepartmentFilter('all');
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Student Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Showing {filteredStudents.length} of {students.length} student records
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Student</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search students by name or student ID"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or student ID..."
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by program"
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
            >
              <option value="all">All Programs</option>
              {programs.map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by year level"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
            >
              <option value="all">All Year Levels</option>
              {YEAR_LEVELS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[42px] rounded-lg border border-slate-200 px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50 whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {departmentFilter !== 'all' && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Filtered to department:{' '}
              <strong className="text-slate-900">{departmentFilter}</strong>
            </span>
            <button
              type="button"
              onClick={() => setDepartmentFilter('all')}
              className="font-medium text-emerald-700 hover:text-emerald-800"
            >
              Show all departments
            </button>
          </div>
        )}

        {departments.length > 0 && departmentFilter === 'all' && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="mr-1 text-xs text-slate-500">Quick Department:</span>
            {departments.map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDepartmentFilter(dept)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap shrink-0"
              >
                {dept}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredStudents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            No matching student records found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search query, program, or year level filters.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Student</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-5 py-3">Student ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Year Level</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                        {student.studentId}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(student.id)}
                          className="text-left font-medium text-slate-900 hover:text-emerald-700 hover:underline"
                        >
                          {student.name}
                        </button>
                        <div className="text-xs text-slate-500">{student.email}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-900">{student.program}</div>
                        <div className="text-xs text-slate-500">
                          {student.department}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {student.yearLevel}
                      </td>
                      <td className="px-4 py-3.5">
                        <StudentStatusBadge status={student.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap shrink-0"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Profile</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(student)}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label={`Edit ${student.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmStudent(student)}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            aria-label={`Delete ${student.name}`}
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

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filteredStudents.map((student) => (
              <div
                key={student.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-slate-500">
                      {student.studentId}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectStudent(student.id)}
                      className="mt-0.5 text-left text-base font-semibold text-slate-900 hover:text-emerald-700"
                    >
                      {student.name}
                    </button>
                  </div>
                  <StudentStatusBadge status={student.status} />
                </div>

                <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                  <p>
                    <span className="font-medium text-slate-800">
                      {student.program}
                    </span>{' '}
                    · {student.yearLevel}
                  </p>
                  <p>{student.department}</p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student.id)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>View Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEditModal(student)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    aria-label={`Edit ${student.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmStudent(student)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                    aria-label={`Delete ${student.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-student-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2
              id="delete-student-title"
              className="text-base font-semibold text-slate-900"
            >
              Delete Student Record?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Remove <strong className="text-slate-900">{deleteConfirmStudent.name}</strong>{' '}
              (<span className="font-mono text-xs">{deleteConfirmStudent.studentId}</span>)
              from the student directory? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmStudent(null)}
                className="min-h-[40px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStudent(deleteConfirmStudent.id);
                  setDeleteConfirmStudent(null);
                }}
                className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Delete Student
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
