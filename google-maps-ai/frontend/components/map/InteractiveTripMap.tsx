"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  Clock,
  Compass,
  ExternalLink,
  Hotel,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  PlusCircle,
  Route as RouteIcon,
  Star,
  Utensils,
  X,
} from "lucide-react";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import {
  getGoogleMapsAuthError,
  type GoogleMapInstance,
  type GoogleMarkerInstance,
  type GooglePolylineInstance,
  hasGoogleMapsJsKey,
  loadGoogleMaps,
  subscribeGoogleMapsAuthFailure,
} from "@/lib/googleMapsLoader";
import type { ItineraryItem, MapsConfigStatus, TripPlan } from "@/types";

interface InteractiveTripMapProps {
  plan: TripPlan | null;
  selectedItem?: ItineraryItem | null;
  onSelectItem?: (item: ItineraryItem) => void;
  onAddPlaceToItinerary?: (item: ItineraryItem) => void;
  onSavePlace?: (item: ItineraryItem) => void;
}

function getCategoryColor(category: string): string {
  const c = (category || "").toLowerCase();
  if (c === "departure" || c === "origin") return "#16a34a";
  if (c === "return") return "#dc2626";
  if (c === "hotel" || c === "stay") return "#7c3aed";
  if (c === "restaurant" || c === "food") return "#ea580c";
  return "#1a73e8";
}

function getCategoryLabel(category: string): string {
  const c = (category || "").toLowerCase();
  if (c === "departure") return "Start";
  if (c === "return") return "Return";
  if (c === "hotel") return "Stay";
  if (c === "restaurant") return "Food";
  return "Attraction";
}

