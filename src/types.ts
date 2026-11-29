export type NavView = 'dashboard' | 'students' | 'departments' | 'profile';

export type StudentStatus = 'Active' | 'On Leave' | 'Inactive' | 'Graduated';

export type YearLevel = '1st Year' | '2nd Year' | '3rd Year' | '4th Year';

export interface CourseRecord {
  code: string;
  title: string;
  credits: number;
  grade: string;
}

export interface Student {
  id: string;
  studentId: string;
  name: string;
  email: string;
  phone: string;
  program: string;
  department: string;
  yearLevel: YearLevel;
  status: StudentStatus;
  gpa: number;
  creditsCompleted: number;
  enrollmentDate: string;
  advisor: string;
  campusLocation: string;
  courses: CourseRecord[];
}

export interface ProgramOption {
  name: string;
  department: string;
}
