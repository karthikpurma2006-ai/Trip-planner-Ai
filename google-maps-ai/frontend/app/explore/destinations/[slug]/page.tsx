"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { DestinationDetails } from "@/components/tourism/DestinationDetails";
import { MapDestinationView } from "@/components/tourism/MapDestinationView";
import { NearbyPlaces } from "@/components/tourism/NearbyPlaces";
import type { DestinationDetailResponse } from "@/types";

export default function DestinationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const mapRef = useRef<HTMLDivElement | null>(null);

  const [detail, setDetail] = useState<DestinationDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<DestinationDetailResponse>(`/api/tourism/destinations/${slug}`)
      .then(setDetail)
      .catch(() => {
        router.replace("/explore");
      })
      .finally(() => setLoading(false));
  }, [slug, router]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-16 rounded-2xl bg-white/70 animate-pulse" />
        <div className="h-80 rounded-2xl bg-white/70 animate-pulse" />
      </div>
    );
  }

  if (!detail) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 pb-20">
      <DestinationDetails
        detail={detail}
        onExploreOnMap={() => mapRef.current?.scrollIntoView({ behavior: "smooth" })}
      />

      <div ref={mapRef}>
        <MapDestinationView
          divisionSlug={detail.division.slug}
          divisionName={detail.destination.name}
          centerLat={detail.destination.latitude}
          centerLng={detail.destination.longitude}
          destinations={[detail.destination]}
          focusedDestination={detail.destination}
        />
      </div>

      <NearbyPlaces
        latitude={detail.destination.latitude}
        longitude={detail.destination.longitude}
        destinationName={detail.destination.name}
      />
    </div>
  );
}
