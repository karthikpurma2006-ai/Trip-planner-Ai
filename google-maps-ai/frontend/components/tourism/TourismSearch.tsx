"use client";

import React from "react";
import { Filter, Search, X } from "lucide-react";
import type { DivisionSummary } from "@/types";
import { TOURISM_CATEGORIES } from "./CategoryFilter";
import { INDIA_REGIONS } from "./RegionSelector";

interface TourismSearchProps {
  query: string;
  onQueryChange: (val: string) => void;
  region: string;
  onRegionChange: (val: string) => void;
  divisionSlug: string;
  onDivisionSlugChange: (val: string) => void;
  category: string;
  onCategoryChange: (val: string) => void;
  familyOnly: boolean;
  onFamilyOnlyChange: (val: boolean) => void;
  adventureOnly: boolean;
  onAdventureOnlyChange: (val: boolean) => void;
  budgetTier: string;
  onBudgetTierChange: (val: string) => void;
  divisions: DivisionSummary[];
  onClearAll: () => void;
}

export function TourismSearch({
  query,
  onQueryChange,
  region,
  onRegionChange,
  divisionSlug,
  onDivisionSlugChange,
  category,
  onCategoryChange,
  familyOnly,
  onFamilyOnlyChange,
  adventureOnly,
  onAdventureOnlyChange,
  budgetTier,
  onBudgetTierChange,
  divisions,
  onClearAll,
}: TourismSearchProps) {
  const hasFilters =
    Boolean(query.trim()) ||
    region !== "All" ||
    divisionSlug !== "all" ||
    category !== "All" ||
    familyOnly ||
    adventureOnly ||
    budgetTier !== "all";

  return (
    <div className="surface-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#142B3B]">
          <Filter className="w-4 h-4 text-[#247BA0]" />
          Global Tourism Search &amp; Filters
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
          >
            <X className="w-3.5 h-3.5" /> Clear Filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search place, city, or state..."
            className="input-field pl-9"
          />
        </div>

        <select
          value={region}
          onChange={(e) => onRegionChange(e.target.value)}
          className="input-field"
        >
          {INDIA_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r === "All" ? "All Regions" : r}
            </option>
          ))}
        </select>

        <select
          value={divisionSlug}
          onChange={(e) => onDivisionSlugChange(e.target.value)}
          className="input-field"
        >
          <option value="all">All 36 States &amp; UTs</option>
          {divisions.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name} ({d.division_type === "union_territory" ? "UT" : "State"})
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="input-field"
        >
          {TOURISM_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === "All" ? "All Categories" : c}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172B3A] cursor-pointer">
          <input
            type="checkbox"
            checked={familyOnly}
            onChange={(e) => onFamilyOnlyChange(e.target.checked)}
            className="rounded border-[#142B3B]/20 text-[#247BA0] focus:ring-[#247BA0]"
          />
          Family-friendly
        </label>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172B3A] cursor-pointer">
          <input
            type="checkbox"
            checked={adventureOnly}
            onChange={(e) => onAdventureOnlyChange(e.target.checked)}
            className="rounded border-[#142B3B]/20 text-[#247BA0] focus:ring-[#247BA0]"
          />
          Adventure
        </label>

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-xs text-[#718096]">Budget:</span>
          {["all", "budget", "mid", "luxury"].map((tier) => (
            <button
              type="button"
              key={tier}
              onClick={() => onBudgetTierChange(tier)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                budgetTier === tier
                  ? "bg-[#142B3B] text-white"
                  : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EDF6FA]"
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