export function InteractiveTripMap({
  plan,
  selectedItem,
  onSelectItem,
  onAddPlaceToItinerary,
  onSavePlace,
}: InteractiveTripMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<GoogleMapInstance | null>(null);
  const markersRef = useRef<GoogleMarkerInstance[]>([]);
  const polylinesRef = useRef<GooglePolylineInstance[]>([]);

  const [mapsConfig, setMapsConfig] = useState<MapsConfigStatus | null>(null);
  const [liveMapError, setLiveMapError] = useState<string | null>(() => getGoogleMapsAuthError());
  const [liveMapReady, setLiveMapReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [activeMarker, setActiveMarker] = useState<ItineraryItem | null>(selectedItem || null);

  useEffect(() => {
    return subscribeGoogleMapsAuthFailure((reason) => setLiveMapError(reason));
  }, []);

  useEffect(() => {
    apiFetch<MapsConfigStatus>("/api/maps/config")
      .then(setMapsConfig)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedItem) {
      setActiveMarker(selectedItem);
    }
  }, [selectedItem]);

  useEffect(() => {
    setSelectedRouteIndex(0);
  }, [plan?.destination, plan?.origin, plan?.route_summary?.one_way_distance_km]);

  const allMarkers = useMemo(() => {
    const list: (ItineraryItem & { dayNumber: number })[] = [];
    if (plan) {
      for (const day of plan.days || []) {
        for (const item of day.items || []) {
          if (item.latitude != null && item.longitude != null) {
            list.push({ ...item, dayNumber: day.day_number });
          }
        }
      }
    }
    if (
      selectedItem &&
      selectedItem.latitude != null &&
      selectedItem.longitude != null &&
      !list.some((m) => m.place_name === selectedItem.place_name)
    ) {
      list.push({ ...selectedItem, dayNumber: 1 });
    }
    return list;
  }, [plan, selectedItem]);

  const filteredMarkers = useMemo(() => {
    if (filterCat === "all") return allMarkers;
    return allMarkers.filter((m) => m.category.toLowerCase() === filterCat);
  }, [allMarkers, filterCat]);

  const routeOptions = useMemo(() => {
    if (!plan) return [];
    const primary = {
      label: "Recommended Route",
      distance_km: plan.route_summary?.one_way_distance_km ?? 0,
      duration_text: plan.route_summary?.one_way_duration_text ?? "—",
      polyline_points: plan.route_summary?.polyline_points || [],
    };
    const alts = (plan.route_summary?.alternative_routes || []).map((a) => ({
      label: a.label,
      distance_km: a.distance_km,
      duration_text: a.duration_text,
      polyline_points: a.polyline_points || [],
    }));
    return [primary, ...alts];
  }, [plan]);

  const activeRoute = routeOptions[selectedRouteIndex] || routeOptions[0];
  const useLiveGoogleMaps = hasGoogleMapsJsKey() && !liveMapError;

  // Initialize Live Google Maps JavaScript API via shared singleton loader
  useEffect(() => {
    if (!useLiveGoogleMaps || !mapContainerRef.current || (!plan && !selectedItem)) return;
    let cancelled = false;

    loadGoogleMaps()
      .then((google) => {
        const container = mapContainerRef.current;
        if (cancelled || !container || !container.isConnected) return;

        try {
          const centerLat = selectedItem?.latitude ?? plan?.destination_lat ?? 12.3375;
          const centerLng = selectedItem?.longitude ?? plan?.destination_lng ?? 75.8069;

          if (!mapInstanceRef.current) {
            mapInstanceRef.current = new google.maps.Map(container, {
              center: { lat: centerLat, lng: centerLng },
              zoom: 9,
              mapTypeControl: true,
              streetViewControl: false,
              fullscreenControl: true,
              zoomControl: true,
            });
          }
          const map = mapInstanceRef.current;

          markersRef.current.forEach((m) => m.setMap(null));
          markersRef.current = [];
          polylinesRef.current.forEach((p) => p.setMap(null));
          polylinesRef.current = [];

          const bounds = new google.maps.LatLngBounds();

          routeOptions.forEach((rOpt, idx) => {
            if (idx === selectedRouteIndex) return;
            const pts = (rOpt.polyline_points || []).map((p) => ({ lat: p.lat, lng: p.lng }));
            if (pts.length >= 2) {
              const altLine = new google.maps.Polyline({
                path: pts,
                geodesic: true,
                strokeColor: "#94a3b8",
                strokeOpacity: 0.7,
                strokeWeight: 4,
                map,
              });
              altLine.addListener("click", () => setSelectedRouteIndex(idx));
              polylinesRef.current.push(altLine);
            }
          });

          const activePts = (activeRoute?.polyline_points || []).map((p) => ({
            lat: p.lat,
            lng: p.lng,
          }));
          if (activePts.length >= 2) {
            const mainLine = new google.maps.Polyline({
              path: activePts,
              geodesic: true,
              strokeColor: "#1a73e8",
              strokeOpacity: 0.92,
              strokeWeight: 5,
              map,
            });
            polylinesRef.current.push(mainLine);
            activePts.forEach((p) => bounds.extend(p));
          }

          filteredMarkers.forEach((m) => {
            if (m.latitude == null || m.longitude == null) return;
            const pos = { lat: m.latitude, lng: m.longitude };
            bounds.extend(pos);
            const color = getCategoryColor(m.category);
            const marker = new google.maps.Marker({
              position: pos,
              map,
              title: `${m.place_name} (${getCategoryLabel(m.category)})`,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: activeMarker?.place_name === m.place_name ? 11 : 8,
                fillColor: color,
                fillOpacity: 1,
                strokeColor: "#ffffff",
                strokeWeight: 2.5,
              },
            });
            marker.addListener("click", () => {
              setActiveMarker(m);
              onSelectItem?.(m);
              map.panTo(pos);
            });
            markersRef.current.push(marker);
          });

          if (!bounds.isEmpty()) {
            map.fitBounds(bounds, 56);
          }
          setLiveMapReady(true);
        } catch (err) {
          if (!cancelled) {
            setLiveMapError(err instanceof Error ? err.message : "Unable to render Google Map.");
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLiveMapError(
            err instanceof Error ? err.message : "Unable to initialize Google Maps JS API."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    useLiveGoogleMaps,
    plan,
    selectedItem,
    filteredMarkers,
    routeOptions,
    selectedRouteIndex,
    activeRoute,
    activeMarker?.place_name,
    onSelectItem,
  ]);

  useEffect(() => {
    return () => {
      markersRef.current.forEach((m) => m.setMap(null));
      markersRef.current = [];
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      mapInstanceRef.current = null;
    };
  }, []);

  // SVG Coordinate Projection for Demo Interactive Map
  const projection = useMemo(() => {
    const pts: { lat: number; lng: number }[] = [];
    if (plan?.origin_lat && plan?.origin_lng) pts.push({ lat: plan.origin_lat, lng: plan.origin_lng });
    if (plan?.destination_lat && plan?.destination_lng) pts.push({ lat: plan.destination_lat, lng: plan.destination_lng });
    (activeRoute?.polyline_points || []).forEach((p) => pts.push(p));
    allMarkers.forEach((m) => {
      if (m.latitude != null && m.longitude != null) pts.push({ lat: m.latitude, lng: m.longitude });
    });

    if (pts.length === 0) {
      return {
        toXY: () => ({ x: 300, y: 180 }),
        routePath: "",
        altPaths: [] as string[],
      };
    }

    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(maxLat - minLat, 0.08);
    const lngSpan = Math.max(maxLng - minLng, 0.08);

    const width = 600;
    const height = 360;
    const pad = 52;

    const toXY = (lat: number, lng: number) => {
      const nx = (lng - minLng) / lngSpan;
      const ny = 1 - (lat - minLat) / latSpan;
      return {
        x: pad + nx * (width - pad * 2),
        y: pad + ny * (height - pad * 2),
      };
    };

    const buildPath = (coords: { lat: number; lng: number }[]) =>
      coords
        .map((p, idx) => {
          const { x, y } = toXY(p.lat, p.lng);
          return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(" ");

    const routePath = buildPath(activeRoute?.polyline_points || []);
    const altPaths = routeOptions
      .filter((_, idx) => idx !== selectedRouteIndex)
      .map((r) => buildPath(r.polyline_points || []));

    return { toXY, routePath, altPaths };
  }, [plan, allMarkers, activeRoute, routeOptions, selectedRouteIndex]);

  if (!plan && !selectedItem) {
    return (
      <div className="glass-card p-6 h-[420px] flex flex-col items-center justify-center text-center bg-gradient-to-br from-blue-50/70 to-purple-50/70 space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-brand-100 text-brand-600 flex items-center justify-center mb-1">
          <Compass className="w-7 h-7" />
        </div>
        <h3 className="font-semibold text-slate-900">Interactive Google Map</h3>
        <p className="text-sm text-slate-600 max-w-xs">
          Search a destination or ask the AI planner to generate a road trip to visualize real stops and driving routes.
        </p>
        {!hasGoogleMapsJsKey() && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 max-w-sm">
            DEMO MAP: Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>frontend/.env.local</code> to render live Google Maps JS.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden flex flex-col">
      {/* Missing Key / Live Configuration Warning */}
      {(!hasGoogleMapsJsKey() || liveMapError || (mapsConfig && !mapsConfig.maps_live)) && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            {liveMapError
              ? liveMapError
              : !hasGoogleMapsJsKey()
              ? "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY not set — showing Interactive Demo Map. Set keys in .env for live Google Maps."
              : mapsConfig?.message}
          </span>
        </div>
      )}

      {/* Map Header */}
      <div className="px-4 py-3 border-b border-[#142B3B]/8 flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-[#247BA0]" />
          <span className="font-semibold text-sm text-[#142B3B]">
            {plan ? `${plan.origin} → ${plan.destination}` : selectedItem?.place_name}
          </span>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
              useLiveGoogleMaps && liveMapReady
                ? "bg-[#EFF7F3] text-[#4C9A78]"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {useLiveGoogleMaps && liveMapReady ? "Live Google Maps JS" : "Demo Interactive Map"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {["all", "attraction", "restaurant", "hotel"].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors ${
                filterCat === cat
                  ? "bg-[#142B3B] text-white"
                  : "bg-[#F8F7F2] text-[#718096] hover:bg-[#EDF6FA]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Route Stats & Alternative Route Switcher */}
      {plan && (
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200/60 space-y-2">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>
              Distance: <strong className="text-slate-900">{activeRoute?.distance_km ?? "—"} km</strong>
            </span>
            <span>
              Est. drive time: <strong className="text-slate-900">{activeRoute?.duration_text ?? "—"}</strong>
            </span>
            <span>
              Round-trip est.: <strong className="text-slate-900">{plan.route_summary?.round_trip_distance_km ?? "—"} km</strong>
            </span>
            <span>
              Markers: <strong className="text-slate-900">{filteredMarkers.length}</strong>
            </span>
          </div>

          {routeOptions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                <RouteIcon className="w-3 h-3" /> Routes:
              </span>
              {routeOptions.map((opt, idx) => (
                <button
                  key={`${opt.label}-${idx}`}
                  onClick={() => setSelectedRouteIndex(idx)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium border transition-colors ${
                    selectedRouteIndex === idx
                      ? "bg-brand-50 border-brand-300 text-brand-700"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {opt.label} ({opt.distance_km} km • {opt.duration_text})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Map Canvas */}
      <div className="relative h-[380px] bg-slate-100 overflow-hidden">
        {useLiveGoogleMaps ? (
          <div ref={mapContainerRef} className="w-full h-full" />
        ) : (
          <div className="w-full h-full relative bg-gradient-to-br from-sky-50 via-blue-50/70 to-indigo-50/60 select-none">
            <svg
              viewBox="0 0 600 360"
              className="w-full h-full transition-transform duration-200"
              style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
            >
              <defs>
                <pattern id="mapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="600" height="360" fill="url(#mapGrid)" />

              {/* Alternative route lines */}
              {projection.altPaths.map((p, idx) =>
                p ? (
                  <path
                    key={idx}
                    d={p}
                    fill="none"
                    stroke="rgba(100,116,139,0.35)"
                    strokeWidth="2.5"
                    strokeDasharray="4 4"
                  />
                ) : null
              )}

              {/* Selected Highway Route Polyline */}
              {projection.routePath && (
                <>
                  <path
                    d={projection.routePath}
                    fill="none"
                    stroke="rgba(26, 115, 232, 0.25)"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  <path
                    d={projection.routePath}
                    fill="none"
                    stroke="#1a73e8"
                    strokeWidth="3.5"
                    strokeDasharray="7 5"
                    strokeLinecap="round"
                  />
                </>
              )}

              {/* Markers */}
              {filteredMarkers.map((m, idx) => {
                if (m.latitude == null || m.longitude == null) return null;
                const { x, y } = projection.toXY(m.latitude, m.longitude);
                const color = getCategoryColor(m.category);
                const isSelected = activeMarker?.place_name === m.place_name;
                return (
                  <g
                    key={`${m.place_name}-${idx}`}
                    transform={`translate(${x}, ${y})`}
                    className="cursor-pointer"
                    onClick={() => {
                      setActiveMarker(m);
                      onSelectItem?.(m);
                    }}
                  >
                    {isSelected && <circle r="17" fill={color} fillOpacity="0.22" />}
                    <circle
                      r={isSelected ? "11" : "8.5"}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text y="3.5" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700">
                      {m.dayNumber}
                    </text>
                    <g transform="translate(0, -15)">
                      <rect x="-54" y="-15" width="108" height="16" rx="6" fill="rgba(15, 23, 42, 0.85)" />
                      <text y="-4" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="600">
                        {m.place_name.length > 18 ? `${m.place_name.slice(0, 17)}…` : m.place_name}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>

            {/* Demo Map Zoom Controls */}
            <div className="absolute top-3 right-3 flex flex-col gap-1 bg-white/95 border border-slate-200 rounded-xl p-1 shadow-sm">
              <button
                onClick={() => setZoom((z) => Math.min(z + 0.25, 2.25))}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                title="Zoom in"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.max(z - 0.25, 0.75))}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                title="Zoom out"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoom(1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                title="Reset zoom"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Map Legend */}
        <div className="absolute bottom-3 left-3 bg-white/95 border border-slate-200 rounded-xl px-3 py-1.5 flex items-center gap-3 text-[11px] font-medium text-slate-700 shadow-sm pointer-events-none">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Start</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-brand-500" /> Attraction</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-600" /> Food</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-accent-500" /> Stay</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Return</span>
        </div>

        {/* Selected Place Detail Card */}
        {activeMarker && (
          <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:w-80 bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-3.5 shadow-xl z-10">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-50 text-brand-600">
                  {activeMarker.category === "hotel" ? (
                    <Hotel className="w-3 h-3" />
                  ) : activeMarker.category === "restaurant" ? (
                    <Utensils className="w-3 h-3" />
                  ) : (
                    <MapPin className="w-3 h-3" />
                  )}
                  {getCategoryLabel(activeMarker.category)}
                </span>
                <h4 className="font-bold text-slate-900 text-sm mt-1">{activeMarker.place_name}</h4>
              </div>
              <button
                onClick={() => setActiveMarker(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close place details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeMarker.image_url && (
              <img
                src={resolveMediaUrl(activeMarker.image_url)}
                alt={activeMarker.place_name}
                className="w-full h-24 object-cover rounded-xl mt-2"
              />
            )}

            <p className="text-xs text-slate-600 mt-2 line-clamp-2">
              {activeMarker.description || activeMarker.location_address || "Coordinate verified stop along route."}
            </p>

            {activeMarker.latitude != null && activeMarker.longitude != null && (
              <p className="text-[11px] text-slate-400 mt-1">
                Coords: {activeMarker.latitude.toFixed(4)}, {activeMarker.longitude.toFixed(4)}
              </p>
            )}

            {activeMarker.opening_hours && (
              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                Hours: {activeMarker.opening_hours}
              </p>
            )}

            <div className="flex items-center gap-3 mt-2 text-xs text-slate-600">
              {activeMarker.rating && (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {activeMarker.rating}
                </span>
              )}
              {activeMarker.duration_minutes && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  ~{activeMarker.duration_minutes} min
                </span>
              )}
              <span className="text-[11px] text-slate-400 ml-auto">
                {activeMarker.is_verified ? "Google Verified" : "Demo Data"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              {onAddPlaceToItinerary && (
                <button
                  onClick={() => onAddPlaceToItinerary(activeMarker)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-500 text-white text-xs font-semibold hover:bg-brand-600 transition-colors"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> Add to Trip
                </button>
              )}
              {onSavePlace && (
                <button
                  onClick={() => onSavePlace(activeMarker)}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Save
                </button>
              )}
              {activeMarker.google_maps_uri && (
                <a
                  href={activeMarker.google_maps_uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open in Google Maps
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Route Legs & Traffic Disclaimer */}
      {plan?.route_summary?.warnings && plan.route_summary.warnings.length > 0 && (
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200/70 text-[11px] text-slate-500">
          {plan.route_summary.warnings[0]}
        </div>
      )}
    </div>
  );
}
