import { useCallback, useEffect, useState } from 'react';

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fn()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { data, loading, error, refetch, setError };
}

export function getErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message: unknown }).message);
    if (msg.includes('duplicate key') && msg.includes('students_email')) {
      return 'A student with this email already exists.';
    }
    if (msg.includes('violates foreign key constraint')) {
      return 'This record is still in use by other records and cannot be deleted.';
    }
    if (msg.includes('duplicate key') && msg.includes('students_student_code_key')) {
      return 'A student with this ID already exists.';
    }
    if (msg.includes('duplicate key') && msg.includes('departments_code_key')) {
      return 'A department with this code already exists.';
    }
    if (msg.includes('duplicate key') && msg.includes('courses_code_key')) {
      return 'A course with this code already exists.';
    }
    return msg;
  }
  return 'Something went wrong. Please try again.';
}
