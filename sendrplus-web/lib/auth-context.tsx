"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { fetchCurrentAccount, logout as logoutAction } from "./auth";
import { getToken } from "./session";
import type { Account } from "./types";

interface AuthContextValue {
  account: Account | null;
  status: "loading" | "authenticated" | "unauthenticated";
  refresh: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  // No token means "unauthenticated" is already known at first render — deriving it here
  // (rather than via an effect) avoids a pointless loading flash and a synchronous setState
  // inside an effect.
  const [status, setStatus] = useState<AuthContextValue["status"]>(() =>
    getToken() ? "loading" : "unauthenticated"
  );

  // Used after login/signup (from event handlers, not effects), so its synchronous
  // early-return branch is fine here.
  const refresh = useCallback(async () => {
    if (!getToken()) {
      setAccount(null);
      setStatus("unauthenticated");
      return;
    }
    try {
      const current = await fetchCurrentAccount();
      setAccount(current);
      setStatus("authenticated");
    } catch {
      setAccount(null);
      setStatus("unauthenticated");
    }
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    fetchCurrentAccount()
      .then((current) => {
        if (cancelled) return;
        setAccount(current);
        setStatus("authenticated");
      })
      .catch(() => {
        if (cancelled) return;
        setAccount(null);
        setStatus("unauthenticated");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const logout = useCallback(() => {
    logoutAction();
    setAccount(null);
    setStatus("unauthenticated");
  }, []);

  return (
    <AuthContext.Provider value={{ account, status, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
