"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Compass,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import type { ItineraryItem, PlaceItem, TripDay, TripPlan } from "@/types";

interface ItineraryEditorProps {
  plan: TripPlan;
  onChange: (updatedPlan: TripPlan) => void;
  onRouteRecalculate?: (updatedPlan: TripPlan) => void;
  onSelectMapItem?: (item: ItineraryItem) => void;
  onRegenerateDay?: (dayNumber: number) => void;
  onRegenerateTrip?: () => void;
  busy?: boolean;
}

export function ItineraryEditor({
  plan,
  onChange,
  onRouteRecalculate,
  onSelectMapItem,
  onRegenerateDay,
  onRegenerateTrip,
  busy = false,
}: ItineraryEditorProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    place_name: string;
    arrival_time: string;
    duration_minutes: number;
    estimated_expense: number;
    description: string;
  }>({ place_name: "", arrival_time: "", duration_minutes: 60, estimated_expense: 0, description: "" });

  const [addModalDay, setAddModalDay] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PlaceItem[]>([]);
  const [searching, setSearching] = useState(false);

  const updateDayItems = (dayNumber: number, newItems: ItineraryItem[], recalcRoute = true) => {
    const normalized = newItems.map((it, idx) => ({ ...it, order_index: idx }));
    const nextDays: TripDay[] = plan.days.map((d) =>
      d.day_number === dayNumber ? { ...d, items: normalized } : d
    );
    const updatedPlan = { ...plan, days: nextDays };
    onChange(updatedPlan);
    if (recalcRoute && onRouteRecalculate) {
      onRouteRecalculate(updatedPlan);
    }
  };

  const handleMove = (dayNumber: number, idx: number, direction: -1 | 1) => {
    const day = plan.days.find((d) => d.day_number === dayNumber);
    if (!day) return;
    const target = idx + direction;
    if (target < 0 || target >= day.items.length) return;
    const copy = [...day.items];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    updateDayItems(dayNumber, copy);
  };

  const handleRemove = (dayNumber: number, idx: number) => {
    const day = plan.days.find((d) => d.day_number === dayNumber);
    if (!day) return;
    updateDayItems(
      dayNumber,
      day.items.filter((_, i) => i !== idx)
    );
  };

  const startEdit = (dayNumber: number, idx: number, item: ItineraryItem) => {
    setEditingKey(`${dayNumber}-${idx}`);
    setEditForm({
      place_name: item.place_name,
      arrival_time: item.arrival_time || "10:00 AM",
      duration_minutes: item.duration_minutes || 60,
      estimated_expense: item.estimated_expense || 0,
      description: item.description || "",
    });
  };

  const saveEdit = (dayNumber: number, idx: number) => {
    const day = plan.days.find((d) => d.day_number === dayNumber);
    if (!day) return;
    const updated = day.items.map((it, i) =>
      i === idx
        ? {
            ...it,
            place_name: editForm.place_name,
            arrival_time: editForm.arrival_time,
            duration_minutes: editForm.duration_minutes,
            estimated_expense: editForm.estimated_expense,
            description: editForm.description,
          }
        : it
    );
    updateDayItems(dayNumber, updated);
    setEditingKey(null);
  };

  const openAddPlaceModal = async (dayNumber: number) => {
    setAddModalDay(dayNumber);
    setSearchQuery(plan.destination);
    setSearching(true);
    try {
      const res = await apiFetch<{ results: PlaceItem[] }>(
        `/api/places/search?query=${encodeURIComponent(plan.destination)}&limit=8`
      );
      setSearchResults(res.results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const runPlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await apiFetch<{ results: PlaceItem[] }>(
        `/api/places/search?query=${encodeURIComponent(searchQuery)}&limit=8`
      );
      setSearchResults(res.results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const runNearbySearch = async (category?: string) => {
    const lat = plan.destination_lat ?? 12.3375;
    const lng = plan.destination_lng ?? 75.8069;
    setSearching(true);
    try {
      const catParam = category ? `&category=${encodeURIComponent(category)}` : "";
      const res = await apiFetch<{ results: PlaceItem[] }>(
        `/api/places/nearby?latitude=${lat}&longitude=${lng}&radius_meters=25000${catParam}&limit=8`
      );
      setSearchResults(res.results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const addPlaceToDay = (place: PlaceItem) => {
    if (addModalDay == null) return;
    const day = plan.days.find((d) => d.day_number === addModalDay);
    if (!day) return;
    const newItem: ItineraryItem = {
      order_index: day.items.length,
      place_id: place.place_id,
      place_name: place.name,
      category: place.category,
      description: place.description,
      location_address: place.address,
      latitude: place.latitude,
      longitude: place.longitude,
      arrival_time: "03:00 PM",
      duration_minutes: place.estimated_visit_minutes || 60,
      distance_from_prev_km: 8.5,
      travel_minutes_from_prev: 20,
      estimated_expense: place.estimated_cost || 0,
      rating: place.rating,
      opening_hours: place.opening_hours,
      image_url: place.image_url,
      google_maps_uri: place.google_maps_uri,
      is_verified: place.is_verified,
      data_source: place.data_source,
    };
    updateDayItems(addModalDay, [...day.items, newItem]);
    setAddModalDay(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Day-by-Day Itinerary</h3>
          <p className="text-xs text-slate-500">
            Click any stop to view on map, reorder activities, edit timings, or add places.
          </p>
        </div>
        {onRegenerateTrip && (
          <button
            onClick={onRegenerateTrip}
            disabled={busy}
            className="btn-ghost text-xs py-2 px-3.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#247BA0] ${busy ? "animate-spin" : ""}`} />
            Regenerate Full Itinerary
          </button>
        )}
      </div>

      <div className="space-y-4">
        {plan.days.map((day) => (
          <div key={day.day_number} className="surface-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F8F7F2] border-b border-[#142B3B]/8 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#142B3B] text-white text-xs font-bold">
                    Day {day.day_number}
                  </span>
                  <h4 className="font-bold text-[#142B3B] text-sm sm:text-base">{day.title}</h4>
                </div>
                {day.summary && <p className="text-xs text-[#718096] mt-1">{day.summary}</p>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => openAddPlaceModal(day.day_number)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#142B3B]/10 text-xs font-semibold text-[#172B3A] hover:bg-[#EDF6FA] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[#247BA0]" /> Add Place
                </button>
                {onRegenerateDay && (
                  <button
                    onClick={() => onRegenerateDay(day.day_number)}
                    disabled={busy}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#142B3B]/10 text-xs font-semibold text-[#172B3A] hover:bg-[#EFF7F3] disabled:opacity-60 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#4C9A78]" /> Refresh Day
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {day.items.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No stops planned for this day yet. Click &ldquo;Add Place&rdquo; to add an activity.
                </div>
              ) : (
                day.items.map((item, idx) => {
                  const key = `${day.day_number}-${idx}`;
                  const isEditing = editingKey === key;

                  return (
                    <div
                      key={key}
                      className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row gap-3.5"
                    >
                      {item.image_url && (
                        <img
                          src={resolveMediaUrl(item.image_url)}
                          alt={item.place_name}
                          className="w-full sm:w-24 h-28 sm:h-20 rounded-xl object-cover shrink-0 cursor-pointer"
                          onClick={() => onSelectMapItem?.(item)}
                        />
                      )}

                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="space-y-2.5 bg-white p-3 rounded-xl border border-brand-200">
                            <input
                              value={editForm.place_name}
                              onChange={(e) => setEditForm({ ...editForm, place_name: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold"
                              placeholder="Place name"
                            />
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                value={editForm.arrival_time}
                                onChange={(e) => setEditForm({ ...editForm, arrival_time: e.target.value })}
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                                placeholder="Time"
                              />
                              <input
                                type="number"
                                value={editForm.duration_minutes}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, duration_minutes: Number(e.target.value) || 60 })
                                }
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                                placeholder="Mins"
                              />
                              <input
                                type="number"
                                value={editForm.estimated_expense}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, estimated_expense: Number(e.target.value) || 0 })
                                }
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                                placeholder="₹ Cost"
                              />
                            </div>
                            <textarea
                              value={editForm.description}
                              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                              rows={2}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                              placeholder="Notes / description"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => setEditingKey(null)}
                                className="px-3 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => saveEdit(day.day_number, idx)}
                                className="px-3 py-1 rounded-lg text-xs font-semibold bg-brand-500 text-white hover:bg-brand-600"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#247BA0] bg-[#EDF6FA] px-2 py-0.5 rounded-md">
                                {item.arrival_time || "Flexible"}
                              </span>
                              <button
                                onClick={() => onSelectMapItem?.(item)}
                                className="font-semibold text-[#142B3B] text-sm hover:text-[#247BA0] text-left"
                              >
                                {item.place_name}
                              </button>
                              <span className="text-[11px] capitalize px-2 py-0.5 rounded-full bg-[#F8F7F2] text-[#718096] font-medium">
                                {item.category}
                              </span>
                              {item.rating && (
                                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {item.rating}
                                </span>
                              )}
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 ml-auto">
                                {item.is_verified ? "Verified" : "Demo"}
                              </span>
                            </div>

                            {item.description && (
                              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.description}</p>
                            )}

                            <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-slate-500">
                              {item.location_address && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400" />
                                  <span className="truncate max-w-[220px]">{item.location_address}</span>
                                </span>
                              )}
                              {item.duration_minutes != null && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  {item.duration_minutes} min
                                </span>
                              )}
                              {item.distance_from_prev_km != null && item.distance_from_prev_km > 0 && (
                                <span>
                                  +{item.distance_from_prev_km} km ({item.travel_minutes_from_prev ?? 20} min travel)
                                </span>
                              )}
                              {item.estimated_expense != null && item.estimated_expense > 0 && (
                                <span className="font-semibold text-slate-700">
                                  Est. ₹{item.estimated_expense.toLocaleString("en-IN")}
                                </span>
                              )}
                              {item.google_maps_uri && (
                                <a
                                  href={item.google_maps_uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" /> Maps
                                </a>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Item Controls */}
                      {!isEditing && (
                        <div className="flex sm:flex-col items-center justify-end gap-1 shrink-0">
                          <button
                            onClick={() => handleMove(day.day_number, idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleMove(day.day_number, idx, 1)}
                            disabled={idx === day.items.length - 1}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => startEdit(day.day_number, idx, item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50"
                            title="Edit activity"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleRemove(day.day_number, idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Remove activity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Place Search Modal */}
      {addModalDay !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-900">Add Place to Day {addModalDay}</h4>
              <button
                onClick={() => setAddModalDay(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <form onSubmit={runPlaceSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search waterfalls, restaurants, hotels..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600"
                >
                  Search
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <Compass className="w-3 h-3 text-brand-500" /> Nearby:
                </span>
                {[
                  { label: "Attractions", val: "attraction" },
                  { label: "Restaurants", val: "restaurant" },
                  { label: "Hotels", val: "hotel" },
                ].map((btn) => (
                  <button
                    key={btn.val}
                    type="button"
                    onClick={() => runNearbySearch(btn.val)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-brand-50 text-xs font-medium text-slate-700 hover:text-brand-700 transition-colors"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2">
                {searching ? (
                  <p className="text-sm text-slate-500 py-6 text-center">Searching places...</p>
                ) : searchResults.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No places found. Try another keyword.</p>
                ) : (
                  searchResults.map((place) => (
                    <div
                      key={place.place_id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:border-brand-300"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900 truncate">{place.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {place.category} • {place.address || place.city}
                        </p>
                      </div>
                      <button
                        onClick={() => addPlaceToDay(place)}
                        className="px-3 py-1.5 rounded-xl bg-brand-50 text-brand-600 text-xs font-semibold hover:bg-brand-100 shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
