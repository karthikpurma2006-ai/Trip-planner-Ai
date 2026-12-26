"use client";

import React, { useEffect, useState } from "react";
import { Compass, ExternalLink, Hotel, MapPin, Star, Utensils } from "lucide-react";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import type { PlaceItem } from "@/types";

interface NearbyPlacesProps {
  latitude: number;
  longitude: number;
  destinationName: string;
}

export function NearbyPlaces({ latitude, longitude, destinationName }: NearbyPlacesProps) {
  const [tab, setTab] = useState<"attraction" | "restaurant" | "hotel">("attraction");
  const [places, setPlaces] = useState<PlaceItem[]>([]);
  const [dataSource, setDataSource] = useState("demo");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ results: PlaceItem[]; data_source: string }>(
      `/api/places/nearby?latitude=${latitude}&longitude=${longitude}&radius_meters=25000&category=${tab}&limit=6`
    )
      .then((res) => {
        setPlaces(res.results || []);
        setDataSource(res.data_source || "demo");
      })
      .catch(() => setPlaces([]))
      .finally(() => setLoading(false));
  }, [latitude, longitude, tab]);

  return (
    <div className="surface-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#142B3B]">
            Nearby Around {destinationName}
          </h3>
          <p className="text-xs text-[#718096]">
            {dataSource === "live_google_maps"
              ? "Live Google Places Nearby Search results"
              : "Demo nearby recommendations (configure Google Maps server key for live data)"}
          </p>
        </div>

        <div className="flex bg-[#F8F7F2] border border-[#142B3B]/8 p-1 rounded-xl">
          {(
            [
              { id: "attraction", label: "Attractions", Icon: Compass },
              { id: "restaurant", label: "Restaurants", Icon: Utensils },
              { id: "hotel", label: "Hotels", Icon: Hotel },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              type="button"
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === id ? "bg-[#142B3B] text-white shadow-sm" : "text-[#718096] hover:text-[#172B3A]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-xl bg-[#F8F7F2] animate-pulse" />
          ))}
        </div>
      ) : places.length === 0 ? (
        <p className="text-sm text-[#718096] py-6 text-center">
          No nearby {tab}s returned for this coordinate radius.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {places.map((p) => (
            <div
              key={p.place_id}
              className="rounded-xl border border-[#142B3B]/8 bg-[#F8F7F2] p-3.5 flex flex-col justify-between space-y-2.5"
            >
              <div>
                {p.image_url && (
                  <img
                    src={resolveMediaUrl(p.image_url)}
                    alt={p.name}
                    loading="lazy"
                    className="w-full h-32 object-cover rounded-lg mb-2.5"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#EDF6FA] text-[#247BA0]">
                    {p.is_verified ? "Verified Google Place" : "Demo Sample"}
                  </span>
                  {p.rating && (
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {p.rating}
                    </span>
                  )}
                </div>
                <h4 className="font-bold text-sm text-[#172B3A] mt-1.5 line-clamp-1">{p.name}</h4>
                {p.address && (
                  <p className="text-xs text-[#718096] flex items-start gap-1 mt-1 line-clamp-2">
                    <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-[#4C9A78]" />
                    <span>{p.address}</span>
                  </p>
                )}
              </div>

              {p.google_maps_uri && (
                <a
                  href={p.google_maps_uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#247BA0] hover:underline pt-1"
                >
                  <ExternalLink className="w-3 h-3" /> Open in Google Maps
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
