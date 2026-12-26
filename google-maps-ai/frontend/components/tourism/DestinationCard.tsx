"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, MapPin, Navigation, Plus, ShieldAlert } from "lucide-react";
import { useTripSelection } from "@/context/TripSelectionContext";
import { resolveMediaUrl } from "@/lib/api";
import type { TourismDestination } from "@/types";
import { FavoriteButton } from "./FavoriteButton";

interface DestinationCardProps {
  destination: TourismDestination;
  onShowOnMap?: (dest: TourismDestination) => void;
}

export function DestinationCard({ destination, onShowOnMap }: DestinationCardProps) {
  const router = useRouter();
  const { isSelected, toggleStop } = useTripSelection();
  const selectedForTrip = isSelected(destination.name);

  const handlePlanSingle = (e: React.MouseEvent) => {
    e.preventDefault();
    const prompt = `Plan a 3-day road trip to ${destination.name} (${destination.division_name}) with nearby attractions, local dining, and estimated budget.`;
    router.push(`/planner?prompt=${encodeURIComponent(prompt)}`);
  };

  return (
    <div className="surface-card surface-card-hover overflow-hidden flex flex-col group">
      <div className="relative h-48 overflow-hidden bg-[#142B3B]/10">
        <Link href={`/explore/destinations/${destination.slug}`} className="block w-full h-full">
          <img
            src={resolveMediaUrl(destination.featured_image)}
            alt={destination.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </Link>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#142B3B]/70 to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-[#142B3B]/85 text-white text-[10px] font-semibold backdrop-blur-sm">
            {destination.category}
          </span>
        </div>
        <div className="absolute top-3 right-3">
          <FavoriteButton destinationId={destination.id} initialFavorite={destination.is_favorite} compact />
        </div>
        <span className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded-md bg-white/95 text-[10px] font-semibold text-[#142B3B]">
          {destination.is_verified ? "Verified Google Place" : "Curated Catalog"}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <Link
            href={`/explore/destinations/${destination.slug}`}
            className="font-bold text-base text-[#172B3A] hover:text-[#247BA0] transition-colors line-clamp-1"
          >
            {destination.name}
          </Link>
          <p className="text-xs text-[#718096] flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-[#4C9A78] shrink-0" />
            <span className="truncate">
              {destination.district}, {destination.division_name}
            </span>
          </p>
          <p className="text-xs text-[#718096] mt-2 line-clamp-2 leading-relaxed">
            {destination.description}
          </p>
          {destination.permit_info && (
            <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 flex items-start gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span className="line-clamp-1">{destination.permit_info}</span>
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-[#142B3B]/8 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/explore/destinations/${destination.slug}`}
              className="flex-1 text-center px-2.5 py-1.5 rounded-xl bg-[#F8F7F2] hover:bg-[#EDF6FA] text-[#172B3A] text-xs font-semibold transition-colors"
            >
              View Details
            </Link>
            {onShowOnMap && (
              <button
                type="button"
                onClick={() => onShowOnMap(destination)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#142B3B]/10 hover:bg-[#F8F7F2] text-[#172B3A] text-xs font-semibold"
              >
                <Navigation className="w-3 h-3 text-[#247BA0]" /> Map
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                toggleStop({
                  name: destination.name,
                  divisionName: destination.division_name,
                  latitude: destination.latitude,
                  longitude: destination.longitude,
                })
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                selectedForTrip
                  ? "bg-[#4C9A78] text-white"
                  : "bg-[#EDF6FA] text-[#247BA0] hover:bg-[#D3E9F3]"
              }`}
              title="Select for multi-stop AI Trip"
            >
              {selectedForTrip ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              {selectedForTrip ? "Selected" : "Add Stop"}
            </button>
          </div>

          <button
            type="button"
            onClick={handlePlanSingle}
            className="btn-primary w-full py-2 text-xs"
          >
            Plan a Trip <ArrowRight className="w-3.5 h-3.5 text-[#4C9A78]" />
          </button>
        </div>
      </div>
    </div>
  );
}
