"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Compass, ExternalLink, RefreshCw, Search, Sparkles, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import { TourismHero } from "@/components/tourism/TourismHero";
import { IndiaMapExplorer } from "@/components/tourism/IndiaMapExplorer";
import { RegionSelector } from "@/components/tourism/RegionSelector";
import { StateGrid } from "@/components/tourism/StateGrid";
import { TourismSearch } from "@/components/tourism/TourismSearch";
import { DestinationCard } from "@/components/tourism/DestinationCard";
import type {
  DivisionSummary,
  PaginatedDestinations,
  PlaceItem,
  TourismSummary,
} from "@/types";

export default function ExploreIndiaPage() {
  const router = useRouter();
  const statesSectionRef = useRef<HTMLDivElement | null>(null);
  const searchSectionRef = useRef<HTMLDivElement | null>(null);

  const [summary, setSummary] = useState<TourismSummary | null>(null);
  const [divisions, setDivisions] = useState<DivisionSummary[]>([]);
  const [loadingDivisions, setLoadingDivisions] = useState(true);
  const [divisionsError, setDivisionsError] = useState<string | null>(null);

  const [selectedRegion, setSelectedRegion] = useState("All");
  const [divisionType, setDivisionType] = useState<"all" | "state" | "union_territory">("all");

  // Global tourism destination search state
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filterDivisionSlug, setFilterDivisionSlug] = useState("all");
  const [category, setCategory] = useState("All");
  const [familyOnly, setFamilyOnly] = useState(false);
  const [adventureOnly, setAdventureOnly] = useState(false);
  const [budgetTier, setBudgetTier] = useState("all");
  const [page, setPage] = useState(1);

  const [destResults, setDestResults] = useState<PaginatedDestinations | null>(null);
  const [loadingDests, setLoadingDests] = useState(false);
  const [destsError, setDestsError] = useState<string | null>(null);

  // Live Google Places API search state
  const [livePlaces, setLivePlaces] = useState<PlaceItem[]>([]);
  const [liveSource, setLiveSource] = useState("");
  const [searchingLive, setSearchingLive] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [query]);

  const loadDivisionsAndSummary = useCallback(async () => {
    setLoadingDivisions(true);
    setDivisionsError(null);
    try {
      const [sumRes, divRes] = await Promise.all([
        apiFetch<TourismSummary>("/api/tourism/summary"),
        apiFetch<DivisionSummary[]>("/api/tourism/divisions?division_type=all"),
      ]);
      setSummary(sumRes);
      setDivisions(divRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect to tourism backend API.";
      setDivisionsError(msg);
      setDivisions([]);
    } finally {
      setLoadingDivisions(false);
    }
  }, []);

  useEffect(() => {
    loadDivisionsAndSummary();
  }, [loadDivisionsAndSummary]);

  const hasActiveDestFilters =
    Boolean(debouncedQuery.trim()) ||
    selectedRegion !== "All" ||
    filterDivisionSlug !== "all" ||
    category !== "All" ||
    familyOnly ||
    adventureOnly ||
    budgetTier !== "all";

  const loadFilteredDestinations = useCallback(async () => {
    if (!hasActiveDestFilters) {
      setDestResults(null);
      setDestsError(null);
      return;
    }
    setLoadingDests(true);
    setDestsError(null);
    const params = new URLSearchParams();
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (selectedRegion !== "All") params.set("region", selectedRegion);
    if (filterDivisionSlug !== "all") params.set("division_slug", filterDivisionSlug);
    if (category !== "All") params.set("category", category);
    if (familyOnly) params.set("family_friendly", "true");
    if (adventureOnly) params.set("adventure", "true");
    if (budgetTier !== "all") params.set("budget_tier", budgetTier);
    params.set("page", String(page));
    params.set("page_size", "12");

    try {
      const res = await apiFetch<PaginatedDestinations>(`/api/tourism/destinations?${params.toString()}`);
      setDestResults(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load matching destinations.";
      setDestsError(msg);
      setDestResults(null);
    } finally {
      setLoadingDests(false);
    }
  }, [
    hasActiveDestFilters,
    debouncedQuery,
    selectedRegion,
    filterDivisionSlug,
    category,
    familyOnly,
    adventureOnly,
    budgetTier,
    page,
  ]);

  useEffect(() => {
    loadFilteredDestinations();
  }, [loadFilteredDestinations]);

  const matchingDivisionSlugs = useMemo(() => {
    const slugs = new Set<string>(destResults?.matching_division_slugs || []);
    (destResults?.items || []).forEach((item) => slugs.add(item.division_slug));
    return slugs;
  }, [destResults]);

  const filteredDivisions = useMemo(() => {
    const tokens = debouncedQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return divisions.filter((d) => {
      if (divisionType !== "all" && d.division_type !== divisionType) return false;
      if (selectedRegion !== "All" && d.region_name !== selectedRegion) return false;
      if (filterDivisionSlug !== "all" && d.slug !== filterDivisionSlug) return false;

      if (tokens.length > 0) {
        if (matchingDivisionSlugs.has(d.slug)) return true;

        const haystack = [
          d.name,
          d.capital,
          d.intro,
          d.region_name,
          ...(d.popular_attractions || []),
        ]
          .join(" ")
          .toLowerCase();
        return tokens.every((tok) => haystack.includes(tok));
      }

      if (hasActiveDestFilters && destResults && !loadingDests) {
        return matchingDivisionSlugs.has(d.slug);
      }

      return true;
    });
  }, [
    divisions,
    divisionType,
    selectedRegion,
    filterDivisionSlug,
    debouncedQuery,
    matchingDivisionSlugs,
    hasActiveDestFilters,
    destResults,
    loadingDests,
  ]);

  const runLiveGoogleSearch = async () => {
    if (!query.trim()) return;
    setSearchingLive(true);
    try {
      const res = await apiFetch<{ data_source: string; results: PlaceItem[] }>(
        `/api/places/search?query=${encodeURIComponent(query.trim() + ", India")}&limit=6`
      );
      setLivePlaces(res.results || []);
      setLiveSource(res.data_source || "demo");
    } catch {
      setLivePlaces([]);
    } finally {
      setSearchingLive(false);
    }
  };

  const clearAll = () => {
    setQuery("");
    setDebouncedQuery("");
    setSelectedRegion("All");
    setDivisionType("all");
    setFilterDivisionSlug("all");
    setCategory("All");
    setFamilyOnly(false);
    setAdventureOnly(false);
    setBudgetTier("all");
    setLivePlaces([]);
    setPage(1);
  };

  const hasAnyFilterOrType = hasActiveDestFilters || divisionType !== "all";

  return (
    <div className="flex flex-col pb-16">
      <TourismHero
        searchQuery={query}
        onSearchChange={setQuery}
        onSearchSubmit={(e) => {
          e.preventDefault();
          searchSectionRef.current?.scrollIntoView({ behavior: "smooth" });
        }}
        onExploreNow={() => searchSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
        onViewAllStates={() => statesSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
        stats={{
          states: summary?.states_count ?? 28,
          uts: summary?.union_territories_count ?? 8,
          destinations: summary?.total_curated_destinations ?? 363,
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 w-full">
        {/* Interactive India Map */}
        <IndiaMapExplorer
          divisions={divisions}
          selectedRegion={selectedRegion}
          onSelectDivision={(div) => setSelectedRegion(div.region_name)}
        />

        {/* Global Search & Multi-Faceted Filtering */}
        <div ref={searchSectionRef} className="space-y-6">
          <TourismSearch
            query={query}
            onQueryChange={setQuery}
            region={selectedRegion}
            onRegionChange={(val) => {
              setSelectedRegion(val);
              setPage(1);
            }}
            divisionSlug={filterDivisionSlug}
            onDivisionSlugChange={(val) => {
              setFilterDivisionSlug(val);
              setPage(1);
            }}
            category={category}
            onCategoryChange={(val) => {
              setCategory(val);
              setPage(1);
            }}
            familyOnly={familyOnly}
            onFamilyOnlyChange={(v) => {
              setFamilyOnly(v);
              setPage(1);
            }}
            adventureOnly={adventureOnly}
            onAdventureOnlyChange={(v) => {
              setAdventureOnly(v);
              setPage(1);
            }}
            budgetTier={budgetTier}
            onBudgetTierChange={(val) => {
              setBudgetTier(val);
              setPage(1);
            }}
            divisions={divisions}
            onClearAll={clearAll}
          />

          {/* Live Google Places Discovery trigger */}
          {query.trim().length >= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#EDF6FA] border border-[#247BA0]/20">
              <div className="text-xs text-[#172B3A]">
                Want additional places beyond our curated catalog for{" "}
                <strong>&ldquo;{query.trim()}&rdquo;</strong>?
              </div>
              <button
                type="button"
                onClick={runLiveGoogleSearch}
                disabled={searchingLive}
                className="btn-primary py-2 px-4 text-xs"
              >
                <Search className="w-3.5 h-3.5 text-[#4C9A78]" />
                {searchingLive ? "Searching Google Places..." : "Discover More via Google Places API"}
              </button>
            </div>
          )}

          {/* Live Google Places Search Results */}
          {livePlaces.length > 0 && (
            <div className="surface-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-[#142B3B] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#4C9A78]" />
                    Google Places API Results ({liveSource === "live_google_maps" ? "Live Verified" : "Demo Sample"})
                  </h3>
                  <p className="text-xs text-[#718096]">
                    Dynamically retrieved separately from the curated State/UT database.
                  </p>
                </div>
                <button
                  onClick={() => setLivePlaces([])}
                  className="text-xs font-semibold text-[#718096] hover:text-[#142B3B]"
                >
                  Dismiss
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {livePlaces.map((p) => (
                  <div
                    key={p.place_id}
                    className="rounded-xl border border-[#142B3B]/8 bg-[#F8F7F2] p-3.5 space-y-2.5 flex flex-col justify-between"
                  >
                    <div>
                      {p.image_url && (
                        <img
                          src={resolveMediaUrl(p.image_url)}
                          alt={p.name}
                          className="w-full h-32 object-cover rounded-lg mb-2.5"
                        />
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EFF7F3] text-[#4C9A78]">
                          {p.is_verified ? "Live Google Place" : "Demo Sample"}
                        </span>
                        {p.rating && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {p.rating}
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-sm text-[#172B3A] mt-1.5">{p.name}</h4>
                      {p.address && <p className="text-xs text-[#718096] mt-0.5 line-clamp-2">{p.address}</p>}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#142B3B]/8">
                      {p.google_maps_uri ? (
                        <a
                          href={p.google_maps_uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#247BA0] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" /> Maps
                        </a>
                      ) : (
                        <span />
                      )}
                      <button
                        onClick={() =>
                          router.push(
                            `/planner?prompt=${encodeURIComponent(
                              `Plan a 3-day road trip to ${p.name} (${p.address || "India"}).`
                            )}`
                          )
                        }
                        className="text-xs font-bold text-[#247BA0] hover:text-[#142B3B]"
                      >
                        Plan Trip →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filtered Curated Destinations Grid */}
          {hasActiveDestFilters && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-[#142B3B]">
                  Matching Curated Destinations ({destResults?.total ?? 0})
                </h2>
                <div className="flex items-center gap-3">
                  {destResults && destResults.total_pages > 1 && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        disabled={page <= 1}
                        onClick={() => setPage((p) => p - 1)}
                        className="px-3 py-1.5 rounded-lg border border-[#142B3B]/10 bg-white disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <span className="font-semibold text-[#172B3A]">
                        Page {page} of {destResults.total_pages}
                      </span>
                      <button
                        disabled={page >= destResults.total_pages}
                        onClick={() => setPage((p) => p + 1)}
                        className="px-3 py-1.5 rounded-lg border border-[#142B3B]/10 bg-white disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={clearAll}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#142B3B]/10 hover:bg-[#F8F7F2] text-xs font-semibold text-[#172B3A]"
                  >
                    <X className="w-3.5 h-3.5" /> Clear Filters
                  </button>
                </div>
              </div>

              {loadingDests ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-80 rounded-2xl bg-white/70 animate-pulse" />
                  ))}
                </div>
              ) : destsError ? (
                <div className="surface-card p-8 text-center space-y-3 border border-rose-200 bg-rose-50/40">
                  <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
                  <h3 className="font-bold text-[#142B3B]">Could not search curated destinations</h3>
                  <p className="text-xs text-rose-700">{destsError}</p>
                  <button
                    type="button"
                    onClick={loadFilteredDestinations}
                    className="btn-primary text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Retry Search
                  </button>
                </div>
              ) : !destResults || destResults.items.length === 0 ? (
                <div className="surface-card p-10 text-center space-y-3">
                  <Compass className="w-10 h-10 text-[#718096]/40 mx-auto" />
                  <h3 className="font-bold text-[#142B3B]">No curated destinations matched</h3>
                  <p className="text-sm text-[#718096]">
                    No curated destination matched your current filters. Clear filters or try Google Places discovery above.
                  </p>
                  <button type="button" onClick={clearAll} className="btn-secondary text-xs">
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {destResults.items.map((dest) => (
                    <DestinationCard key={dest.id} destination={dest} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* All 28 States & 8 Union Territories Grid */}
        <div ref={statesSectionRef} className="space-y-6 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
                Complete Administrative Directory
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B3B] mt-1 tracking-tight">
                All 28 States &amp; 8 Union Territories of India
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-[#718096] font-medium">
                Showing {filteredDivisions.length} of {divisions.length} divisions
              </span>
              {hasAnyFilterOrType && (
                <button type="button" onClick={clearAll} className="btn-primary py-1.5 px-3 text-xs">
                  <X className="w-3.5 h-3.5" /> Clear All Filters
                </button>
              )}
            </div>
          </div>

          <RegionSelector
            selectedRegion={selectedRegion}
            onSelectRegion={setSelectedRegion}
            divisionType={divisionType}
            onSelectDivisionType={setDivisionType}
            counts={{
              total: divisions.length || 36,
              states: divisions.filter((d) => d.division_type === "state").length || 28,
              uts: divisions.filter((d) => d.division_type === "union_territory").length || 8,
            }}
          />

          <StateGrid
            divisions={filteredDivisions}
            loading={loadingDivisions}
            error={divisionsError}
            totalLoaded={divisions.length}
            onRetry={loadDivisionsAndSummary}
            onReset={clearAll}
          />
        </div>
      </div>
    </div>
  );
}
