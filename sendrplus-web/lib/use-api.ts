"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api-client";

interface UseApiResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

function toMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}

/** Fetches once on mount and exposes `refetch` for user-triggered reloads (e.g. after a create/revoke action). */
export function useApi<T>(fetcher: () => Promise<T>): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Ref so the mount effect doesn't need `fetcher` in its deps (callers pass a fresh
  // closure every render) without risking a stale fetcher on refetch. Updated in an effect,
  // not during render, per the rules of hooks (refs are for effects/handlers, not render).
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    fetcherRef.current()
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((err) => {
        setError(toMessage(err));
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetcherRef.current()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(toMessage(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading, error, refetch };
}
