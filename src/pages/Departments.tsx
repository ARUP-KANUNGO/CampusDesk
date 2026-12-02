import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Building2, Users, BookOpen } from 'lucide-react';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getCourses,
  type Department,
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
} from '@/components/ui';
import { Field, TextInput } from '@/components/forms';

const EMPTY_FORM = { name: '', code: '', description: '' };

export default function Departments() {
  const courses = useAsync(() => getCourses(), []);
  const { data, loading, error, refetch } = useAsync(() => getDepartments(), []);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormOpen(true);
  }

  function openEdit(d: Department) {
    setEditing(d);
    setForm({ name: d.name, code: d.code, description: d.description ?? '' });
    setFormErrors({});
    setFormOpen(true);
  }

  async function handleSave() {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Department name is required.';
    if (!form.code.trim()) errs.code = 'Department code is required.';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      description: form.description.trim() || null,
    };
    try {
      if (editing) {
        await updateDepartment(editing.id, payload);
        toast.success('Department updated successfully');
      } else {
        await createDepartment(payload);
        toast.success('Department added successfully');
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
      await deleteDepartment(deleteTarget.id);
      toast.success('Department deleted');
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        subtitle={`${data?.length ?? 0} department${data?.length === 1 ? '' : 's'} in the institution`}
        action={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Department
          </button>
        }
      />

      {loading ? (
        <LoadingBlock label="Loading departments…" />
      ) : error ? (
        <Card>
          <ErrorBlock message={error} />
        </Card>
      ) : (data ?? []).length === 0 ? (
        <Card>
          <EmptyState
            title="No departments yet"
            description="Create your first department to organize students and courses."
            action={
              <button
                onClick={openAdd}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" /> Add Department
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(data ?? []).map((d) => {
            const courseCount = (courses.data ?? []).filter(
              (c) => c.department_id === d.id,
            ).length;
            return (
              <Card key={d.id} className="flex flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{d.name}</p>
                      <p className="font-mono text-xs text-slate-500">{d.code}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(d)}
                      title="Edit"
                      className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(d)}
                      title="Delete"
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">
                  {d.description || 'No description provided.'}
                </p>
                <div className="mt-4 flex gap-4 border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <Users className="h-3.5 w-3.5 text-blue-500" />
                    {d.student_count ?? 0} student{(d.student_count ?? 0) === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <BookOpen className="h-3.5 w-3.5 text-amber-500" />
                    {courseCount} course{courseCount === 1 ? '' : 's'}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Department' : 'Add Department'}>
        <div className="space-y-4">
          <Field label="Department Name" required error={formErrors.name}>
            <TextInput value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="e.g. Computer Science" />
          </Field>
          <Field label="Department Code" required error={formErrors.code}>
            <TextInput value={form.code} onChange={(v) => setForm((f) => ({ ...f, code: v.toUpperCase() }))} placeholder="e.g. CSE" />
          </Field>
          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder="Brief description of the department…"
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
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
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Department'}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete department"
        message={`Are you sure you want to delete "${deleteTarget?.name ?? ''}"? Departments with assigned students cannot be deleted.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
