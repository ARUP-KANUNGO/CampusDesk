import { Database } from 'lucide-react';
import { isDatabaseConfigured } from '@/lib/supabase';

export default function ConfigError() {
  if (isDatabaseConfigured) return null;
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 ring-1 ring-blue-200">
          <Database className="h-6 w-6 text-blue-600" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">Database connection missing</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          CampusDesk is not receiving its database connection settings
          (<span className="font-mono text-xs">VITE_SUPABASE_URL</span>,{' '}
          <span className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</span>).
          Open the database panel in Bolt (the database icon at the top) and make
          sure a database is connected, then reload this page.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Reload
        </button>
      </div>
    </div>
  );
}
