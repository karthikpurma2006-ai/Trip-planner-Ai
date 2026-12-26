"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { InteractiveTripMap } from "@/components/map/InteractiveTripMap";
import { ItineraryEditor } from "@/components/planner/ItineraryEditor";
import { BudgetCalculatorCard } from "@/components/planner/BudgetCalculatorCard";
import type { AIChatResponse, ItineraryItem, TripPlan } from "@/types";

export default function TripDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading, notify } = useAuth();
  const [trip, setTrip] = useState<TripPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ItineraryItem | null>(null);

  const tripId = params?.id as string;

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
      return;
    }
    if (user && tripId) {
      apiFetch<TripPlan>(`/api/trips/${tripId}`)
        .then(setTrip)
        .catch(() => {
          notify("Trip not found or inaccessible.", "error");
          router.replace("/trips");
        })
        .finally(() => setLoading(false));
    }
  }, [authLoading, notify, router, tripId, user]);

  const handleSaveChanges = async () => {
    if (!trip || !trip.id) return;
    setSaving(true);
    try {
      const updated = await apiFetch<TripPlan>(`/api/trips/${trip.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: trip.title,
          status: trip.status,
          total_budget: trip.total_budget,
          estimated_cost: trip.estimated_cost,
          budget_breakdown: trip.budget_breakdown,
          notes: trip.notes,
          days: trip.days,
        }),
      });
      setTrip(updated);
      notify("Trip changes saved to database!", "success");
    } catch {
      notify("Failed to save changes.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRefineSavedTrip = async (
    instruction: string,
    dayNumber?: number,
    assumptions?: {
      vehicle_mileage_km_per_l: number;
      fuel_price_per_l: number;
      accommodation_tier: "budget" | "mid" | "luxury";
      food_tier: "budget" | "mid" | "luxury";
    }
  ) => {
    if (!trip) return;
    setSaving(true);
    try {
      const res = await apiFetch<AIChatResponse>("/api/ai/refine-itinerary", {
        method: "POST",
        body: JSON.stringify({
          instruction,
          current_plan: trip,
          day_number: dayNumber,
          assumptions,
        }),
      });
      if (res.trip_plan) {
        setTrip({ ...res.trip_plan, id: trip.id, status: trip.status });
      }
      notify("Updated itinerary preview. Click 'Save Changes' to persist.", "info");
    } catch {
      notify("Could not update trip.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRouteRecalculate = async (updatedPlan: TripPlan) => {
    try {
      const stopNames = updatedPlan.days
        .flatMap((d) => d.items)
        .filter((it) => !["departure", "return"].includes(it.category.toLowerCase()))
        .map((it) => it.place_name)
        .slice(0, 6);
      const routeRes = await apiFetch<{
        distance_km: number;
        duration_minutes: number;
        duration_text: string;
        polyline_points: { lat: number; lng: number }[];
        encoded_polyline?: string | null;
        legs: TripPlan["route_summary"]["legs"];
        alternative_routes: TripPlan["route_summary"]["alternative_routes"];
        warnings: string[];
      }>("/api/maps/routes", {
        method: "POST",
        body: JSON.stringify({
          origin: updatedPlan.origin,
          destination: updatedPlan.destination,
          waypoints: stopNames,
          travel_mode: updatedPlan.travel_mode.toLowerCase().includes("bike") ? "TWO_WHEELER" : "DRIVE",
        }),
      });
      setTrip({
        ...updatedPlan,
        route_summary: {
          ...updatedPlan.route_summary,
          one_way_distance_km: routeRes.distance_km,
          round_trip_distance_km: Math.round(routeRes.distance_km * 1.4),
          one_way_duration_minutes: routeRes.duration_minutes,
          one_way_duration_text: routeRes.duration_text,
          polyline_points: routeRes.polyline_points,
          encoded_polyline: routeRes.encoded_polyline,
          legs: routeRes.legs,
          alternative_routes: routeRes.alternative_routes,
          warnings: routeRes.warnings,
        },
      });
    } catch {
      // keep local edits
    }
  };

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
      </div>
    );
  }

  if (!trip) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/trips"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#247BA0] hover:text-[#142B3B]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Trips
          </Link>
          <input
            value={trip.title}
            onChange={(e) => setTrip({ ...trip, title: e.target.value })}
            className="block w-full text-2xl sm:text-3xl font-extrabold text-[#142B3B] bg-transparent border-b border-transparent focus:border-[#247BA0] focus:outline-none"
          />
          <p className="text-xs text-[#718096]">
            {trip.origin} → {trip.destination} • {trip.duration_days} Days • {trip.travelers} Travelers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={trip.status || "planned"}
            onChange={(e) =>
              setTrip({ ...trip, status: e.target.value as "planned" | "upcoming" | "completed" })
            }
            className="input-field py-2 text-xs font-semibold w-auto"
          >
            <option value="planned">Planned</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
          </select>
          <button
            onClick={handleSaveChanges}
            disabled={saving}
            className="btn-accent"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <ItineraryEditor
            plan={trip}
            onChange={setTrip}
            onRouteRecalculate={handleRouteRecalculate}
            onSelectMapItem={setSelectedItem}
            onRegenerateDay={(dayNum) =>
              handleRefineSavedTrip(`Add nearby attractions for Day ${dayNum}`, dayNum)
            }
            busy={saving}
          />
        </div>
        <div className="xl:col-span-5 space-y-6 sticky top-20">
          <InteractiveTripMap
            plan={trip}
            selectedItem={selectedItem}
            onSelectItem={setSelectedItem}
          />
          {trip.budget_breakdown && (
            <BudgetCalculatorCard
              budget={trip.budget_breakdown}
              recalculating={saving}
              onRecalculate={(assumptions) =>
                handleRefineSavedTrip("Recalculate budget", undefined, assumptions)
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
