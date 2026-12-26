"use client";

import React from "react";
import { ArrowDown, Compass, Search } from "lucide-react";

interface TourismHeroProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onExploreNow: () => void;
  onViewAllStates: () => void;
  stats?: { states: number; uts: number; destinations: number };
}

export function TourismHero({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onExploreNow,
  onViewAllStates,
  stats = { states: 28, uts: 8, destinations: 363 },
}: TourismHeroProps) {
  return (
    <section className="relative overflow-hidden bg-[#142B3B] text-white">
      <img
        src="https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1800&q=80"
        alt="Incredible India landscape"
        className="absolute inset-0 w-full h-full object-cover opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#142B3B]/80 via-[#142B3B]/65 to-[#142B3B]/90" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="max-w-3xl space-y-5">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-white/95 text-xs font-semibold backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-[#4C9A78]" />
            EXPLORE INDIA • {stats.states} States &amp; {stats.uts} Union Territories • {stats.destinations}+ Curated Destinations
          </span>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            Discover{" "}
            <span className="text-[#8AD3B4]">Incredible India</span>
          </h1>

          <p className="text-base sm:text-[17px] text-white/80 leading-relaxed max-w-2xl">
            Explore breathtaking destinations, ancient heritage, serene coastlines, misty Western Ghats, and Himalayan passes across every Indian State and Union Territory.
          </p>

          <form
            onSubmit={onSearchSubmit}
            className="bg-white p-2 rounded-2xl shadow-elevated flex flex-col sm:flex-row gap-2 max-w-2xl"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#718096] absolute left-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search any state, UT, waterfall, fort, beach, or temple..."
                className="w-full pl-11 pr-4 py-2.5 text-sm text-[#172B3A] placeholder:text-[#718096]/75 bg-transparent focus:outline-none"
              />
            </div>
            <button type="submit" onClick={onExploreNow} className="btn-accent py-2.5 px-6 shrink-0">
              <Compass className="w-4 h-4" /> Explore Now
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onViewAllStates}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold backdrop-blur-sm transition-colors"
            >
              View All States &amp; UTs <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-white/70">
              Curated editorial directory clearly separated from live Google Places discovery
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
