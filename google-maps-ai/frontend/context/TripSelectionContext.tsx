"use client";

import React, { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Trash2, X } from "lucide-react";

export interface SelectedTripStop {
  name: string;
  divisionName?: string;
  latitude?: number;
  longitude?: number;
}

interface TripSelectionContextValue {
  selectedStops: SelectedTripStop[];
  isSelected: (name: string) => boolean;
  toggleStop: (stop: SelectedTripStop) => void;
  addStop: (stop: SelectedTripStop) => void;
  removeStop: (name: string) => void;
  clearStops: () => void;
  launchPlannerWithStops: () => void;
}

const TripSelectionContext = createContext<TripSelectionContextValue | undefined>(undefined);

export function TripSelectionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [selectedStops, setSelectedStops] = useState<SelectedTripStop[]>([]);

  const isSelected = (name: string) =>
    selectedStops.some((s) => s.name.toLowerCase() === name.toLowerCase());

  const addStop = (stop: SelectedTripStop) => {
    setSelectedStops((prev) =>
      prev.some((s) => s.name.toLowerCase() === stop.name.toLowerCase()) ? prev : [...prev, stop]
    );
  };

  const removeStop = (name: string) => {
    setSelectedStops((prev) => prev.filter((s) => s.name.toLowerCase() !== name.toLowerCase()));
  };

  const toggleStop = (stop: SelectedTripStop) => {
    if (isSelected(stop.name)) {
      removeStop(stop.name);
    } else {
      addStop(stop);
    }
  };

  const clearStops = () => setSelectedStops([]);

  const launchPlannerWithStops = () => {
    if (selectedStops.length === 0) return;
    const names = selectedStops.map((s) => s.name);
    const regions = Array.from(new Set(selectedStops.map((s) => s.divisionName).filter(Boolean)));
    const primaryDest = names[0];
    const days = Math.min(Math.max(selectedStops.length + 1, 2), 7);
    const prompt = `Plan a ${days}-day road trip to ${primaryDest}${
      regions.length ? ` (${regions.join(", ")})` : ""
    } covering these selected places: ${names.join(", ")}. Organize the stops geographically, calculate driving routes, and estimate the budget.`;
    router.push(`/planner?prompt=${encodeURIComponent(prompt)}`);
  };

  return (
    <TripSelectionContext.Provider
      value={{
        selectedStops,
        isSelected,
        toggleStop,
        addStop,
        removeStop,
        clearStops,
        launchPlannerWithStops,
      }}
    >
      {children}

      {/* Floating Multi-Destination Trip Builder Bar */}
      {selectedStops.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-3xl bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-slate-700 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <MapPin className="w-3.5 h-3.5" />
              <span>{selectedStops.length} Selected Destination(s) for AI Trip</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {selectedStops.map((s) => (
                <span
                  key={s.name}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[11px] text-slate-100"
                >
                  {s.name}
                  <button
                    onClick={() => removeStop(s.name)}
                    className="text-slate-400 hover:text-white"
                    aria-label={`Remove ${s.name}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={clearStops}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700"
              title="Clear selected stops"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={launchPlannerWithStops}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-500 to-teal-500 text-white text-xs font-bold hover:opacity-95 shadow-md"
            >
              Plan a Trip with These Places
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </TripSelectionContext.Provider>
  );
}

export function useTripSelection(): TripSelectionContextValue {
  const ctx = useContext(TripSelectionContext);
  if (!ctx) throw new Error("useTripSelection must be used inside TripSelectionProvider");
  return ctx;
}
