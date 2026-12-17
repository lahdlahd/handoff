"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// One small data layer for every screen. All amounts arrive in naira.

export class ApiError extends Error {
  constructor(message: string, public status: number, public node = false) {
    super(message);
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("No network. Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.", res.status, !!data.node);
  return data as T;
}

/** Loads a GET endpoint, optionally re-polling. Keeps the last good data while refreshing. */
export function useApi<T = any>(path: string | null, opts: { poll?: number; onUnauthorized?: () => void } = {}) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!path);
  const unauth = useRef(opts.onUnauthorized);
  unauth.current = opts.onUnauthorized;

  const load = useCallback(async () => {
    if (!path) return;
    try {
      const d = await api<T>(path);
      setData(d);
      setError(null);
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) unauth.current?.();
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setLoading(!!path);
    load();
    if (!opts.poll) return;
    const t = setInterval(load, opts.poll);
    return () => clearInterval(t);
  }, [load, opts.poll, path]);

  return { data, error, loading, reload: load, setData };
}

/** Wraps an action: tracks "in progress" and the plain-words error under the button. */
export function useAction<A extends unknown[], R>(fn: (...a: A) => Promise<R>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async (...a: A): Promise<R | undefined> => {
      setBusy(true);
      setError(null);
      try {
        return await fn(...a);
      } catch (e) {
        setError((e as Error).message);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [fn]
  );
  return { run, busy, error, setError };
}

// Browser storage is a convenience only: it can be empty or unavailable.
export const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, v: string) {
    try {
      localStorage.setItem(key, v);
    } catch {
      /* private mode */
    }
  },
};
