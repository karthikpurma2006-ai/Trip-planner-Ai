"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getToken, setToken } from "@/lib/api";
import type { HealthStatus, User } from "@/types";

export interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  health: HealthStatus | null;
  isDemoMode: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string, homeCity?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  notify: (text: string, type?: "success" | "error" | "info") => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: "success" | "error" | "info" = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<User>("/api/auth/me");
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    apiFetch<HealthStatus>("/api/health")
      .then(setHealth)
      .catch(() => {
        setHealth({
          status: "offline",
          app_name: "Google Maps AI",
          version: "1.0.0",
          mode: "demo",
          demo_mode: true,
          ai_live: false,
          maps_live: false,
          gemini_model: "demo_orchestrator",
          mcp: { enabled: false, transport: "stdio", has_maps_key: false, mode: "adapter_demo_fallback" },
        });
      });
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(res.access_token);
    setUser(res.user);
    notify(`Welcome back, ${res.user.full_name}!`, "success");
  };

  const register = async (email: string, password: string, fullName: string, homeCity = "Bengaluru") => {
    const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name: fullName, home_city: homeCity }),
    });
    setToken(res.access_token);
    setUser(res.user);
    notify("Account created successfully!", "success");
  };

  const logout = async () => {
    try {
      if (getToken()) {
        await apiFetch("/api/auth/logout", { method: "POST" });
      }
    } catch {
      // ignore
    } finally {
      setToken(null);
      setUser(null);
      notify("Signed out successfully.", "info");
    }
  };

  const isDemoMode = health ? health.demo_mode : true;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        health,
        isDemoMode,
        login,
        register,
        logout,
        refreshUser,
        notify,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg border backdrop-blur-md transition-all ${
              t.type === "success"
                ? "bg-emerald-50/95 border-emerald-200 text-emerald-900"
                : t.type === "error"
                ? "bg-rose-50/95 border-rose-200 text-rose-900"
                : "bg-blue-50/95 border-blue-200 text-slate-900"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
