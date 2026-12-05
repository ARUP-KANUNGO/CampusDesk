import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search, ChevronLeft, ChevronRight, Eye, Pencil, Trash2, X, Download } from 'lucide-react';
import {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  findStudentDuplicate,
  exportStudents,
  type Student,
  type StudentFilters,
} from '@/services/database';
import { getCourses, getDepartments } from '@/services/database';
import { StudentProfile } from '@/components/StudentProfile';
import { downloadCsv } from '@/utils/csv';
import { useAsync } from '@/hooks/useAsync';
import { useSettings } from '@/hooks/useSettings';
import { getErrorMessage } from '@/hooks/useAsync';
import {
  Card,
  PageHeader,
  Badge,
  LoadingBlock,
  ErrorBlock,
  EmptyState,
  Modal,
  ConfirmDialog,
} from '@/components/ui';
import { Field, TextInput, Select } from '@/components/forms';
import { initials, avatarColor } from '@/utils/format';
const GENDERS = ['Male', 'Female', 'Other'];
const STATUSES = ['Active', 'Inactive'];
const YEARS = ['2022-26', '2023-27', '2024-26', '2025-27', '2026-27'];

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  gender: 'Male',
  date_of_birth: '',
  department_id: '',
  course_id: '',
  enrollment_date: '',
  academic_year: '',
  status: 'Active',
  student_code: '',
};

type FormValues = typeof EMPTY_FORM;

