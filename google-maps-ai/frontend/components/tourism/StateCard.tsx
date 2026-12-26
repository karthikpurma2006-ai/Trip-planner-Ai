"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import type { DivisionSummary } from "@/types";

interface StateCardProps {
  division: DivisionSummary;
}

export function StateCard({ division }: StateCardProps) {
  return (
    <Link
      href={`/explore/${division.slug}`}
      className="group surface-card surface-card-hover overflow-hidden flex flex-col"
    >
      <div className="relative h-48 overflow-hidden bg-[#142B3B]/10">
        <img
          src={division.hero_image}
          alt={division.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#142B3B]/85 via-[#142B3B]/20 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
              division.division_type === "union_territory"
                ? "bg-[#4C9A78] text-white"
                : "bg-white/95 text-[#142B3B]"
            }`}
          >
            {division.division_type === "union_territory" ? "Union Territory" : "State"}
          </span>
        </div>

        <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-[#142B3B]/80 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
          {division.region_name}
        </span>

        <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
          <h3 className="font-bold text-lg leading-tight tracking-tight">{division.name}</h3>
          <p className="text-[11px] text-white/80 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-[#4C9A78]" />
            Capital: {division.capital}
          </p>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <p className="text-xs text-[#718096] line-clamp-2 leading-relaxed">{division.intro}</p>

        <div className="pt-3 border-t border-[#142B3B]/8 flex items-center justify-between">
          <span className="text-xs font-medium text-[#718096]">
            <span className="text-[#142B3B] font-bold">{division.destination_count}</span> Curated Places
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#247BA0] group-hover:translate-x-0.5 transition-transform">
            Explore <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
