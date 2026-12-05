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
    supabase.rpc('get_department_counts'),
  ]);
  if (deptRes.error) throw deptRes.error;
  if (countsRes.error) throw countsRes.error;
  const counts = new Map<string, { student_count: number; course_count: number }>();
  for (const row of countsRes.data ?? []) {
    counts.set(row.id, {
      student_count: row.student_count ?? 0,
      course_count: row.course_count ?? 0,
    });
  }
  return (deptRes.data ?? []).map((d) => ({
    ...d,
    student_count: counts.get(d.id)?.student_count ?? 0,
    course_count: counts.get(d.id)?.course_count ?? 0,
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
  const [studentsRes, coursesRes] = await Promise.all([
    supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('department_id', id),
    supabase
      .from('courses')
      .select('id', { count: 'exact', head: true })
      .eq('department_id', id),
  ]);
  if (studentsRes.error) throw studentsRes.error;
  if (coursesRes.error) throw coursesRes.error;
  if ((studentsRes.count ?? 0) > 0) {
    throw new Error('Cannot delete: students are still assigned to this department.');
  }
  if ((coursesRes.count ?? 0) > 0) {
    throw new Error('Cannot delete: courses still belong to this department.');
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
    supabase.rpc('get_course_counts'),
  ]);
  if (courseRes.error) throw courseRes.error;
  if (countsRes.error) throw countsRes.error;
  const counts = new Map<string, number>();
  for (const row of countsRes.data ?? []) {
    counts.set(row.id, row.student_count ?? 0);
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

function applyStudentFilters<
  Q extends { or(filters: string): Q; eq(column: string, value: string): Q },
>(query: Q, filters: StudentFilters): Q {
  const { search = '', departmentId = '', status = '' } = filters;
  if (search.trim()) {
    const term = search
      .trim()
      .slice(0, 100)
      .replace(/[^\p{L}\p{N}\s@._'+-]/gu, '');
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,email.ilike.%${term}%,student_code.ilike.%${term}%`,
      );
    }
  }
  if (departmentId) query = query.eq('department_id', departmentId);
  if (status) query = query.eq('status', status);
  return query;
}

const STUDENT_SELECT = '*, department:department_id(id, name, code), course:course_id(id, name, code)';

export async function getStudents(
  filters: StudentFilters = {},
): Promise<StudentQueryResult> {
  const {
    sortBy = 'created_at',
    sortDir = 'desc',
    page = 1,
    pageSize = 10,
  } = filters;

  let query = supabase
    .from('students')
    .select(STUDENT_SELECT, { count: 'exact' });

  query = applyStudentFilters(query, filters);

  const from = (page - 1) * pageSize;
  query = query
    .order(sortBy, { ascending: sortDir === 'asc' })
    .order('id', { ascending: true })
    .range(from, from + pageSize - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as Student[], total: count ?? 0 };
}

export async function exportStudents(
  filters: StudentFilters = {},
): Promise<Student[]> {
  const BATCH = 1000;
  const MAX = 50000;
  const all: Student[] = [];
  let from = 0;
  while (from < MAX) {
    let query = supabase.from('students').select(STUDENT_SELECT);
    query = applyStudentFilters(query, filters);
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + BATCH - 1);
    if (error) throw error;
    const batch = (data ?? []) as Student[];
    all.push(...batch);
    if (batch.length < BATCH) break;
    from += BATCH;
  }
  return all;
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

export async function createStudent(payload: StudentPayload): Promise<Student> {
  const studentCode = payload.student_code?.trim();
  const insert = studentCode ? { ...payload, student_code: studentCode } : payload;

  const { data, error } = await supabase
    .from('students')
    .insert(insert)
    .select(STUDENT_SELECT)
    .single();
  if (error) throw error;
  return data as Student;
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
  entity: 'student' | 'course' | 'department';
  entity_label: string;
  actor_email: string | null;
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

interface DashboardStatsJson {
  totalStudents: number | null;
  activeStudents: number | null;
  totalCourses: number | null;
  totalDepartments: number | null;
  studentsByDepartment: { name: string; count: number }[] | null;
  enrollmentByYear: { year: string; count: number }[] | null;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [statsRes, recentRes] = await Promise.all([
    supabase.rpc('get_dashboard_stats'),
    supabase
      .from('students')
      .select(STUDENT_SELECT)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  if (statsRes.error) throw statsRes.error;
  if (recentRes.error) throw recentRes.error;

  const stats = (statsRes.data ?? {}) as DashboardStatsJson;

  return {
    totalStudents: stats.totalStudents ?? 0,
    activeStudents: stats.activeStudents ?? 0,
    totalCourses: stats.totalCourses ?? 0,
    totalDepartments: stats.totalDepartments ?? 0,
    recentStudents: (recentRes.data ?? []) as Student[],
    studentsByDepartment: stats.studentsByDepartment ?? [],
    enrollmentByYear: stats.enrollmentByYear ?? [],
  };
}
