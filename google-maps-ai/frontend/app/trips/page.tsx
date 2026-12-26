"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Map,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { TripPlan } from "@/types";

export default function TripsPage() {
  const router = useRouter();
  const { user, loading: authLoading, notify } = useAuth();
  const [trips, setTrips] = useState<TripPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadTrips = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const data = await apiFetch<TripPlan[]>(`/api/trips?${params.toString()}`);
      setTrips(data);
    } catch {
      notify("Failed to load your trips.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify, search, statusFilter, user]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
      return;
    }
    if (user) loadTrips();
  }, [authLoading, loadTrips, router, user]);

  const handleDuplicate = async (id: number) => {
    try {
      await apiFetch(`/api/trips/${id}/duplicate`, { method: "POST" });
      notify("Trip duplicated!", "success");
      loadTrips();
    } catch {
      notify("Could not duplicate trip.", "error");
    }
  };

  const handleToggleComplete = async (id: number) => {
    try {
      await apiFetch(`/api/trips/${id}/complete`, { method: "PATCH" });
      notify("Trip status updated.", "success");
      loadTrips();
    } catch {
      notify("Could not update trip status.", "error");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/trips/${id}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      notify("Trip deleted.", "info");
      loadTrips();
    } catch {
      notify("Could not delete trip.", "error");
    }
  };

  if (authLoading || !user) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
            Saved Itineraries
          </span>
          <h1 className="text-3xl font-extrabold text-[#142B3B] tracking-tight mt-0.5">
            My Saved Trips
          </h1>
          <p className="text-sm text-[#718096] mt-1">
            Manage, edit, duplicate, and track your personalized road trip itineraries.
          </p>
        </div>
        <Link href="/planner" className="btn-primary shrink-0">
          <Plus className="w-4 h-4 text-[#4C9A78]" /> Plan New Trip
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
        <div className="flex gap-2 flex-wrap">
          {["all", "planned", "upcoming", "completed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? "bg-[#142B3B] text-white"
                  : "bg-white border border-[#142B3B]/10 text-[#172B3A] hover:bg-[#F8F7F2]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search destination or title..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="surface-card h-56 animate-pulse bg-white/70" />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-3">
          <Map className="w-12 h-12 text-[#718096]/40 mx-auto" />
          <h3 className="font-bold text-[#142B3B]">No trips found</h3>
          <p className="text-sm text-[#718096] max-w-md mx-auto">
            Create an itinerary with the AI Trip Planner and save it to manage your schedule here.
          </p>
          <Link href="/planner" className="btn-secondary mt-2">
            Open AI Planner
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trips.map((trip) => (
            <div
              key={trip.id}
              className="surface-card surface-card-hover p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-[11px] font-semibold capitalize px-2.5 py-0.5 rounded-full ${
                      trip.status === "completed"
                        ? "bg-[#EFF7F3] text-[#4C9A78]"
                        : trip.status === "upcoming"
                        ? "bg-[#EDF6FA] text-[#247BA0]"
                        : "bg-[#F8F7F2] text-[#718096]"
                    }`}
                  >
                    {trip.status}
                  </span>
                  <span className="text-[10px] font-semibold tracking-wider text-[#718096] uppercase">
                    {trip.data_source}
                  </span>
                </div>

                <h2 className="font-bold text-lg text-[#142B3B] line-clamp-1">{trip.title}</h2>
                <p className="text-xs text-[#718096]">
                  {trip.origin} → {trip.destination} • {trip.duration_days} Days • {trip.travelers} Travelers
                </p>

                <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs">
                  <div className="p-3 rounded-xl bg-[#F8F7F2]">
                    <span className="text-[#718096]">Target Budget</span>
                    <p className="font-bold text-[#172B3A] mt-0.5">
                      ₹{trip.total_budget.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#EDF6FA]">
                    <span className="text-[#247BA0]">Est. Cost</span>
                    <p className="font-bold text-[#142B3B] mt-0.5">
                      ₹{trip.estimated_cost.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3.5 border-t border-[#142B3B]/8 flex items-center justify-between gap-2">
                <Link
                  href={`/trips/${trip.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#142B3B] text-white text-xs font-semibold hover:bg-[#1D3E54] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> View / Edit
                </Link>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => trip.id && handleToggleComplete(trip.id)}
                    className="p-2 rounded-xl text-[#718096] hover:text-[#4C9A78] hover:bg-[#EFF7F3] transition-colors"
                    title={trip.status === "completed" ? "Reopen trip" : "Mark completed"}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => trip.id && handleDuplicate(trip.id)}
                    className="p-2 rounded-xl text-[#718096] hover:text-[#247BA0] hover:bg-[#EDF6FA] transition-colors"
                    title="Duplicate trip"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => trip.id && setConfirmDeleteId(trip.id)}
                    className="p-2 rounded-xl text-[#718096] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete trip"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 bg-[#142B3B]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-elevated border border-[#142B3B]/10">
            <h3 className="font-bold text-lg text-[#142B3B]">Delete Trip?</h3>
            <p className="text-sm text-[#718096]">
              This will permanently remove the saved itinerary and all its days from your account.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDeleteId(null)} className="btn-ghost">
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDeleteId)}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
