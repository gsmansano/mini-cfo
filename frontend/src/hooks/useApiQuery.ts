"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, isAbortError } from '@/lib/api';
import { useApi, useRole } from '@/state/session';

type QueryState<T> = {
  data: T | null;
  error: ApiError | null;
  isLoading: boolean;
  refetch: () => Promise<void>;
};

export function useApiQuery<T>(path: string, options: { enabled?: boolean } = {}): QueryState<T> {
  const { isReady } = useRole();
  const request = useApi();
  const enabled = (options.enabled ?? true) && isReady;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [isLoading, setIsLoading] = useState(enabled);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    if (!enabled) {
      setData(null);
      setError(null);
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsLoading(true);
    setError(null);
    try {
      const result = await request<T>(path, { signal: controller.signal });
      if (!controller.signal.aborted) setData(result);
    } catch (cause) {
      if (isAbortError(cause) || controller.signal.aborted) return;
      setData(null);
      setError(cause instanceof ApiError ? cause : new ApiError(0, 'INTERNAL_ERROR', String(cause)));
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, [enabled, path, request]);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return { data, error, isLoading, refetch: load };
}
