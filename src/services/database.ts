import { supabase } from '@/lib/supabase';

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  student_count?: number;
  course_count?: number;
}

export interface Course {
  id: string;
  name: string;
  code: string;
  department_id: string | null;
  duration: string;
  created_at: string;
  updated_at: string;
  department?: { id: string; name: string; code: string } | null;
  student_count?: number;
}

export interface Student {
  id: string;
  student_code: string;
  full_name: string;
  email: string;
  phone: string | null;
  gender: string;
  date_of_birth: string | null;
  department_id: string | null;
  course_id: string | null;
  enrollment_date: string | null;
  academic_year: string | null;
  status: 'Active' | 'Inactive';
  created_at: string;
  updated_at: string;
  department?: { id: string; name: string; code: string } | null;
  course?: { id: string; name: string; code: string } | null;
}

export interface StudentFilters {
  search?: string;
  departmentId?: string;
  status?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface AppSettings {
  institution_name: string;
  academic_year: string;
  auto_generate_student_id: boolean;
  student_id_prefix: string;
  student_id_padding: number;
  student_id_sequence: number;
}

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalCourses: number;
  totalDepartments: number;
  recentStudents: Student[];
  studentsByDepartment: { name: string; count: number }[];
  enrollmentByYear: { year: string; count: number }[];
}

// ---------- Departments ----------

