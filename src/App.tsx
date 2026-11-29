import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { DepartmentsView } from './components/DepartmentsView';
import { StudentDashboard } from './components/StudentDashboard';
import { StudentFormModal } from './components/StudentFormModal';
import { StudentList } from './components/StudentList';
import { StudentProfile } from './components/StudentProfile';
import { INITIAL_STUDENTS, PROGRAMS_CATALOG } from './data/studentData';
import { NavView, Student, StudentStatus } from './types';

const STORAGE_KEY = 'student_portal_records_v1';

const NAV_ITEMS: Array<{
  id: Exclude<NavView, 'profile'>;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'departments', label: 'Departments', icon: Building2 },
];

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [departmentFilterForList, setDepartmentFilterForList] =
    useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Student[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore localStorage errors
    }
    return INITIAL_STUDENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    } catch {
      // ignore localStorage errors
    }
  }, [students]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const allPrograms = Array.from(
    new Set([
      ...PROGRAMS_CATALOG.map((p) => p.name),
      ...students.map((s) => s.program),
    ])
  ).sort();

  const handleNavigate = (view: NavView) => {
    if (view !== 'students') {
      setDepartmentFilterForList('all');
    }
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveView('profile');
    setMobileMenuOpen(false);
  };

  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setFormModalOpen(true);
  };

  const handleOpenEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormModalOpen(true);
  };

  const handleSaveStudent = (
    studentData: Omit<Student, 'id'>,
    editingId?: string
  ) => {
    if (editingId) {
      setStudents((prev) =>
        prev.map((s) => (s.id === editingId ? { ...studentData, id: editingId } : s))
      );
      setToastMessage(`Updated record for ${studentData.name}.`);
    } else {
      const newStudent: Student = {
        ...studentData,
        id: `st-${Date.now()}`,
      };
      setStudents((prev) => [newStudent, ...prev]);
      setToastMessage(`Added ${newStudent.name} (${newStudent.studentId}).`);
    }
    setFormModalOpen(false);
    setEditingStudent(null);
  };

  const handleDeleteStudent = (studentId: string) => {
    const target = students.find((s) => s.id === studentId);
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    if (selectedStudentId === studentId) {
      setSelectedStudentId(null);
      setActiveView('students');
    }
    if (target) {
      setToastMessage(`Deleted ${target.name} from student records.`);
    }
  };

  const handleStatusChange = (studentId: string, status: StudentStatus) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, status } : s))
    );
    setToastMessage(`Updated student status to ${status}.`);
  };

  const handleViewDepartmentStudents = (departmentName: string) => {
    setDepartmentFilterForList(departmentName);
    setActiveView('students');
  };

  const selectedStudent =
    students.find((s) => s.id === selectedStudentId) || null;

  const breadcrumbTitle =
    activeView === 'profile'
      ? selectedStudent?.name || 'Student Profile'
      : NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Dashboard';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        {/* Brand */}
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white shrink-0">
            <GraduationCap className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            CampusRoster
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (activeView === 'profile' && item.id === 'students');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'students' && (
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {students.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Registrar Summary */}
      <div className="border-t border-slate-200 p-4">
        <p className="text-xs font-semibold text-slate-900">Academic Registrar</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Fall 2026–2027 Enrollment Portal
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAF9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] border-r border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3.5 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="font-medium text-slate-500 whitespace-nowrap">
                CampusRoster
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900">
                {breadcrumbTitle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Student</span>
          </button>
        </header>

        {/* Responsive Mobile Quick-Nav Tabs (visible below lg for effortless mobile thumb switching) */}
        <nav
          aria-label="Mobile quick navigation"
          className="flex border-b border-slate-200 bg-white px-4 py-2 gap-1.5 overflow-x-auto lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.id ||
              (activeView === 'profile' && item.id === 'students');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">
          {activeView === 'dashboard' && (
            <StudentDashboard
              students={students}
              onNavigate={handleNavigate}
              onSelectStudent={handleSelectStudent}
              onOpenAddModal={handleOpenAddModal}
            />
          )}

          {activeView === 'students' && (
            <StudentList
              key={departmentFilterForList}
              students={students}
              programs={allPrograms}
              initialDepartmentFilter={departmentFilterForList}
              onSelectStudent={handleSelectStudent}
              onOpenAddModal={handleOpenAddModal}
              onOpenEditModal={handleOpenEditModal}
              onDeleteStudent={handleDeleteStudent}
            />
          )}

          {activeView === 'departments' && (
            <DepartmentsView
              students={students}
              onViewDepartmentStudents={handleViewDepartmentStudents}
            />
          )}

          {activeView === 'profile' && selectedStudent && (
            <StudentProfile
              student={selectedStudent}
              onBack={() => handleNavigate('students')}
              onEdit={handleOpenEditModal}
              onDelete={handleDeleteStudent}
              onStatusChange={handleStatusChange}
            />
          )}

          {activeView === 'profile' && !selectedStudent && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-base font-semibold text-slate-900">
                Student record not found
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('students')}
                className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                Return to Student Directory
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Student Modal */}
      <StudentFormModal
        isOpen={formModalOpen}
        editingStudent={editingStudent}
        existingStudents={students}
        onClose={() => {
          setFormModalOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSaveStudent}
      />

      {/* Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg"
        >
          <CheckCircle2
            className="h-4 w-4 text-emerald-700 shrink-0"
            aria-hidden="true"
          />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
