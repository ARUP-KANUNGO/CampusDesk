import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, GraduationCap, IdCard } from 'lucide-react';
import { getSettings, updateSettings, type AppSettings } from '@/services/database';
import { useAsync, getErrorMessage } from '@/hooks/useAsync';
import { Card, PageHeader, LoadingBlock, ErrorBlock } from '@/components/ui';
import { Field, TextInput, Select } from '@/components/forms';

const YEARS = ['2025-26', '2026-27', '2027-28', '2028-29'];

export default function Settings() {
  const { data, loading, error, refetch } = useAsync(() => getSettings(), []);
  const [form, setForm] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (loading) return <LoadingBlock label="Loading settings…" />;
  if (error || !form) return <ErrorBlock message={error ?? 'Settings not found.'} />;

  function set<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  async function handleSave() {
    if (!form) return;
    if (!form.institution_name.trim()) {
      toast.error('Institution name is required.');
      return;
    }
    setSaving(true);
    try {
      await updateSettings(form);
      toast.success('Settings saved');
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Institution preferences and student ID configuration"
        action={
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save Changes'}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">Institution</h2>
              <p className="text-xs text-slate-500">Shown across the dashboard</p>
            </div>
          </div>
          <div className="space-y-4">
            <Field label="Institution Name" required>
              <TextInput
                value={form.institution_name}
                onChange={(v) => set('institution_name', v)}
                placeholder="e.g. CampusDesk Academy"
              />
            </Field>
            <Field label="Current Academic Year">
              <Select
                value={form.academic_year}
                onChange={(v) => set('academic_year', v)}
                options={YEARS.map((y) => ({ value: y, label: y }))}
              />
            </Field>
          </div>
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <IdCard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">Student ID Generation</h2>
              <p className="text-xs text-slate-500">Applied when adding a new student</p>
            </div>
          </div>
          <div className="space-y-4">
            <label className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">Auto-generate student IDs</span>
              <button
                role="switch"
                aria-checked={form.auto_generate_student_id}
                onClick={() => set('auto_generate_student_id', !form.auto_generate_student_id)}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  form.auto_generate_student_id ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    form.auto_generate_student_id ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <Field label="ID Prefix">
                <TextInput
                  value={form.student_id_prefix}
                  onChange={(v) => set('student_id_prefix', v.toUpperCase())}
                  placeholder="STU"
                />
              </Field>
              <Field label="Number Padding">
                <Select
                  value={String(form.student_id_padding)}
                  onChange={(v) => set('student_id_padding', Number(v))}
                  options={[3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} digits` }))}
                />
              </Field>
            </div>
            <Field label="Next Number">
              <TextInput
                value={String(form.student_id_sequence)}
                onChange={(v) => {
                  const n = Number(v.replace(/\D/g, ''));
                  set('student_id_sequence', Number.isNaN(n) ? 1 : Math.max(1, n));
                }}
              />
            </Field>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Preview:{' '}
              <span className="font-mono font-semibold text-slate-700">
                {form.student_id_prefix}
                {String(form.student_id_sequence).padStart(form.student_id_padding, '0')}
              </span>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
