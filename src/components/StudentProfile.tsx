import { Pencil, Trash2, Mail, Phone, MapPin, CalendarDays, BookOpen, GraduationCap } from 'lucide-react';
import type { Student } from '@/services/database';
import { Badge, Modal, LoadingBlock } from '@/components/ui';
import { formatDate, initials } from '@/utils/format';

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm font-medium text-slate-800">{value}</p>
      </div>
    </div>
  );
}

export function StudentProfile({
  student,
  loading,
  onClose,
  onEdit,
  onDelete,
}: {
  student: Student | null;
  loading: boolean;
  onClose: () => void;
  onEdit: (s: Student) => void;
  onDelete: (s: Student) => void;
}) {
  return (
    <Modal open={loading || !!student} onClose={onClose} title="Student Profile" width="max-w-2xl">
      {loading || !student ? (
        <LoadingBlock />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col items-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-center sm:flex-row sm:text-left">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/20 text-xl font-bold text-white ring-2 ring-white/40">
              {initials(student.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold text-white">{student.full_name}</p>
              <p className="font-mono text-xs text-blue-100">{student.student_code}</p>
            </div>
            <Badge status={student.status} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InfoRow icon={Mail} label="Email" value={student.email} />
            <InfoRow icon={Phone} label="Phone" value={student.phone ?? 'Not provided'} />
            <InfoRow icon={GraduationCap} label="Gender" value={student.gender} />
            <InfoRow icon={CalendarDays} label="Date of Birth" value={formatDate(student.date_of_birth)} />
            <InfoRow icon={MapPin} label="Department" value={student.department?.name ?? 'Not assigned'} />
            <InfoRow icon={BookOpen} label="Course" value={student.course?.name ?? 'Not assigned'} />
            <InfoRow icon={CalendarDays} label="Enrollment Date" value={formatDate(student.enrollment_date)} />
            <InfoRow icon={GraduationCap} label="Academic Year" value={student.academic_year ?? 'Not set'} />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              onClick={() => onDelete(student)}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" /> Delete Student
            </button>
            <button
              onClick={() => onEdit(student)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Pencil className="h-4 w-4" /> Edit Student
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