export default function Students() {
  const { settings } = useSettings();
  const [filters, setFilters] = useState<StudentFilters>({
    search: '',
    departmentId: '',
    status: '',
    sortBy: 'created_at',
    sortDir: 'desc',
    page: 1,
    pageSize: 10,
  });
  const [searchInput, setSearchInput] = useState('');

  const departments = useAsync(() => getDepartments(), []);
  const courses = useAsync(() => getCourses(), []);
  const { data, loading, error, refetch } = useAsync(
    () => getStudents(filters),
    [
      filters.search,
      filters.departmentId,
      filters.status,
      filters.sortBy,
      filters.sortDir,
      filters.page,
    ],
  );

  // form state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // detail + delete state
  const [detail, setDetail] = useState<Student | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const courseOptions = useMemo(() => {
    const list = courses.data ?? [];
    if (!form.department_id) return list.map((c) => ({ value: c.id, label: c.name }));
    return list
      .filter((c) => c.department_id === form.department_id)
      .map((c) => ({ value: c.id, label: c.name }));
  }, [courses.data, form.department_id]);

  function set(key: keyof FormValues, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function openAdd() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, enrollment_date: new Date().toISOString().slice(0, 10) });
    setFormErrors({});
    setFormOpen(true);
  }

  function openEdit(s: Student) {
    setEditing(s);
    setForm({
      full_name: s.full_name,
      email: s.email,
      phone: s.phone ?? '',
      gender: s.gender,
      date_of_birth: s.date_of_birth ?? '',
      department_id: s.department_id ?? '',
      course_id: s.course_id ?? '',
      enrollment_date: s.enrollment_date ?? '',
      academic_year: s.academic_year ?? '',
      status: s.status,
      student_code: s.student_code,
    });
    setFormErrors({});
    setFormOpen(true);
  }

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      const s = await getStudentById(id);
      setDetail(s);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const all = await exportStudents(filters);
      downloadCsv(
        `students-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Student ID', 'Full Name', 'Email', 'Phone', 'Gender', 'Date of Birth', 'Department', 'Course', 'Enrollment Date', 'Academic Year', 'Status'],
        all.map((s) => [
          s.student_code,
          s.full_name,
          s.email,
          s.phone ?? '',
          s.gender,
          s.date_of_birth ?? '',
          s.department?.name ?? '',
          s.course?.name ?? '',
          s.enrollment_date ?? '',
          s.academic_year ?? '',
          s.status,
        ]),
      );
      const limited = all.length === 50000 ? ' (limited to 50,000)' : '';
      toast.success(`Exported ${all.length} student${all.length === 1 ? '' : 's'} to CSV${limited}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!form.full_name.trim()) errs.full_name = 'Full name is required.';
    else if (form.full_name.trim().length < 3) errs.full_name = 'Name must be at least 3 characters.';
    if (!form.email.trim()) errs.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errs.email = 'Enter a valid email address.';
    if (form.phone.trim() && !/^[+]?[\d\s()-]{7,15}$/.test(form.phone.trim()))
      errs.phone = 'Enter a valid phone number (7–15 digits).';
    if (form.date_of_birth) {
      const d = new Date(form.date_of_birth);
      const now = new Date();
      if (Number.isNaN(d.getTime()) || d > now)
        errs.date_of_birth = 'Date of birth cannot be in the future.';
      else if (now.getFullYear() - d.getFullYear() > 100)
        errs.date_of_birth = 'Date of birth is not realistic.';
    }
    if (form.enrollment_date) {
      const d = new Date(form.enrollment_date);
      if (Number.isNaN(d.getTime())) errs.enrollment_date = 'Enter a valid date.';
    }
    if (!form.department_id) errs.department_id = 'Select a department.';
    if (!form.course_id) errs.course_id = 'Select a course.';
    if (form.student_code.trim() && !/^[A-Za-z0-9-]+$/.test(form.student_code.trim()))
      errs.student_code = 'Use only letters, numbers and dashes.';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSave() {
    if (!validate() || !settings) return;
    setSaving(true);
    const duplicate = await findStudentDuplicate({
      email: form.email.trim().toLowerCase(),
      studentCode: editing ? form.student_code.trim() : form.student_code.trim() || undefined,
      excludeId: editing?.id,
    }).catch(() => null);
    if (duplicate === 'email') {
      setFormErrors((e) => ({ ...e, email: 'A student with this email already exists.' }));
      setSaving(false);
      toast.error('A student with this email already exists.');
      return;
    }
    if (duplicate === 'student_code') {
      setFormErrors((e) => ({ ...e, student_code: 'This student ID is already taken.' }));
      setSaving(false);
      toast.error('This student ID is already taken.');
      return;
    }
    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      gender: form.gender,
      date_of_birth: form.date_of_birth || null,
      department_id: form.department_id || null,
      course_id: form.course_id || null,
      enrollment_date: form.enrollment_date || null,
      academic_year: form.academic_year || null,
      status: form.status as 'Active' | 'Inactive',
      student_code: editing ? form.student_code : form.student_code.trim() || undefined,
    };
    try {
      if (editing) {
        await updateStudent(editing.id, payload);
        toast.success('Student updated successfully');
      } else {
        await createStudent(payload, settings as AppSettings);
        toast.success('Student added successfully');
      }
      setFormOpen(false);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteStudent(deleteTarget.id);
      toast.success('Student deleted');
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  function applySearch(e: React.FormEvent) {
    e.preventDefault();
    setFilters((f) => ({ ...f, search: searchInput, page: 1 }));
  }

  function resetFilters() {
    setSearchInput('');
    setFilters({
      search: '',
      departmentId: '',
      status: '',
      sortBy: 'created_at',
      sortDir: 'desc',
      page: 1,
      pageSize: 10,
    });
  }

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (filters.pageSize ?? 10)));
  const hasFilters = Boolean(filters.search || filters.departmentId || filters.status);

  function sortHeader(key: string, label: string) {
    const active = filters.sortBy === key;
    return (
      <button
        onClick={() =>
          setFilters((f) => ({
            ...f,
            sortBy: key,
            sortDir: active && f.sortDir === 'asc' ? 'desc' : 'asc',
            page: 1,
          }))
        }
        className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wide ${
          active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'
        }`}
      >
        {label}
        {active && <span aria-hidden>{filters.sortDir === 'asc' ? '↑' : '↓'}</span>}
      </button>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        subtitle={`${total} student${total === 1 ? '' : 's'} in records`}
        action={
          <div className="flex gap-3">
            <button
              onClick={handleExport}
              disabled={exporting || total === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Add Student
            </button>
          </div>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <form onSubmit={applySearch} className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, student ID or email…"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </form>
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={filters.departmentId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, departmentId: e.target.value, page: 1 }))
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="">All departments</option>
              {(departments.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" /> Reset
              </button>
            )}
          </div>
        </div>
      </Card>

      <Card>
        {loading ? (
          <LoadingBlock label="Loading students…" />
        ) : error ? (
          <ErrorBlock message={error} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'No students match your filters' : 'No students yet'}
            description={
              hasFilters
                ? 'Try adjusting your search or clearing the filters.'
                : 'Get started by adding your first student record.'
            }
            action={
              hasFilters ? (
                <button
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Reset filters
                </button>
              ) : (
                <button
                  onClick={openAdd}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" /> Add Student
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-5 py-3">{sortHeader('student_code', 'Student ID')}</th>
                    <th className="px-5 py-3">{sortHeader('full_name', 'Name')}</th>
                    <th className="hidden px-5 py-3 md:table-cell">Department</th>
                    <th className="hidden px-5 py-3 lg:table-cell">Course</th>
                    <th className="px-5 py-3">{sortHeader('status', 'Status')}</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                        {s.student_code}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarColor(s.full_name)}`}
                          >
                            {initials(s.full_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{s.full_name}</p>
                            <p className="truncate text-xs text-slate-500">{s.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-5 py-3.5 text-slate-600 md:table-cell">
                        {s.department?.name ?? '—'}
                      </td>
                      <td className="hidden px-5 py-3.5 text-slate-600 lg:table-cell">
                        {s.course?.name ?? '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge status={s.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openDetail(s.id)}
                            title="View"
                            className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openEdit(s)}
                            title="Edit"
                            className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(s)}
                            title="Delete"
                            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 sm:flex-row">
              <p className="text-xs text-slate-500">
                Showing {rows.length} of {total} student{total === 1 ? '' : 's'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={(filters.page ?? 1) <= 1}
                  onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}
                  className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs text-slate-600">
                  Page {filters.page} of {totalPages}
                </span>
                <button
                  disabled={(filters.page ?? 1) >= totalPages}
                  onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
                  className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Add / Edit modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Student' : 'Add Student'}
        width="max-w-2xl"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full Name" required error={formErrors.full_name}>
            <TextInput value={form.full_name} onChange={(v) => set('full_name', v)} placeholder="e.g. Aarav Sharma" />
          </Field>
          <Field label="Email" required error={formErrors.email}>
            <TextInput value={form.email} onChange={(v) => set('email', v)} placeholder="student@campus.edu" type="email" />
          </Field>
          <Field label="Phone Number" error={formErrors.phone}>
            <TextInput value={form.phone} onChange={(v) => set('phone', v)} placeholder="+91 98100 00000" />
          </Field>
          <Field label="Gender">
            <Select value={form.gender} onChange={(v) => set('gender', v)} options={GENDERS.map((g) => ({ value: g, label: g }))} />
          </Field>
          <Field label="Date of Birth" error={formErrors.date_of_birth}>
            <TextInput value={form.date_of_birth} onChange={(v) => set('date_of_birth', v)} type="date" />
          </Field>
          <Field label="Department" required error={formErrors.department_id}>
            <Select
              value={form.department_id}
              onChange={(v) => setForm((f) => ({ ...f, department_id: v, course_id: '' }))}
              placeholder="Select department"
              options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
          </Field>
          <Field label="Course" required error={formErrors.course_id}>
            <Select
              value={form.course_id}
              onChange={(v) => set('course_id', v)}
              placeholder="Select course"
              options={courseOptions}
            />
          </Field>
          <Field label="Enrollment Date" required error={formErrors.enrollment_date}>
            <TextInput value={form.enrollment_date} onChange={(v) => set('enrollment_date', v)} type="date" />
          </Field>
          <Field label="Academic Year">
            <Select
              value={form.academic_year}
              onChange={(v) => set('academic_year', v)}
              placeholder="Select year"
              options={YEARS.map((y) => ({ value: y, label: y }))}
            />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(v) => set('status', v)} options={STATUSES.map((s) => ({ value: s, label: s }))} />
          </Field>
          <Field label="Student ID" error={formErrors.student_code}>
            <TextInput
              value={form.student_code}
              onChange={(v) => set('student_code', v)}
              placeholder={
                settings?.auto_generate_student_id
                  ? 'Auto-generated if left empty'
                  : 'Enter student ID'
              }
            />
          </Field>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={() => setFormOpen(false)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Student'}
          </button>
        </div>
      </Modal>

      {/* Profile modal */}
      <StudentProfile
        student={detail}
        loading={detailLoading}
        onClose={() => setDetail(null)}
        onEdit={(s) => {
          setDetail(null);
          openEdit(s);
        }}
        onDelete={(s) => {
          setDeleteTarget(s);
          setDetail(null);
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete student"
        message={`Are you sure you want to delete ${deleteTarget?.full_name ?? ''} (${deleteTarget?.student_code ?? ''})? This action cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
