"use client";

import React from "react";
import { AlertTriangle, Compass, RefreshCw } from "lucide-react";
import type { DivisionSummary } from "@/types";
import { StateCard } from "./StateCard";

interface StateGridProps {
  divisions: DivisionSummary[];
  loading?: boolean;
  error?: string | null;
  totalLoaded?: number;
  onRetry?: () => void;
  onReset?: () => void;
}

export function StateGrid({
  divisions,
  loading = false,
  error = null,
  totalLoaded = 0,
  onRetry,
  onReset,
}: StateGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-80 rounded-2xl bg-white/70 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="surface-card p-10 text-center space-y-3 border border-rose-200 bg-rose-50/40">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="font-bold text-[#142B3B]">Unable to load States &amp; Union Territories</h3>
        <p className="text-sm text-rose-700 max-w-md mx-auto">{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-primary text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Retry Loading
          </button>
        )}
      </div>
    );
  }

  if (totalLoaded === 0) {
    return (
      <div className="surface-card p-10 text-center space-y-3 border border-amber-200 bg-amber-50/40">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
        <h3 className="font-bold text-[#142B3B]">Tourism database has no seeded divisions yet</h3>
        <p className="text-sm text-[#718096] max-w-md mx-auto">
          Run the backend seed command (<code>python -m app.services.tourism_seed</code>) and click Retry.
        </p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-secondary text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        )}
      </div>
    );
  }

  if (divisions.length === 0) {
    return (
      <div className="surface-card p-12 text-center space-y-3">
        <Compass className="w-10 h-10 text-[#718096]/40 mx-auto" />
        <h3 className="font-bold text-[#142B3B]">No matching States or Union Territories</h3>
        <p className="text-sm text-[#718096]">
          No division matched your current search or region filters. Clear filters to restore all 36 divisions.
        </p>
        {onReset && (
          <button type="button" onClick={onReset} className="btn-secondary text-xs">
            Clear All Filters (Show All 36)
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {divisions.map((div) => (
        <StateCard key={div.slug} division={div} />
      ))}
    </div>
  );
}
