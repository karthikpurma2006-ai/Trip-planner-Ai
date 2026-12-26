"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bookmark, Heart, MapPin, Plus, Save, Search, Sliders, Star, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import type { PlaceItem, SavedPlace, TourismDestination, TravelPreferences } from "@/types";

const ACTIVITY_OPTIONS = [
  "Waterfalls",
  "Mountains",
  "Nature",
  "Adventure",
  "Local Food",
  "Beaches",
  "Historical",
  "Coffee Estates",
  "Family",
  "Photography",
];

export default function SavedPlacesPage() {
  const router = useRouter();
  const { user, loading: authLoading, notify } = useAuth();

  const [tab, setTab] = useState<"places" | "preferences">("places");
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [tourismFavs, setTourismFavs] = useState<TourismDestination[]>([]);
  const [catFilter, setCatFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PlaceItem[]>([]);
  const [searching, setSearching] = useState(false);

  const [prefs, setPrefs] = useState<TravelPreferences>({
    preferred_travel_style: "Road Trip & Nature",
    preferred_budget: 15000,
    favorite_activities: ["Waterfalls", "Nature", "Local Food"],
    preferred_accommodation: "Boutique Stay / Resort",
    food_preferences: "Local & South Indian Cuisine",
    preferred_travel_mode: "Car",
    vehicle_mileage_km_per_l: 15,
    fuel_price_per_l: 102,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!user) return;
    try {
      const q = catFilter !== "all" ? `?category=${encodeURIComponent(catFilter)}` : "";
      const [list, tFavs] = await Promise.all([
        apiFetch<SavedPlace[]>(`/api/places/favorites${q}`),
        apiFetch<TourismDestination[]>("/api/tourism/favorites").catch(() => []),
      ]);
      setPlaces(list);
      setTourismFavs(tFavs);
    } catch {
      notify("Failed to load saved places.", "error");
    }
  }, [catFilter, notify, user]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
      return;
    }
    if (user) {
      loadFavorites();
      apiFetch<TravelPreferences>("/api/preferences")
        .then(setPrefs)
        .catch(() => {});
    }
  }, [authLoading, loadFavorites, router, user]);

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await apiFetch<{ results: PlaceItem[] }>(
        `/api/places/search?query=${encodeURIComponent(searchQuery)}&limit=6`
      );
      setSearchResults(res.results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSavePlace = async (place: PlaceItem) => {
    try {
      await apiFetch("/api/places/favorites", {
        method: "POST",
        body: JSON.stringify({
          external_place_id: place.place_id,
          name: place.name,
          category: place.category,
          address: place.address,
          city: place.city,
          state: place.state,
          description: place.description,
          latitude: place.latitude,
          longitude: place.longitude,
          rating: place.rating,
          image_url: place.image_url,
          data_source: place.data_source,
        }),
      });
      notify(`Saved ${place.name}!`, "success");
      loadFavorites();
    } catch {
      notify("Could not save place.", "error");
    }
  };

  const handleRemoveFavorite = async (id: number) => {
    try {
      await apiFetch(`/api/places/favorites/${id}`, { method: "DELETE" });
      setPlaces((prev) => prev.filter((p) => p.id !== id));
      notify("Removed from Saved Places.", "info");
    } catch {
      notify("Could not remove place.", "error");
    }
  };

  const toggleActivity = (act: string) => {
    setPrefs((prev) => {
      const exists = prev.favorite_activities.includes(act);
      return {
        ...prev,
        favorite_activities: exists
          ? prev.favorite_activities.filter((a) => a !== act)
          : [...prev.favorite_activities, act],
      };
    });
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const updated = await apiFetch<TravelPreferences>("/api/preferences", {
        method: "PUT",
        body: JSON.stringify(prefs),
      });
      setPrefs(updated);
      notify("Travel preferences saved! Future AI trips will use them.", "success");
    } catch {
      notify("Failed to save preferences.", "error");
    } finally {
      setSavingPrefs(false);
    }
  };

  if (authLoading || !user) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#247BA0]">
            Personal Collection
          </span>
          <h1 className="text-3xl font-extrabold text-[#142B3B] tracking-tight mt-0.5">
            Saved Places &amp; Preferences
          </h1>
          <p className="text-sm text-[#718096] mt-1">
            Bookmark favorite destinations, dining stops, and customize AI planning defaults.
          </p>
        </div>

        <div className="flex bg-white p-1 rounded-xl border border-[#142B3B]/10 shadow-sm self-start">
          <button
            onClick={() => setTab("places")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === "places" ? "bg-[#142B3B] text-white" : "text-[#718096] hover:text-[#172B3A]"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" /> Saved Places ({places.length})
          </button>
          <button
            onClick={() => setTab("preferences")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === "preferences"
                ? "bg-[#142B3B] text-white"
                : "text-[#718096] hover:text-[#172B3A]"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Travel Preferences
          </button>
        </div>
      </div>

      {tab === "places" ? (
        <div className="space-y-6">
          {/* Quick Place Finder */}
          <div className="surface-card p-6 space-y-4">
            <h2 className="font-bold text-[#142B3B] text-sm">Discover &amp; Bookmark Places</h2>
            <form onSubmit={handlePlaceSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Coorg waterfalls, Ooty restaurants, hotels..."
                  className="input-field pl-10"
                />
              </div>
              <button type="submit" disabled={searching} className="btn-secondary shrink-0">
                {searching ? "Searching..." : "Search"}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {searchResults.map((p) => (
                  <div
                    key={p.place_id}
                    className="p-3.5 rounded-xl border border-[#142B3B]/8 bg-[#F8F7F2] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#172B3A] truncate">{p.name}</p>
                      <p className="text-xs text-[#718096] capitalize mt-0.5">
                        {p.category} • {p.city || p.address}
                      </p>
                    </div>
                    <button
                      onClick={() => handleSavePlace(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#4C9A78] text-white text-xs font-semibold shrink-0 hover:bg-[#3C7D61]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved List Filters */}
          <div className="flex gap-2 flex-wrap">
            {["all", "destination", "attraction", "restaurant", "hotel"].map((c) => (
              <button
                key={c}
                onClick={() => setCatFilter(c)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors ${
                  catFilter === c
                    ? "bg-[#142B3B] text-white"
                    : "bg-white border border-[#142B3B]/10 text-[#172B3A] hover:bg-[#F8F7F2]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {tourismFavs.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-bold text-[#142B3B] text-base flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                India Tourism Explorer Favorites ({tourismFavs.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {tourismFavs.map((d) => (
                  <div key={d.id} className="surface-card surface-card-hover overflow-hidden flex flex-col">
                    <img src={d.featured_image} alt={d.name} className="h-40 w-full object-cover" />
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div>
                        <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#EFF7F3] text-[#4C9A78]">
                          {d.category} • {d.division_name}
                        </span>
                        <Link
                          href={`/explore/destinations/${d.slug}`}
                          className="block font-bold text-[#172B3A] hover:text-[#247BA0] mt-2"
                        >
                          {d.name}
                        </Link>
                        <p className="text-xs text-[#718096] mt-0.5">{d.district}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2.5 border-t border-[#142B3B]/8">
                        <Link
                          href={`/explore/destinations/${d.slug}`}
                          className="text-xs font-semibold text-[#247BA0] hover:underline"
                        >
                          View Details
                        </Link>
                        <button
                          onClick={async () => {
                            await apiFetch(`/api/tourism/favorites/${d.id}`, { method: "DELETE" });
                            setTourismFavs((prev) => prev.filter((x) => x.id !== d.id));
                            notify("Removed from Tourism Favorites.", "info");
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {places.length === 0 && tourismFavs.length === 0 ? (
            <div className="surface-card p-12 text-center space-y-2">
              <Bookmark className="w-10 h-10 text-[#718096]/40 mx-auto" />
              <h3 className="font-bold text-[#142B3B]">No saved places yet</h3>
              <p className="text-sm text-[#718096]">
                Use the search bar above or click &ldquo;Save&rdquo; on any map marker in the AI Trip Planner.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {places.map((p) => (
                <div key={p.id} className="surface-card surface-card-hover overflow-hidden flex flex-col">
                  {p.image_url && (
                    <img src={p.image_url} alt={p.name} className="h-40 w-full object-cover" />
                  )}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-[#EDF6FA] text-[#247BA0]">
                          {p.category}
                        </span>
                        {p.rating && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {p.rating}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-[#172B3A] mt-2">{p.name}</h3>
                      {p.address && (
                        <p className="text-xs text-[#718096] flex items-center gap-1 mt-1">
                          <MapPin className="w-3 h-3 shrink-0 text-[#4C9A78]" />
                          <span className="truncate">{p.address}</span>
                        </p>
                      )}
                      {p.description && (
                        <p className="text-xs text-[#718096] mt-2 line-clamp-2">{p.description}</p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[#142B3B]/8 flex items-center justify-between">
                      <span className="text-[10px] uppercase text-[#718096]">{p.data_source}</span>
                      <button
                        onClick={() => handleRemoveFavorite(p.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSavePreferences} className="surface-card p-6 sm:p-8 space-y-6 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Preferred Travel Style</span>
              <input
                value={prefs.preferred_travel_style}
                onChange={(e) => setPrefs({ ...prefs, preferred_travel_style: e.target.value })}
                className="input-field"
              />
            </label>

            <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Default Trip Budget (₹)</span>
              <input
                type="number"
                value={prefs.preferred_budget}
                onChange={(e) => setPrefs({ ...prefs, preferred_budget: Number(e.target.value) || 10000 })}
                className="input-field"
              />
            </label>

            <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Preferred Accommodation Type</span>
              <input
                value={prefs.preferred_accommodation}
                onChange={(e) => setPrefs({ ...prefs, preferred_accommodation: e.target.value })}
                className="input-field"
              />
            </label>

            <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Food Preferences</span>
              <input
                value={prefs.food_preferences}
                onChange={(e) => setPrefs({ ...prefs, food_preferences: e.target.value })}
                className="input-field"
              />
            </label>

            <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Preferred Travel Mode</span>
              <select
                value={prefs.preferred_travel_mode}
                onChange={(e) => setPrefs({ ...prefs, preferred_travel_mode: e.target.value })}
                className="input-field"
              >
                <option value="Car">Car</option>
                <option value="SUV">SUV</option>
                <option value="Bike">Motorcycle / Bike</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
                <span>Mileage (km/L)</span>
                <input
                  type="number"
                  value={prefs.vehicle_mileage_km_per_l}
                  onChange={(e) =>
                    setPrefs({ ...prefs, vehicle_mileage_km_per_l: Number(e.target.value) || 15 })
                  }
                  className="input-field"
                />
              </label>
              <label className="text-xs font-semibold text-[#172B3A] space-y-1.5">
                <span>Fuel (₹/L)</span>
                <input
                  type="number"
                  value={prefs.fuel_price_per_l}
                  onChange={(e) =>
                    setPrefs({ ...prefs, fuel_price_per_l: Number(e.target.value) || 102 })
                  }
                  className="input-field"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-[#172B3A] block">Favorite Activities</span>
            <div className="flex flex-wrap gap-2">
              {ACTIVITY_OPTIONS.map((act) => {
                const active = prefs.favorite_activities.includes(act);
                return (
                  <button
                    type="button"
                    key={act}
                    onClick={() => toggleActivity(act)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#4C9A78] text-white"
                        : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EDF6FA]"
                    }`}
                  >
                    {act}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" disabled={savingPrefs} className="btn-primary">
            <Save className="w-4 h-4 text-[#4C9A78]" />
            {savingPrefs ? "Saving..." : "Save Travel Preferences"}
          </button>
        </form>
      )}
    </div>
  );
}
