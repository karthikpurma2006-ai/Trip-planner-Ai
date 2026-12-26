"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  ShieldAlert,
  Sparkles,
  Star,
} from "lucide-react";
import { useTripSelection } from "@/context/TripSelectionContext";
import type { DestinationDetailResponse } from "@/types";
import { DestinationGallery } from "./DestinationGallery";
import { FavoriteButton } from "./FavoriteButton";

interface DestinationDetailsProps {
  detail: DestinationDetailResponse;
  onExploreOnMap?: () => void;
}

export function DestinationDetails({ detail, onExploreOnMap }: DestinationDetailsProps) {
  const router = useRouter();
  const { isSelected, toggleStop } = useTripSelection();
  const { destination, division, live_verification, disclaimer } = detail;
  const selectedForTrip = isSelected(destination.name);

  const directionsUrl =
    live_verification?.google_maps_uri ||
    `https://www.google.com/maps/dir/?api=1&destination=${destination.latitude},${destination.longitude}`;

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb + Hero Title */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#718096]">
          <Link href="/explore" className="hover:text-[#247BA0] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Explore India
          </Link>
          <span>/</span>
          <Link href={`/explore/${division.slug}`} className="hover:text-[#247BA0]">
            {division.name}
          </Link>
          <span>/</span>
          <span className="text-[#142B3B]">{destination.name}</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs font-bold">
                {destination.category}
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-[#142B3B]/10 text-[#172B3A] text-xs font-semibold">
                {division.region_name}
              </span>
              {live_verification?.rating && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {live_verification.rating} (Verified Google Rating)
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#142B3B] tracking-tight">
              {destination.name}
            </h1>
            <p className="text-sm text-[#718096] flex items-center gap-1.5 mt-1.5">
              <MapPin className="w-4 h-4 text-[#4C9A78]" />
              {destination.district}, {destination.division_name} • Coordinates:{" "}
              <code className="text-[#172B3A] font-semibold">
                {destination.latitude.toFixed(4)}, {destination.longitude.toFixed(4)}
              </code>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <FavoriteButton destinationId={destination.id} initialFavorite={destination.is_favorite} />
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
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                selectedForTrip
                  ? "bg-[#4C9A78] border-[#4C9A78] text-white"
                  : "bg-white border-[#142B3B]/12 text-[#172B3A] hover:bg-[#F8F7F2]"
              }`}
            >
              {selectedForTrip ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {selectedForTrip ? "Added to My Trip" : "Add to My Trip"}
            </button>
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/planner?prompt=${encodeURIComponent(
                    `Plan a 3-day road trip to ${destination.name}, ${destination.division_name} with nearby attractions, local food, and estimated budget.`
                  )}`
                )
              }
              className="btn-primary py-2 px-4 text-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#4C9A78]" /> Plan a Road Trip with AI{" "}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Gallery + Visitor Facts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <DestinationGallery
            name={destination.name}
            featuredImage={destination.featured_image}
            photos={destination.photos}
          />

          <div className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#142B3B]">About {destination.name}</h2>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F8F7F2] text-[#718096] border border-[#142B3B]/8">
                {live_verification ? "Curated + Verified Google Match" : "Curated Catalog"}
              </span>
            </div>
            <p className="text-sm text-[#172B3A] leading-relaxed">{destination.description}</p>
            <p className="text-xs text-[#718096]">{disclaimer}</p>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="surface-card p-6 space-y-4">
            <h3 className="font-bold text-[#142B3B]">Visitor &amp; Travel Information</h3>

            <div className="space-y-3.5 text-sm">
              {destination.best_season && (
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#247BA0] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#718096]">Best Season to Visit</p>
                    <p className="text-[#172B3A] font-medium">{destination.best_season}</p>
                  </div>
                </div>
              )}

              {destination.suggested_duration && (
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#4C9A78] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#718096]">Suggested Visit Duration</p>
                    <p className="text-[#172B3A] font-medium">{destination.suggested_duration}</p>
                  </div>
                </div>
              )}

              {live_verification?.opening_hours && (
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#4C9A78] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#718096]">Verified Opening Hours</p>
                    <p className="text-[#172B3A] text-xs">{live_verification.opening_hours}</p>
                  </div>
                </div>
              )}

              {destination.permit_info && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Permits &amp; Restricted Area Advisory</p>
                    <p className="mt-0.5">{destination.permit_info}</p>
                  </div>
                </div>
              )}

              {destination.travel_tips && (
                <div className="rounded-xl bg-[#F8F7F2] border border-[#142B3B]/8 p-3.5 text-xs text-[#172B3A]">
                  <p className="font-bold text-[#142B3B] mb-1">Travel Tips</p>
                  <p className="text-[#718096] leading-relaxed">{destination.travel_tips}</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {onExploreOnMap && (
                <button
                  type="button"
                  onClick={onExploreOnMap}
                  className="btn-ghost text-xs py-2.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#247BA0]" /> Explore on Map
                </button>
              )}
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs py-2.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Get Directions
              </a>
            </div>
          </div>

          <div className="surface-card p-5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096]">
              Top Highlights in {division.name}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {division.popular_attractions.map((attr) => (
                <span
                  key={attr}
                  className="px-3 py-1 rounded-full bg-[#F8F7F2] text-xs font-medium text-[#172B3A]"
                >
                  {attr}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
