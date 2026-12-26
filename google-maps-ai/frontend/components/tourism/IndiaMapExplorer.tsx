"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, MapPin, Navigation } from "lucide-react";
import {
  getGoogleMapsAuthError,
  type GoogleMapInstance,
  type GoogleMarkerInstance,
  hasGoogleMapsJsKey,
  loadGoogleMaps,
  subscribeGoogleMapsAuthFailure,
} from "@/lib/googleMapsLoader";
import type { DivisionSummary } from "@/types";

interface IndiaMapExplorerProps {
  divisions: DivisionSummary[];
  selectedRegion?: string;
  onSelectDivision?: (division: DivisionSummary) => void;
}

const REGION_COLORS: Record<string, string> = {
  "NORTH INDIA": "#1a73e8",
  "SOUTH INDIA": "#0d9488",
  "EAST INDIA": "#d97706",
  "WEST INDIA": "#7c3aed",
  "CENTRAL INDIA": "#dc2626",
  "NORTH EAST INDIA": "#059669",
};

export function IndiaMapExplorer({
  divisions,
  selectedRegion = "All",
  onSelectDivision,
}: IndiaMapExplorerProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<GoogleMapInstance | null>(null);
  const markersRef = useRef<GoogleMarkerInstance[]>([]);

  const [selectedDiv, setSelectedDiv] = useState<DivisionSummary | null>(null);
  const [liveReady, setLiveReady] = useState(false);
  const [liveErr, setLiveErr] = useState<string | null>(() => getGoogleMapsAuthError());

  const visibleDivisions = useMemo(() => {
    if (selectedRegion === "All") return divisions;
    return divisions.filter((d) => d.region_name === selectedRegion);
  }, [divisions, selectedRegion]);

  useEffect(() => {
    return subscribeGoogleMapsAuthFailure((reason) => setLiveErr(reason));
  }, []);

  useEffect(() => {
    if (!selectedDiv && divisions.length > 0) {
      const ka = divisions.find((d) => d.slug === "karnataka") || divisions[0];
      setSelectedDiv(ka);
    }
  }, [divisions, selectedDiv]);

  useEffect(() => {
    if (!hasGoogleMapsJsKey() || !mapRef.current || divisions.length === 0 || liveErr) return;
    let cancelled = false;

    loadGoogleMaps()
      .then((google) => {
        const container = mapRef.current;
        if (cancelled || !container || !container.isConnected) return;

        try {
          if (!mapInstanceRef.current) {
            mapInstanceRef.current = new google.maps.Map(container, {
              center: { lat: 22.4, lng: 80.5 },
              zoom: 4.5,
              mapTypeControl: true,
              streetViewControl: false,
              fullscreenControl: true,
            });
          }
          const map = mapInstanceRef.current;

          // Clear existing markers cleanly
          markersRef.current.forEach((m) => m.setMap(null));
          markersRef.current = [];

          const bounds = new google.maps.LatLngBounds();

          visibleDivisions.forEach((div) => {
            if (typeof div.latitude !== "number" || typeof div.longitude !== "number") return;
            const pos = { lat: div.latitude, lng: div.longitude };
            bounds.extend(pos);
            const color = REGION_COLORS[div.region_name] || "#1a73e8";
            const isSelected = selectedDiv?.slug === div.slug;
            const marker = new google.maps.Marker({
              position: pos,
              map,
              title: `${div.name} (${div.region_name})`,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: isSelected ? 11 : 7.5,
                fillColor: color,
                fillOpacity: 0.95,
                strokeColor: "#ffffff",
                strokeWeight: 2,
              },
            });
            marker.addListener("click", () => {
              setSelectedDiv(div);
              onSelectDivision?.(div);
            });
            markersRef.current.push(marker);
          });

          if (selectedRegion !== "All" && !bounds.isEmpty()) {
            map.fitBounds(bounds, 48);
          }
          setLiveReady(true);
        } catch (err) {
          if (!cancelled) {
            setLiveErr(err instanceof Error ? err.message : "Failed to initialize Google Map.");
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLiveErr(err instanceof Error ? err.message : "Google Maps JS failed to load.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [divisions.length, visibleDivisions, selectedDiv?.slug, selectedRegion, liveErr, onSelectDivision]);

  useEffect(() => {
    return () => {
      markersRef.current.forEach((m) => m.setMap(null));
      markersRef.current = [];
      mapInstanceRef.current = null;
    };
  }, []);

  // Geographic SVG projection fallback for India (lat 6..37, lng 68..98)
  const toXY = (lat: number, lng: number) => {
    const x = 40 + ((lng - 67.5) / (98.5 - 67.5)) * 520;
    const y = 380 - ((lat - 6.0) / (37.5 - 6.0)) * 340;
    return { x, y };
  };

  const showLiveMap = hasGoogleMapsJsKey() && !liveErr;

  return (
    <section className="surface-card overflow-hidden">
      <div className="px-6 py-4 border-b border-[#142B3B]/8 bg-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#142B3B] flex items-center gap-2">
            <Navigation className="w-5 h-5 text-[#247BA0]" />
            Interactive India Map Explorer
          </h2>
          <p className="text-xs text-[#718096]">
            Click any State or Union Territory marker to inspect highlights and open its dedicated tourism guide.
          </p>
        </div>

        <span
          className={`text-[11px] font-semibold px-3 py-1 rounded-full ${
            showLiveMap && liveReady
              ? "bg-[#EFF7F3] text-[#4C9A78]"
              : "bg-amber-50 text-amber-800 border border-amber-200/70"
          }`}
        >
          {showLiveMap && liveReady
            ? "Live Google Maps • 36 Divisions"
            : "Coordinate Map • 36 Divisions"}
        </span>
      </div>

      {liveErr && (
        <div className="px-6 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-900">
          {liveErr}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 relative h-[430px] bg-[#EDF6FA]">
          {showLiveMap ? (
            <div ref={mapRef} className="w-full h-full" />
          ) : (
            <svg viewBox="0 0 600 410" className="w-full h-full bg-gradient-to-br from-[#F8F7F2] via-[#EDF6FA] to-[#EFF7F3]">
              {visibleDivisions.map((div) => {
                const { x, y } = toXY(div.latitude, div.longitude);
                const color = REGION_COLORS[div.region_name] || "#247BA0";
                const isSelected = selectedDiv?.slug === div.slug;
                return (
                  <g
                    key={div.slug}
                    transform={`translate(${x}, ${y})`}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedDiv(div);
                      onSelectDivision?.(div);
                    }}
                  >
                    {isSelected && <circle r="15" fill={color} fillOpacity="0.22" />}
                    <circle r={isSelected ? "8.5" : "6"} fill={color} stroke="#fff" strokeWidth="2" />
                    <text y="-9" textAnchor="middle" fontSize="8" fontWeight="700" fill="#142B3B">
                      {div.name.length > 14 ? div.name.slice(0, 13) + "…" : div.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {/* Region Color Legend */}
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm border border-[#142B3B]/10 rounded-xl px-3 py-1.5 flex flex-wrap gap-2.5 text-[10px] font-semibold text-[#172B3A] shadow-card pointer-events-none">
            {Object.entries(REGION_COLORS).map(([reg, col]) => (
              <span key={reg} className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col }} />
                {reg.replace(" INDIA", "")}
              </span>
            ))}
          </div>
        </div>

        {/* Highlighted State / UT Panel */}
        <div className="lg:col-span-4 p-5 bg-white border-t lg:border-t-0 lg:border-l border-[#142B3B]/8 flex flex-col justify-between space-y-4">
          {selectedDiv ? (
            <>
              <div className="space-y-3">
                <div className="relative h-36 rounded-xl overflow-hidden bg-[#142B3B]/10">
                  <img
                    src={selectedDiv.hero_image}
                    alt={selectedDiv.name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#142B3B]/85 text-white text-[10px] font-semibold">
                    {selectedDiv.division_type === "union_territory" ? "Union Territory" : "State"} •{" "}
                    {selectedDiv.region_name}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl font-extrabold text-[#142B3B]">{selectedDiv.name}</h3>
                  <p className="text-xs text-[#718096] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#4C9A78]" />
                    Capital: {selectedDiv.capital} • {selectedDiv.destination_count} Curated Destinations
                  </p>
                </div>

                <p className="text-xs text-[#718096] leading-relaxed">{selectedDiv.intro}</p>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096] mb-1.5">
                    Featured Destinations
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedDiv.popular_attractions || []).slice(0, 5).map((a) => (
                      <span
                        key={a}
                        className="px-2.5 py-1 rounded-full bg-[#F8F7F2] text-xs font-medium text-[#172B3A]"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <Link href={`/explore/${selectedDiv.slug}`} className="btn-primary w-full">
                Open {selectedDiv.name} Page <ArrowRight className="w-4 h-4 text-[#4C9A78]" />
              </Link>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-[#718096] space-y-2">
              <Compass className="w-8 h-8 text-[#718096]/40" />
              <p className="text-sm">Select a State or UT marker on the map.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
