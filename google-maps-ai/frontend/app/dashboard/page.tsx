"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  CalendarCheck,
  Compass,
  Map,
  Plus,
  Route,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { DashboardStats } from "@/types";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
      return;
    }
    if (user) {
      apiFetch<DashboardStats>("/api/dashboard/stats")
        .then(setStats)
        .catch(() => setStats(null))
        .finally(() => setLoading(false));
    }
  }, [authLoading, router, user]);

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-28 rounded-2xl bg-white/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/70 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-[#142B3B] text-white p-6 sm:p-8 shadow-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
            Personal Travel Workspace
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 tracking-tight">
            Welcome back, {user.full_name}
          </h1>
          <p className="text-sm text-white/75 mt-1">
            Home base: <strong className="text-white">{user.profile?.home_city || "Bengaluru"}</strong> •{" "}
            {user.email}
          </p>
        </div>
        <Link href="/planner" className="btn-accent py-3 px-5 shrink-0">
          <Plus className="w-4 h-4" /> Quick Plan a Trip
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="surface-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EDF6FA] text-[#247BA0] flex items-center justify-center shrink-0">
            <Map className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#718096] font-medium">Total Trips Planned</p>
            <p className="text-2xl font-extrabold text-[#142B3B] mt-0.5">{stats?.total_trips ?? 0}</p>
          </div>
        </div>

        <div className="surface-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF2F5] text-[#142B3B] flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#718096] font-medium">Upcoming / Planned</p>
            <p className="text-2xl font-extrabold text-[#142B3B] mt-0.5">
              {(stats?.upcoming_trips ?? 0) + (stats?.planned_trips ?? 0)}
            </p>
          </div>
        </div>

        <div className="surface-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF7F3] text-[#4C9A78] flex items-center justify-center shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#718096] font-medium">Completed Trips</p>
            <p className="text-2xl font-extrabold text-[#142B3B] mt-0.5">{stats?.completed_trips ?? 0}</p>
          </div>
        </div>

        <div className="surface-card p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EDF6FA] text-[#247BA0] flex items-center justify-center shrink-0">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#718096] font-medium">Saved Destinations</p>
            <p className="text-2xl font-extrabold text-[#142B3B] mt-0.5">{stats?.saved_places_count ?? 0}</p>
          </div>
        </div>
      </div>

      {/* Analytics + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 surface-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[#142B3B] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#247BA0]" />
              Travel Statistics
            </h2>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F8F7F2] text-[#718096] uppercase font-semibold border border-[#142B3B]/8">
              {stats?.app_mode || "demo"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-[#F8F7F2] border border-[#142B3B]/6">
              <p className="text-xs text-[#718096]">Est. Distance</p>
              <p className="text-lg font-bold text-[#142B3B] mt-0.5">
                {(stats?.total_distance_km ?? 0).toLocaleString("en-IN")} km
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8F7F2] border border-[#142B3B]/6">
              <p className="text-xs text-[#718096]">Est. Total Spend</p>
              <p className="text-lg font-bold text-[#247BA0] mt-0.5">
                ₹{(stats?.total_estimated_spend ?? 0).toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096]">
              Trip Status Breakdown
            </p>
            {(stats?.status_breakdown || []).map((row) => {
              const total = Math.max(stats?.total_trips ?? 1, 1);
              const pct = Math.round((row.count / total) * 100);
              return (
                <div key={row.status} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-[#172B3A]">
                    <span className="capitalize">{row.status}</span>
                    <span>{row.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F8F7F2] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#247BA0] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 surface-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[#142B3B] flex items-center gap-2">
              <Route className="w-5 h-5 text-[#4C9A78]" />
              Recent Trip Activity
            </h2>
            <Link href="/trips" className="text-xs font-semibold text-[#247BA0] hover:text-[#142B3B]">
              View all trips →
            </Link>
          </div>

          {!stats?.recent_trips?.length ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#718096]">
                You haven&apos;t saved any road trips yet. Let the AI assistant build your first itinerary!
              </p>
              <Link href="/planner" className="btn-primary text-xs">
                Plan Your First Trip <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#142B3B]/8">
              {stats.recent_trips.map((t) => (
                <Link
                  key={t.id}
                  href={`/trips/${t.id}`}
                  className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8F7F2] px-3 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#172B3A] truncate">{t.title}</p>
                    <p className="text-xs text-[#718096] mt-0.5">
                      {t.origin} → {t.destination} • {t.duration_days} Days • Est. ₹
                      {(t.estimated_cost || t.total_budget).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold capitalize px-2.5 py-1 rounded-full shrink-0 ${
                      t.status === "completed"
                        ? "bg-[#EFF7F3] text-[#4C9A78]"
                        : t.status === "upcoming"
                        ? "bg-[#EDF6FA] text-[#247BA0]"
                        : "bg-[#F8F7F2] text-[#718096]"
                    }`}
                  >
                    {t.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