export async function getDepartments(): Promise<Department[]> {
  const [deptRes, countsRes] = await Promise.all([
    supabase.from('departments').select('*').order('name'),
    supabase.from('students').select('department_id'),
  ]);
  if (deptRes.error) throw deptRes.error;
  const counts = new Map<string, number>();
  for (const row of countsRes.data ?? []) {
    const key = row.department_id;
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return (deptRes.data ?? []).map((d) => ({
    ...d,
    student_count: counts.get(d.id) ?? 0,
  }));
}

export async function createDepartment(
  payload: Pick<Department, 'name' | 'code' | 'description'>,
): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateDepartment(
  id: string,
  payload: Partial<Pick<Department, 'name' | 'code' | 'description'>>,
): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDepartment(id: string): Promise<void> {
  const { count, error } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('department_id', id);
  if (error) throw error;
  if ((count ?? 0) > 0) {
    throw new Error('Cannot delete: students are still assigned to this department.');
  }
  const { error: delError } = await supabase.from('departments').delete().eq('id', id);
  if (delError) throw delError;
}

// ---------- Courses ----------

export async function getCourses(): Promise<Course[]> {
  const [courseRes, countsRes] = await Promise.all([
    supabase
      .from('courses')
      .select('*, department:department_id(id, name, code)')
      .order('name'),
    supabase.from('students').select('course_id'),
  ]);
  if (courseRes.error) throw courseRes.error;
  const counts = new Map<string, number>();
  for (const row of countsRes.data ?? []) {
    const key = row.course_id;
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return ((courseRes.data ?? []) as Course[]).map((c) => ({
    ...c,
    student_count: counts.get(c.id) ?? 0,
  }));
}

export async function createCourse(
  payload: Pick<Course, 'name' | 'code' | 'department_id' | 'duration'>,
): Promise<Course> {
  const { data, error } = await supabase
    .from('courses')
    .insert(payload)
    .select('*, department:department_id(id, name, code)')
    .single();
  if (error) throw error;
  return data as Course;
}

export async function updateCourse(
  id: string,
  payload: Partial<Pick<Course, 'name' | 'code' | 'department_id' | 'duration'>>,
): Promise<Course> {
  const { data, error } = await supabase
    .from('courses')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, department:department_id(id, name, code)')
    .single();
  if (error) throw error;
  return data as Course;
}

export async function deleteCourse(id: string): Promise<void> {
  const { count, error } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('course_id', id);
  if (error) throw error;
  if ((count ?? 0) > 0) {
    throw new Error('Cannot delete: students are still enrolled in this course.');
  }
  const { error: delError } = await supabase.from('courses').delete().eq('id', id);
  if (delError) throw delError;
}

// ---------- Students ----------

export interface StudentQueryResult {
  rows: Student[];
  total: number;
}

export async function getStudents(
  filters: StudentFilters = {},
): Promise<StudentQueryResult> {
  const {
    search = '',
    departmentId = '',
    status = '',
    sortBy = 'created_at',
    sortDir = 'desc',
    page = 1,
    pageSize = 10,
  } = filters;

  let query = supabase
    .from('students')
    .select('*, department:department_id(id, name, code), course:course_id(id, name, code)', {
      count: 'exact',
    });

  if (search.trim()) {
    const term = search.trim().replace(/[%,()]/g, '');
    query = query.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%,student_code.ilike.%${term}%`,
    );
  }
  if (departmentId) query = query.eq('department_id', departmentId);
  if (status) query = query.eq('status', status);

  const from = (page - 1) * pageSize;
  query = query
    .order(sortBy, { ascending: sortDir === 'asc' })
    .range(from, from + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as Student[], total: count ?? 0 };
}

export async function getStudentById(id: string): Promise<Student | null> {
  const { data, error } = await supabase
    .from('students')
    .select('*, department:department_id(id, name, code), course:course_id(id, name, code)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as Student) ?? null;
}

export interface StudentPayload {
  full_name: string;
  email: string;
  phone: string | null;
  gender: string;
  date_of_birth: string | null;
  department_id: string | null;
  course_id: string | null;
  enrollment_date: string | null;
  academic_year: string | null;
  status: 'Active' | 'Inactive';
  student_code?: string;
}

export async function createStudent(
  payload: StudentPayload,
  settings: AppSettings,
): Promise<Student> {
  let studentCode = payload.student_code?.trim();
  if (!studentCode) {
    if (!settings.auto_generate_student_id) {
      throw new Error('Student ID is required (auto-generation is disabled).');
    }
    const next = await getNextStudentSequence();
    studentCode = formatStudentCode(settings, next);
  }

  const { data, error } = await supabase
    .from('students')
    .insert({ ...payload, student_code: studentCode })
    .select('*, department:department_id(id, name, code), course:course_id(id, name, code)')
    .single();
  if (error) throw error;
  await bumpStudentSequence();
  return data as Student;
}

async function getNextStudentSequence(): Promise<number> {
  const { data, error } = await supabase
    .from('settings')
    .select('student_id_sequence')
    .single();
  if (error) throw error;
  return data.student_id_sequence;
}

async function bumpStudentSequence(): Promise<void> {
  const { data, error } = await supabase
    .from('settings')
    .select('student_id_sequence')
    .single();
  if (error) return;
  await supabase
    .from('settings')
    .update({ student_id_sequence: (data.student_id_sequence ?? 1) + 1 })
    .eq('single_row', 'single');
}

function formatStudentCode(settings: AppSettings, seq: number): string {
  const pad = settings.student_id_padding || 4;
  return `${settings.student_id_prefix}${String(seq).padStart(pad, '0')}`;
}

export async function updateStudent(
  id: string,
  payload: StudentPayload,
): Promise<Student> {
  const { student_code, ...rest } = payload;
  const update = student_code?.trim() ? { ...rest, student_code: student_code.trim() } : rest;
  const { data, error } = await supabase
    .from('students')
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, department:department_id(id, name, code), course:course_id(id, name, code)')
    .single();
  if (error) throw error;
  return data as Student;
}

export async function deleteStudent(id: string): Promise<void> {
  const { error } = await supabase.from('students').delete().eq('id', id);
  if (error) throw error;
}

export async function findStudentDuplicate(
  opts: { email: string; studentCode?: string; excludeId?: string },
): Promise<'email' | 'student_code' | null> {
  const base = supabase.from('students').select('id, email, student_code');
  const { data: emailHit, error: emailErr } = await base
    .eq('email', opts.email)
    .maybeSingle();
  if (emailErr) throw emailErr;
  if (emailHit && emailHit.id !== opts.excludeId) return 'email';
  if (opts.studentCode) {
    const { data: codeHit, error: codeErr } = await base
      .eq('student_code', opts.studentCode)
      .maybeSingle();
    if (codeErr) throw codeErr;
    if (codeHit && codeHit.id !== opts.excludeId) return 'student_code';
  }
  return null;
}

export interface ActivityEntry {
  id: string;
  action: 'created' | 'updated' | 'deleted';
  entity: string;
  entity_label: string;
  created_at: string;
}

export async function getRecentActivity(limit = 8): Promise<ActivityEntry[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as ActivityEntry[];
}

// ---------- Settings ----------

export async function getSettings(): Promise<AppSettings | null> {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateSettings(payload: AppSettings): Promise<AppSettings> {
  const { data, error } = await supabase
    .from('settings')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('single_row', 'single')
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ---------- Dashboard ----------

export async function getDashboardStats(): Promise<DashboardStats> {
  const [studentsRes, activeRes, coursesRes, departmentsRes, recentRes, byDeptRes, byYearRes] =
    await Promise.all([
      supabase.from('students').select('id', { count: 'exact', head: true }),
      supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'Active'),
      supabase.from('courses').select('id', { count: 'exact', head: true }),
      supabase.from('departments').select('id', { count: 'exact', head: true }),
      supabase
        .from('students')
        .select('*, department:department_id(id, name, code), course:course_id(id, name, code)')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('students').select('department_id'),
      supabase.from('students').select('enrollment_date'),
    ]);

  const firstError = [studentsRes, activeRes, coursesRes, departmentsRes, recentRes].find(
    (r) => r.error,
  )?.error;
  if (firstError) throw firstError;

  const departments = await getDepartments();
  const deptCount = new Map<string, number>();
  for (const row of byDeptRes.data ?? []) {
    const key = row.department_id;
    if (key) deptCount.set(key, (deptCount.get(key) ?? 0) + 1);
  }
  const studentsByDepartment = departments.map((d) => ({
    name: d.name,
    count: deptCount.get(d.id) ?? 0,
  }));

  const yearCount = new Map<string, number>();
  for (const row of byYearRes.data ?? []) {
    if (row.enrollment_date) {
      const year = row.enrollment_date.slice(0, 4);
      yearCount.set(year, (yearCount.get(year) ?? 0) + 1);
    }
  }
  const enrollmentByYear = [...yearCount.entries()]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year.localeCompare(b.year));

  return {
    totalStudents: studentsRes.count ?? 0,
    activeStudents: activeRes.count ?? 0,
    totalCourses: coursesRes.count ?? 0,
    totalDepartments: departmentsRes.count ?? 0,
    recentStudents: (recentRes.data ?? []) as Student[],
    studentsByDepartment,
    enrollmentByYear,
  };
}
