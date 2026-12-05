import { ShieldAlert, LogOut, RotateCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export default function AccessDenied({ email }: { email?: string }) {
  const { signOut } = useAuth();
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 ring-1 ring-rose-200">
          <ShieldAlert className="h-6 w-6 text-rose-600" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">Access denied</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Your account ({email ?? 'unknown'}) is not authorized to use CampusDesk. Ask an
          administrator to add your account.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <RotateCw className="h-4 w-4" /> Try again
          </button>
        </div>
      </div>
    </div>
  );
}
