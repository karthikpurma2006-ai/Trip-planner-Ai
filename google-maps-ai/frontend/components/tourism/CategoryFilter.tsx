"use client";

import React from "react";

export const TOURISM_CATEGORIES = [
  "All",
  "Nature",
  "Mountains",
  "Hill stations",
  "Beaches",
  "Waterfalls",
  "Lakes",
  "Temples",
  "Religious tourism",
  "Historical places",
  "Forts and palaces",
  "Cultural heritage",
  "Wildlife",
  "Adventure",
  "Family destinations",
];

interface CategoryFilterProps {
  selected: string;
  onSelect: (category: string) => void;
  categories?: string[];
}

export function CategoryFilter({
  selected,
  onSelect,
  categories = TOURISM_CATEGORIES,
}: CategoryFilterProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((cat) => {
        const active = selected.toLowerCase() === cat.toLowerCase();
        return (
          <button
            key={cat}
            type="button"
            onClick={() => onSelect(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              active
                ? "bg-[#142B3B] text-white shadow-card"
                : "bg-white border border-[#142B3B]/10 text-[#172B3A] hover:border-[#247BA0]/40 hover:text-[#247BA0]"
            }`}
          >
            {cat}
          </button>
        );
      })}
    </div>
  );
}
