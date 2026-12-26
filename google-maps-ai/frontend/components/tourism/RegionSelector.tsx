"use client";

import React from "react";
import { Compass } from "lucide-react";

export const INDIA_REGIONS = [
  "All",
  "NORTH INDIA",
  "SOUTH INDIA",
  "EAST INDIA",
  "WEST INDIA",
  "CENTRAL INDIA",
  "NORTH EAST INDIA",
];

interface RegionSelectorProps {
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
  divisionType: "all" | "state" | "union_territory";
  onSelectDivisionType: (type: "all" | "state" | "union_territory") => void;
  counts?: { total: number; states: number; uts: number };
}

export function RegionSelector({
  selectedRegion,
  onSelectRegion,
  divisionType,
  onSelectDivisionType,
  counts = { total: 36, states: 28, uts: 8 },
}: RegionSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#718096]">
          <Compass className="w-4 h-4 text-[#4C9A78]" />
          Browse by Region &amp; Division
        </div>

        <div className="inline-flex bg-white border border-[#142B3B]/10 p-1 rounded-xl shadow-sm">
          {(
            [
              { id: "all", label: `All (${counts.total})` },
              { id: "state", label: `States (${counts.states})` },
              { id: "union_territory", label: `Union Territories (${counts.uts})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectDivisionType(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                divisionType === t.id
                  ? "bg-[#142B3B] text-white"
                  : "text-[#718096] hover:text-[#172B3A]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {INDIA_REGIONS.map((reg) => {
          const active = selectedRegion === reg;
          return (
            <button
              key={reg}
              type="button"
              onClick={() => onSelectRegion(reg)}
              className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wide transition-all ${
                active
                  ? "bg-[#247BA0] text-white shadow-card"
                  : "bg-white border border-[#142B3B]/10 text-[#172B3A] hover:border-[#247BA0]/40"
              }`}
            >
              {reg === "All" ? "ALL INDIA" : reg}
            </button>
          );
        })}
      </div>
    </div>
  );
}
