import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Student, StudentStatus } from '../types';
import { StudentStatusBadge } from './StudentStatusBadge';

interface StudentProfileProps {
  student: Student;
  onBack: () => void;
  onEdit: (student: Student) => void;
  onDelete: (studentId: string) => void;
  onStatusChange: (studentId: string, status: StudentStatus) => void;
}

export function StudentProfile({
  student,
  onBack,
  onEdit,
  onDelete,
  onStatusChange,
}: StudentProfileProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const initials = student.name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Students</span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(student)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Pencil className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Edit Record</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Student Identity Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 font-display text-xl font-bold text-emerald-800 shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {student.name}
                </h1>
                <StudentStatusBadge status={student.status} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                <span className="font-mono font-medium text-slate-800">
                  {student.studentId}
                </span>{' '}
                · {student.program} · {student.yearLevel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
            <label
              htmlFor="profile-status-select"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Update Status:
            </label>
            <select
              id="profile-status-select"
              value={student.status}
              onChange={(e) =>
                onStatusChange(student.id, e.target.value as StudentStatus)
              }
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
            >
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Graduated">Graduated</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Academic Summary Row */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div>
            <span className="block text-xs text-slate-500">Cumulative GPA</span>
            <span className="mt-1 block font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {student.gpa.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Credits Completed</span>
            <span className="mt-1 block font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {student.creditsCompleted}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Year Level</span>
            <span className="mt-1 block text-base font-semibold text-slate-900">
              {student.yearLevel}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Enrolled Since</span>
            <span className="mt-1 block font-mono text-base font-semibold text-slate-900 tabular-nums">
              {student.enrollmentDate}
            </span>
          </div>
        </div>
      </div>

      {/* Details Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Academic Information */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">
            Academic Information
          </h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <dt className="flex items-center gap-2 text-slate-500">
                <BookOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Degree Program</span>
              </dt>
              <dd className="text-right font-medium text-slate-900">
                {student.program}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-slate-500">
                <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Department</span>
              </dt>
              <dd className="text-right font-medium text-slate-900">
                {student.department}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-slate-500">
                <UserCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Faculty Advisor</span>
              </dt>
              <dd className="text-right font-medium text-slate-900">
                {student.advisor}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
              <dt className="flex items-center gap-2 text-slate-500">
                <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Enrollment Date</span>
              </dt>
              <dd className="text-right font-mono text-slate-900 tabular-nums">
                {student.enrollmentDate}
              </dd>
            </div>
          </dl>
        </div>

        {/* Contact & Campus Details */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">
            Contact & Campus Residence
          </h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <dt className="flex items-center gap-2 text-slate-500">
                <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>University Email</span>
              </dt>
              <dd className="truncate text-right font-medium text-emerald-700">
                {student.email}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-slate-500">
                <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Phone Number</span>
              </dt>
              <dd className="text-right font-mono text-slate-900 tabular-nums">
                {student.phone || 'Not provided'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
              <dt className="flex items-center gap-2 text-slate-500">
                <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Campus Location</span>
              </dt>
              <dd className="text-right font-medium text-slate-900">
                {student.campusLocation || 'Off-Campus'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Enrolled Courses */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 className="text-base font-semibold text-slate-900">
            Current & Recent Coursework
          </h2>
          <p className="text-xs text-slate-500">
            Registered courses tied to {student.program}
          </p>
        </div>

        {student.courses.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No courses logged for the current term.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3 sm:px-6">Course Code</th>
                  <th className="px-4 py-3">Course Title</th>
                  <th className="px-4 py-3 text-right">Credits</th>
                  <th className="px-5 py-3 text-right sm:px-6">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {student.courses.map((course) => (
                  <tr key={course.code}>
                    <td className="px-5 py-3 font-mono text-xs font-medium text-slate-700 sm:px-6">
                      {course.code}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{course.title}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                      {course.credits}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700 sm:px-6">
                      {course.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Modal */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-delete-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2
              id="profile-delete-title"
              className="text-base font-semibold text-slate-900"
            >
              Delete Student Profile?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Permanently remove <strong className="text-slate-900">{student.name}</strong>{' '}
              from the student directory?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[40px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDelete(student.id);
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
