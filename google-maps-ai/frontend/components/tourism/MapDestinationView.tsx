"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useTripSelection } from "@/context/TripSelectionContext";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import {
  getGoogleMapsAuthError,
  type GoogleMapInstance,
  type GoogleMarkerInstance,
  hasGoogleMapsJsKey,
  loadGoogleMaps,
  subscribeGoogleMapsAuthFailure,
} from "@/lib/googleMapsLoader";
import type { LiveDiscoveryResponse, PlaceItem, TourismDestination } from "@/types";

const MAP_FILTERS = [
  "Curated Stops",
  "Attractions",
  "Hotels",
  "Restaurants",
  "Beaches",
  "Temples",
  "Waterfalls",
  "Historical sites",
  "Wildlife destinations",
];

interface MapMarkerItem {
  id: string;
  name: string;
  category: string;
  subtitle?: string | null;
  description?: string | null;
  lat: number;
  lng: number;
  image_url?: string | null;
  rating?: number | null;
  google_maps_uri?: string | null;
  slug?: string;
  is_verified: boolean;
  data_source: string;
}

interface MapDestinationViewProps {
  divisionSlug: string;
  divisionName: string;
  centerLat: number;
  centerLng: number;
  destinations: TourismDestination[];
  focusedDestination?: TourismDestination | null;
}

