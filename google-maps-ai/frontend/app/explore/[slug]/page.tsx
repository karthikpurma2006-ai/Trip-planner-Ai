"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ExternalLink,
  Globe,
  Languages,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CategoryFilter } from "@/components/tourism/CategoryFilter";
import { DestinationCard } from "@/components/tourism/DestinationCard";
import { MapDestinationView } from "@/components/tourism/MapDestinationView";
import type { DivisionDetail, TourismDestination } from "@/types";

export default function StateDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;

  const destinationsRef = useRef<HTMLDivElement | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const [division, setDivision] = useState<DivisionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [focusedDest, setFocusedDest] = useState<TourismDestination | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch<DivisionDetail>(`/api/tourism/divisions/${slug}`)
      .then(setDivision)
      .catch(() => {
        router.replace("/explore");
      })
      .finally(() => setLoading(false));
  }, [slug, router]);

  const filteredDestinations = useMemo(() => {
    if (!division) return [];
    return division.destinations.filter((d) => {
      if (category !== "All") {
        const cl = category.toLowerCase();
        if (cl === "family destinations") {
          if (!d.is_family_friendly) return false;
        } else if (cl === "adventure") {
          if (!d.is_adventure && d.category.toLowerCase() !== cl) return false;
        } else if (d.category.toLowerCase() !== cl) {
          return false;
        }
      }
      if (search.trim()) {
        const ql = search.trim().toLowerCase();
        const hit =
          d.name.toLowerCase().includes(ql) ||
          d.district.toLowerCase().includes(ql) ||
          d.description.toLowerCase().includes(ql);
        if (!hit) return false;
      }
      return true;
    });
  }, [division, category, search]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="h-72 rounded-3xl bg-white/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-white/70 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!division) return null;

  return (
    <div className="flex flex-col pb-16">
      {/* A. STATE HERO */}
      <section className="relative bg-[#142B3B] text-white overflow-hidden">
        <img
          src={division.hero_image}
          alt={division.name}
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#142B3B] via-[#142B3B]/65 to-[#142B3B]/50" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-5">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore India (36 States &amp; UTs)
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#4C9A78]/25 border border-[#4C9A78]/50 text-[#8AD3B4] text-xs font-bold uppercase">
              {division.division_type === "union_territory" ? "Union Territory" : "Indian State"}
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-semibold">
              {division.region_name}
            </span>
            <span className="px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-semibold">
              Capital: {division.capital}
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">{division.name}</h1>
          <p className="text-base sm:text-lg text-white/80 max-w-3xl leading-relaxed">
            {division.intro}
          </p>

          <div className="flex flex-wrap gap-2">
            {division.highlights.map((h) => (
              <span
                key={h}
                className="px-3 py-1 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 text-xs font-medium text-white"
              >
                ✦ {h}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => destinationsRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="btn-accent py-2.5 px-5"
            >
              Explore {division.destination_count} Destinations <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              href={`/planner?prompt=${encodeURIComponent(
                `Plan a 4-day road trip exploring ${division.name} including ${division.popular_attractions.slice(0, 4).join(", ")}.`
              )}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-semibold backdrop-blur-sm transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#8AD3B4]" /> Plan {division.name} Road Trip with AI
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 w-full">
        {/* D. STATE INFORMATION PANEL */}
        <div className="surface-card p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#247BA0]" /> Major Cities &amp; Hubs
            </p>
            <p className="text-sm font-medium text-[#172B3A]">{division.major_cities.join(" • ")}</p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096] flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-[#4C9A78]" /> Languages Spoken
            </p>
            <p className="text-sm font-medium text-[#172B3A]">{division.languages.join(", ")}</p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-600" /> Best Travel Seasons
            </p>
            <p className="text-xs text-[#718096] leading-relaxed">{division.best_season}</p>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#718096] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#142B3B]" /> Official State Tourism
            </p>
            {division.tourism_website ? (
              <a
                href={division.tourism_website}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary py-2 px-3.5 text-xs"
              >
                Visit Official Portal <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <span className="text-xs text-[#718096]">Official portal link unavailable</span>
            )}
          </div>
        </div>

        {/* E. STATE INTERACTIVE GOOGLE MAP */}
        <div ref={mapSectionRef}>
          <MapDestinationView
            divisionSlug={division.slug}
            divisionName={division.name}
            centerLat={division.latitude}
            centerLng={division.longitude}
            destinations={filteredDestinations}
            focusedDestination={focusedDest}
          />
        </div>

        {/* B & C. TOP TOURIST DESTINATIONS + 14 CATEGORY FILTERS */}
        <div ref={destinationsRef} className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#247BA0]">
                Curated Destination Directory (Select stops to build an AI trip)
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B3B] mt-1 tracking-tight">
                Top Tourist Destinations in {division.name}
              </h2>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter places in ${division.name}...`}
                className="input-field pl-9"
              />
            </div>
          </div>

          <CategoryFilter selected={category} onSelect={setCategory} />

          {filteredDestinations.length === 0 ? (
            <div className="surface-card p-10 text-center space-y-3">
              <p className="font-bold text-[#142B3B]">
                No curated destinations in {division.name} match &ldquo;{category}&rdquo;.
              </p>
              <button
                onClick={() => {
                  setCategory("All");
                  setSearch("");
                }}
                className="btn-secondary text-xs"
              >
                Show All {division.destination_count} Places
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredDestinations.map((dest) => (
                <DestinationCard
                  key={dest.id}
                  destination={dest}
                  onShowOnMap={(d) => {
                    setFocusedDest(d);
                    mapSectionRef.current?.scrollIntoView({ behavior: "smooth" });
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
