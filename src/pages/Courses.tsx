import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, BookOpen } from 'lucide-react';
import {
  getCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  getDepartments,
  type Course,
} from '@/services/database';
import { useAsync, getErrorMessage } from '@/hooks/useAsync';
import {
  Card,
  PageHeader,
  LoadingBlock,
  ErrorBlock,
  EmptyState,
  Modal,
  ConfirmDialog,
  Spinner,
} from '@/components/ui';
import { Field, TextInput, Select } from '@/components/forms';
import { useSettings } from '@/hooks/useSettings';

const DURATIONS = ['1 Year', '2 Years', '3 Years', '4 Years', '5 Years'];

const EMPTY_FORM = { name: '', code: '', department_id: '', duration: '4 Years' };

export default function Courses() {
  const { refetch: bumpSettings } = useSettings();
  const departments = useAsync(() => getDepartments(), []);
  const { data, loading, error, refetch } = useAsync(() => getCourses(), []);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormOpen(true);
  }

  function openEdit(c: Course) {
    setEditing(c);
    setForm({
      name: c.name,
      code: c.code,
      department_id: c.department_id ?? '',
      duration: c.duration,
    });
    setFormErrors({});
    setFormOpen(true);
  }

  async function handleSave() {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Course name is required.';
    if (!form.code.trim()) errs.code = 'Course code is required.';
    if (!form.department_id) errs.department_id = 'Select a department.';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      department_id: form.department_id || null,
      duration: form.duration,
    };
    try {
      if (editing) {
        await updateCourse(editing.id, payload);
        toast.success('Course updated successfully');
      } else {
        await createCourse(payload);
        toast.success('Course added successfully');
      }
      setFormOpen(false);
      bumpSettings();
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCourse(deleteTarget.id);
      toast.success('Course deleted');
      setDeleteTarget(null);
      bumpSettings();
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses"
        subtitle={`${data?.length ?? 0} course${data?.length === 1 ? '' : 's'} offered`}
        action={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Course
          </button>
        }
      />

      <Card>
        {loading ? (
          <LoadingBlock label="Loading courses…" />
        ) : error ? (
          <ErrorBlock message={error} />
        ) : (data ?? []).length === 0 ? (
          <EmptyState
            title="No courses yet"
            description="Add your first course to start enrolling students."
            action={
              <button
                onClick={openAdd}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" /> Add Course
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Course</th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Code</th>
                  <th className="hidden px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:table-cell">Department</th>
                  <th className="hidden px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:table-cell">Duration</th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Enrolled</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data ?? []).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <BookOpen className="h-4 w-4" />
                        </div>
                        <span className="font-medium text-slate-900">{c.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{c.code}</td>
                    <td className="hidden px-5 py-3.5 text-slate-600 sm:table-cell">
                      {c.department?.name ?? '—'}
                    </td>
                    <td className="hidden px-5 py-3.5 text-slate-600 md:table-cell">{c.duration}</td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {c.student_count ?? 0} student{(c.student_count ?? 0) === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(c)}
                          title="Edit"
                          className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(c)}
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
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Course' : 'Add Course'}>
        <div className="space-y-4">
          <Field label="Course Name" required error={formErrors.name}>
            <TextInput value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="e.g. B.Tech Computer Science" />
          </Field>
          <Field label="Course Code" required error={formErrors.code}>
            <TextInput value={form.code} onChange={(v) => setForm((f) => ({ ...f, code: v.toUpperCase() }))} placeholder="e.g. BTCS" />
          </Field>
          <Field label="Department" required error={formErrors.department_id}>
            <Select
              value={form.department_id}
              onChange={(v) => setForm((f) => ({ ...f, department_id: v }))}
              placeholder="Select department"
              options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
          </Field>
          <Field label="Duration">
            <Select
              value={form.duration}
              onChange={(v) => setForm((f) => ({ ...f, duration: v }))}
              options={DURATIONS.map((d) => ({ value: d, label: d }))}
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
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Course'}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete course"
        message={`Are you sure you want to delete "${deleteTarget?.name ?? ''}"? Courses with enrolled students cannot be deleted.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20">
          <Spinner className="h-8 w-8" />
        </div>
      )}
    </div>
  );
}
