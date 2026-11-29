import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PROGRAMS_CATALOG } from '../data/studentData';
import { Student, StudentStatus, YearLevel } from '../types';

interface StudentFormModalProps {
  isOpen: boolean;
  editingStudent: Student | null;
  existingStudents: Student[];
  onClose: () => void;
  onSave: (studentData: Omit<Student, 'id'>, editingId?: string) => void;
}

const YEAR_LEVELS: YearLevel[] = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const STATUSES: StudentStatus[] = ['Active', 'On Leave', 'Graduated', 'Inactive'];

export function StudentFormModal({
  isOpen,
  editingStudent,
  existingStudents,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const [form, setForm] = useState({
    studentId: '',
    name: '',
    email: '',
    phone: '',
    program: PROGRAMS_CATALOG[0].name,
    department: PROGRAMS_CATALOG[0].department,
    yearLevel: '1st Year' as YearLevel,
    status: 'Active' as StudentStatus,
    gpa: '3.50',
    creditsCompleted: '30',
    enrollmentDate: new Date().toISOString().slice(0, 10),
    advisor: 'Dr. Alan Rivera',
    campusLocation: 'North Hall',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (editingStudent) {
      setForm({
        studentId: editingStudent.studentId,
        name: editingStudent.name,
        email: editingStudent.email,
        phone: editingStudent.phone,
        program: editingStudent.program,
        department: editingStudent.department,
        yearLevel: editingStudent.yearLevel,
        status: editingStudent.status,
        gpa: editingStudent.gpa.toFixed(2),
        creditsCompleted: String(editingStudent.creditsCompleted),
        enrollmentDate: editingStudent.enrollmentDate,
        advisor: editingStudent.advisor,
        campusLocation: editingStudent.campusLocation,
      });
    } else {
      const nextNum = 220 + existingStudents.length + 1;
      setForm({
        studentId: `STU-2026-0${nextNum}`,
        name: '',
        email: '',
        phone: '',
        program: PROGRAMS_CATALOG[0].name,
        department: PROGRAMS_CATALOG[0].department,
        yearLevel: '1st Year',
        status: 'Active',
        gpa: '3.50',
        creditsCompleted: '15',
        enrollmentDate: new Date().toISOString().slice(0, 10),
        advisor: 'Dr. Alan Rivera',
        campusLocation: 'Cedar Court',
      });
    }
  }, [isOpen, editingStudent, existingStudents.length]);

  if (!isOpen) return null;

  const handleProgramChange = (programName: string) => {
    const match = PROGRAMS_CATALOG.find((p) => p.name === programName);
    setForm((prev) => ({
      ...prev,
      program: programName,
      department: match ? match.department : prev.department,
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const cleanId = form.studentId.trim().toUpperCase();
    if (cleanId.length < 4) {
      nextErrors.studentId = 'Student ID must be at least 4 characters.';
    } else {
      const duplicate = existingStudents.some(
        (s) =>
          s.studentId.toUpperCase() === cleanId &&
          (!editingStudent || s.id !== editingStudent.id)
      );
      if (duplicate) {
        nextErrors.studentId = 'Another student already uses this Student ID.';
      }
    }

    if (form.name.trim().length < 2) {
      nextErrors.name = 'Full name is required (min 2 characters).';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid university email address.';
    }

    const gpaVal = Number(form.gpa);
    if (!Number.isFinite(gpaVal) || gpaVal < 0 || gpaVal > 4.0) {
      nextErrors.gpa = 'GPA must be between 0.00 and 4.00.';
    }

    const creditsVal = Number(form.creditsCompleted);
    if (!Number.isFinite(creditsVal) || creditsVal < 0) {
      nextErrors.creditsCompleted = 'Credits cannot be negative.';
    }

    if (!form.enrollmentDate) {
      nextErrors.enrollmentDate = 'Select an enrollment date.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave(
      {
        studentId: cleanId,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || '(555) 000-0000',
        program: form.program,
        department: form.department,
        yearLevel: form.yearLevel,
        status: form.status,
        gpa: Number(gpaVal.toFixed(2)),
        creditsCompleted: Math.round(creditsVal),
        enrollmentDate: form.enrollmentDate,
        advisor: form.advisor.trim() || 'Academic Advising Office',
        campusLocation: form.campusLocation.trim() || 'Campus Housing',
        courses: editingStudent?.courses || [
          {
            code: 'UNIV-101',
            title: `${form.program.split(' ').slice(1).join(' ')} Seminar`,
            credits: 3,
            grade: 'IP',
          },
        ],
      },
      editingStudent?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2
            id="student-form-title"
            className="text-lg font-semibold text-slate-900"
          >
            {editingStudent ? 'Edit Student Record' : 'Add New Student'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Student ID *
              </label>
              <input
                type="text"
                value={form.studentId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, studentId: e.target.value }))
                }
                placeholder="STU-2026-0225"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.studentId && (
                <p className="mt-1 text-xs text-red-600">{errors.studentId}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Jordan Taylor"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                University Email *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="student@university.edu"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Phone Number
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="(555) 123-4567"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Program *
              </label>
              <select
                value={form.program}
                onChange={(e) => handleProgramChange(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                {PROGRAMS_CATALOG.map((prog) => (
                  <option key={prog.name} value={prog.name}>
                    {prog.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                type="text"
                value={form.department}
                onChange={(e) =>
                  setForm((p) => ({ ...p, department: e.target.value }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Year Level
              </label>
              <select
                value={form.yearLevel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, yearLevel: e.target.value as YearLevel }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                {YEAR_LEVELS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status: e.target.value as StudentStatus,
                  }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                GPA (0.00–4.00)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4"
                value={form.gpa}
                onChange={(e) => setForm((p) => ({ ...p, gpa: e.target.value }))}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.gpa && (
                <p className="mt-1 text-xs text-red-600">{errors.gpa}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Credits
              </label>
              <input
                type="number"
                min="0"
                value={form.creditsCompleted}
                onChange={(e) =>
                  setForm((p) => ({ ...p, creditsCompleted: e.target.value }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.creditsCompleted && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.creditsCompleted}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Enrollment Date *
              </label>
              <input
                type="date"
                value={form.enrollmentDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, enrollmentDate: e.target.value }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
              {errors.enrollmentDate && (
                <p className="mt-1 text-xs text-red-600">{errors.enrollmentDate}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Faculty Advisor
              </label>
              <input
                type="text"
                value={form.advisor}
                onChange={(e) =>
                  setForm((p) => ({ ...p, advisor: e.target.value }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Campus Residence / Location
              </label>
              <input
                type="text"
                value={form.campusLocation}
                onChange={(e) =>
                  setForm((p) => ({ ...p, campusLocation: e.target.value }))
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              {editingStudent ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