export function MapDestinationView({
  divisionSlug,
  divisionName,
  centerLat,
  centerLng,
  destinations,
  focusedDestination,
}: MapDestinationViewProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<GoogleMapInstance | null>(null);
  const markersRef = useRef<GoogleMarkerInstance[]>([]);
  const { toggleStop, isSelected } = useTripSelection();

  const [activeMapFilter, setActiveMapFilter] = useState("Curated Stops");
  const [liveItems, setLiveItems] = useState<PlaceItem[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const [disclaimer, setDisclaimer] = useState("");
  const [selectedMarker, setSelectedMarker] = useState<MapMarkerItem | null>(null);
  const [liveErr, setLiveErr] = useState<string | null>(() => getGoogleMapsAuthError());

  useEffect(() => {
    return subscribeGoogleMapsAuthFailure((reason) => setLiveErr(reason));
  }, []);

  useEffect(() => {
    if (focusedDestination) {
      setSelectedMarker({
        id: String(focusedDestination.id),
        name: focusedDestination.name,
        category: focusedDestination.category,
        subtitle: `${focusedDestination.district}, ${focusedDestination.division_name}`,
        description: focusedDestination.description,
        lat: focusedDestination.latitude,
        lng: focusedDestination.longitude,
        image_url: focusedDestination.featured_image,
        slug: focusedDestination.slug,
        is_verified: focusedDestination.is_verified,
        data_source: focusedDestination.data_source,
      });
    }
  }, [focusedDestination]);

  const handleFilterClick = async (filterName: string) => {
    setActiveMapFilter(filterName);
    if (filterName === "Curated Stops") {
      setLiveItems([]);
      setDisclaimer("");
      return;
    }
    setLoadingLive(true);
    try {
      const res = await apiFetch<LiveDiscoveryResponse>(
        `/api/tourism/divisions/${divisionSlug}/discover-live?filter=${encodeURIComponent(filterName)}`
      );
      setLiveItems(res.results || []);
      setDisclaimer(res.disclaimer);
    } catch {
      setLiveItems([]);
    } finally {
      setLoadingLive(false);
    }
  };

  const markers: MapMarkerItem[] = useMemo(() => {
    if (activeMapFilter !== "Curated Stops" && liveItems.length > 0) {
      return liveItems.map((p) => ({
        id: p.place_id,
        name: p.name,
        category: p.category,
        subtitle: p.address,
        description: p.description,
        lat: p.latitude,
        lng: p.longitude,
        image_url: p.image_url,
        rating: p.rating,
        google_maps_uri: p.google_maps_uri,
        is_verified: p.is_verified,
        data_source: p.data_source,
      }));
    }
    return destinations.map((d) => ({
      id: String(d.id),
      name: d.name,
      category: d.category,
      subtitle: `${d.district}, ${d.division_name}`,
      description: d.description,
      lat: d.latitude,
      lng: d.longitude,
      image_url: d.featured_image,
      slug: d.slug,
      is_verified: d.is_verified,
      data_source: d.data_source,
    }));
  }, [activeMapFilter, liveItems, destinations]);

  useEffect(() => {
    if (!hasGoogleMapsJsKey() || !mapRef.current || liveErr) return;
    let cancelled = false;

    loadGoogleMaps()
      .then((google) => {
        const container = mapRef.current;
        if (cancelled || !container || !container.isConnected) return;

        try {
          if (!mapInstanceRef.current) {
            mapInstanceRef.current = new google.maps.Map(container, {
              center: {
                lat: focusedDestination?.latitude ?? centerLat,
                lng: focusedDestination?.longitude ?? centerLng,
              },
              zoom: focusedDestination ? 11 : 7,
              mapTypeControl: true,
              streetViewControl: false,
              fullscreenControl: true,
            });
          }
          const map = mapInstanceRef.current;

          markersRef.current.forEach((m) => m.setMap(null));
          markersRef.current = [];

          const bounds = new google.maps.LatLngBounds();

          markers.forEach((m) => {
            if (typeof m.lat !== "number" || typeof m.lng !== "number") return;
            const pos = { lat: m.lat, lng: m.lng };
            bounds.extend(pos);
            const isFocused = selectedMarker?.id === m.id;
            const marker = new google.maps.Marker({
              position: pos,
              map,
              title: m.name,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: isFocused ? 11 : 8,
                fillColor: m.is_verified ? "#0d9488" : "#1a73e8",
                fillOpacity: 0.95,
                strokeColor: "#ffffff",
                strokeWeight: 2,
              },
            });
            marker.addListener("click", () => {
              setSelectedMarker(m);
              map.panTo(pos);
            });
            markersRef.current.push(marker);
          });

          if (focusedDestination) {
            map.setCenter({ lat: focusedDestination.latitude, lng: focusedDestination.longitude });
            map.setZoom(11);
          } else if (!bounds.isEmpty()) {
            map.fitBounds(bounds, 48);
          }
        } catch (err) {
          if (!cancelled) {
            setLiveErr(err instanceof Error ? err.message : "Unable to render Google Map.");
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
  }, [centerLat, centerLng, focusedDestination, markers, selectedMarker?.id, liveErr]);

  useEffect(() => {
    return () => {
      markersRef.current.forEach((m) => m.setMap(null));
      markersRef.current = [];
      mapInstanceRef.current = null;
    };
  }, []);

  // SVG Coordinate fallback
  const projection = useMemo(() => {
    if (!markers.length) return { toXY: () => ({ x: 300, y: 180 }) };
    const lats = markers.map((m) => m.lat);
    const lngs = markers.map((m) => m.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(maxLat - minLat, 0.2);
    const lngSpan = Math.max(maxLng - minLng, 0.2);
    return {
      toXY: (lat: number, lng: number) => ({
        x: 50 + ((lng - minLng) / lngSpan) * 500,
        y: 310 - ((lat - minLat) / latSpan) * 260,
      }),
    };
  }, [markers]);

  const showLiveMap = hasGoogleMapsJsKey() && !liveErr;

  return (
    <div className="surface-card overflow-hidden space-y-0">
      <div className="p-5 border-b border-[#142B3B]/8 bg-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-[#142B3B] flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#247BA0]" />
              {divisionName} Interactive Google Map
            </h3>
            <p className="text-xs text-[#718096]">
              {disclaimer || "Switch between curated destinations and live Google Places discovery filters."}
            </p>
          </div>
          {loadingLive && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#247BA0]">
              <Sparkles className="w-3.5 h-3.5 animate-spin" /> Fetching Google Places...
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MAP_FILTERS.map((f) => (
            <button
              type="button"
              key={f}
              onClick={() => handleFilterClick(f)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                activeMapFilter === f
                  ? "bg-[#142B3B] text-white"
                  : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EDF6FA]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {liveErr && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-900">
          {liveErr}
        </div>
      )}

      <div className="relative h-[400px] bg-[#EDF6FA]">
        {showLiveMap ? (
          <div ref={mapRef} className="w-full h-full" />
        ) : (
          <svg viewBox="0 0 600 360" className="w-full h-full bg-gradient-to-br from-[#F8F7F2] via-[#EDF6FA] to-[#EFF7F3]">
            {markers.map((m) => {
              const { x, y } = projection.toXY(m.lat, m.lng);
              return (
                <g
                  key={m.id}
                  transform={`translate(${x}, ${y})`}
                  className="cursor-pointer"
                  onClick={() => setSelectedMarker(m)}
                >
                  <circle
                    r="8"
                    fill={m.is_verified ? "#4C9A78" : "#247BA0"}
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <text y="-10" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#142B3B">
                    {m.name.slice(0, 18)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {selectedMarker && (
          <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:w-80 bg-white/95 backdrop-blur-md border border-[#142B3B]/10 rounded-2xl p-4 shadow-elevated z-10">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EDF6FA] text-[#247BA0]">
                  {selectedMarker.category} • {selectedMarker.is_verified ? "Verified Google Place" : "Curated"}
                </span>
                <h4 className="font-bold text-[#142B3B] text-sm mt-1">{selectedMarker.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMarker(null)}
                className="p-1 rounded-lg text-[#718096] hover:bg-[#F8F7F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedMarker.image_url && (
              <img
                src={resolveMediaUrl(selectedMarker.image_url)}
                alt={selectedMarker.name}
                className="w-full h-24 object-cover rounded-xl mt-2"
              />
            )}

            {selectedMarker.subtitle && (
              <p className="text-[11px] text-[#718096] flex items-center gap-1 mt-1.5">
                <MapPin className="w-3 h-3 shrink-0 text-[#4C9A78]" /> {selectedMarker.subtitle}
              </p>
            )}

            {selectedMarker.rating && (
              <p className="text-xs font-semibold text-amber-600 flex items-center gap-1 mt-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {selectedMarker.rating}
              </p>
            )}

            <div className="flex flex-wrap gap-2 mt-3">
              <button
                type="button"
                onClick={() =>
                  toggleStop({
                    name: selectedMarker.name,
                    divisionName,
                    latitude: selectedMarker.lat,
                    longitude: selectedMarker.lng,
                  })
                }
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-[#4C9A78] text-white text-xs font-semibold hover:bg-[#3C7D61]"
              >
                <Plus className="w-3.5 h-3.5" />
                {isSelected(selectedMarker.name) ? "Selected" : "Add to Trip"}
              </button>

              {selectedMarker.slug && (
                <Link
                  href={`/explore/destinations/${selectedMarker.slug}`}
                  className="px-3 py-1.5 rounded-xl border border-[#142B3B]/12 text-xs font-semibold text-[#172B3A]"
                >
                  Details
                </Link>
              )}

              <a
                href={
                  selectedMarker.google_maps_uri ||
                  `https://www.google.com/maps/dir/?api=1&destination=${selectedMarker.lat},${selectedMarker.lng}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-[#F8F7F2] text-[#142B3B] text-xs font-semibold hover:bg-[#EDF6FA]"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Get Directions in Google Maps
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
