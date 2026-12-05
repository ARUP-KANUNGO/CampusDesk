import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  BookOpen,
  Building2,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { getDashboardStats, getRecentActivity } from '@/services/database';
import { useAsync } from '@/hooks/useAsync';
import { Card, LoadingBlock, ErrorBlock, Badge } from '@/components/ui';
import { formatDate, formatDateTime, initials, avatarColor } from '@/utils/format';
import { useSettings } from '@/hooks/useSettings';
import { useAuth } from '@/hooks/useAuth';

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  sub: string;
  icon: typeof Users;
  tone: string;
}) {
  return (
    <Card className="p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{sub}</p>
        </div>
        <div className={`rounded-lg p-2.5 ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { data, loading, error } = useAsync(
    () => Promise.all([getDashboardStats(), getRecentActivity(6)]),
    [],
  );
  const { settings } = useSettings();
  const { session } = useAuth();
  const adminName = session?.user.email?.split('@')[0] ?? 'Admin';

  if (loading) return <LoadingBlock label="Loading dashboard…" />;
  if (error || !data) return <ErrorBlock message={error ?? 'Failed to load dashboard.'} />;

  const [stats, activity] = data;

  const maxDept = Math.max(1, ...stats.studentsByDepartment.map((d) => d.count));
  const maxYear = Math.max(1, ...stats.enrollmentByYear.map((e) => e.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Welcome back, {adminName}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Here's what's happening at {settings?.institution_name ?? 'your institution'} today.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Students"
          value={stats.totalStudents}
          sub="All enrolled students"
          icon={Users}
          tone="bg-blue-50 text-blue-600"
        />
        <StatCard
          label="Active Students"
          value={stats.activeStudents}
          sub="Currently studying"
          icon={UserCheck}
          tone="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Total Courses"
          value={stats.totalCourses}
          sub="Across all departments"
          icon={BookOpen}
          tone="bg-amber-50 text-amber-600"
        />
        <StatCard
          label="Total Departments"
          value={stats.totalDepartments}
          sub="Academic departments"
          icon={Building2}
          tone="bg-violet-50 text-violet-600"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Students by Department</h2>
          {stats.studentsByDepartment.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No departments yet.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {stats.studentsByDepartment.map((d) => (
                <div key={d.name}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="truncate pr-2 text-slate-700">{d.name}</span>
                    <span className="font-semibold text-slate-900">{d.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                      style={{ width: `${(d.count / maxDept) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Enrollment Overview</h2>
          <p className="text-xs text-slate-500">Students enrolled per year</p>
          {stats.enrollmentByYear.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No enrollment data yet.</p>
          ) : (
            <div className="mt-6 flex h-44 items-end gap-6 px-2">
              {stats.enrollmentByYear.map((e) => (
                <div key={e.year} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">{e.count}</span>
                  <div
                    className="w-full max-w-[64px] rounded-t-lg bg-gradient-to-t from-blue-600 to-indigo-400 transition-all duration-500"
                    style={{ height: `${Math.max(6, (e.count / maxYear) * 140)}px` }}
                  />
                  <span className="text-xs text-slate-500">{e.year}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
        </div>
        {activity.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No activity yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activity.map((a) => (
              <li key={a.id} className="flex items-center gap-4 px-5 py-3">
                <div
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    a.action === 'created'
                      ? 'bg-emerald-500'
                      : a.action === 'updated'
                        ? 'bg-blue-500'
                        : 'bg-rose-500'
                  }`}
                />
                <p className="flex-1 truncate text-sm text-slate-700">
                  <span className="capitalize">{a.entity}</span>{' '}
                  <span className="font-medium">{a.entity_label}</span>{' '}
                  {a.action === 'created' ? 'added' : a.action}
                  {a.actor_email && (
                    <span className="text-slate-400"> · by {a.actor_email}</span>
                  )}
                </p>
                <span className="shrink-0 text-xs text-slate-400">{formatDateTime(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Recently Added Students</h2>
          <Link
            to="/students"
            className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {stats.recentStudents.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-slate-500">No students have been added yet.</p>
            <Link
              to="/students"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Add first student
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {stats.recentStudents.map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-3.5">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${avatarColor(s.full_name)}`}
                >
                  {initials(s.full_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{s.full_name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {s.student_code} · {s.course?.name ?? 'No course'}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-xs text-slate-500">Enrolled</p>
                  <p className="text-xs font-medium text-slate-700">
                    {formatDate(s.enrollment_date)}
                  </p>
                </div>
                <Badge status={s.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
