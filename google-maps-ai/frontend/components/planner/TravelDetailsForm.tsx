"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bike,
  Bus,
  Calendar,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Footprints,
  Heart,
  Landmark,
  MapPin,
  Mountain,
  Palmtree,
  Plane,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Trees,
  User,
  Users,
  Utensils,
  Wallet,
  Waves,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { PlaceAutocompletePrediction, PlaceItem } from "@/types";

export interface TravelFormSubmission {
  origin: string;
  destination: string;
  origin_coordinates?: { lat: number; lng: number } | null;
  destination_coordinates?: { lat: number; lng: number } | null;
  transport_mode: "CAR" | "MOTORCYCLE" | "TRAIN" | "BUS" | "FLIGHT" | "BICYCLE" | "WALK" | "OTHER";
  custom_transport?: string | null;
  travel_group: "SOLO" | "COUPLE" | "FAMILY" | "FRIENDS" | "GROUP";
  traveller_count?: number | null;
  departure_date?: string | null;
  return_date?: string | null;
  flexible_dates: boolean;
  trip_duration: number;
  budget?: number | null;
  budget_type: "TOTAL" | "PER_PERSON";
  budget_tier?: "BUDGET" | "MODERATE" | "PREMIUM" | "LUXURY" | null;
  interests: string[];
  preferences: string[];
}

interface TravelDetailsFormProps {
  onSubmit: (payload: TravelFormSubmission) => Promise<void> | void;
  submitting?: boolean;
  initialDestination?: string;
  defaultOrigin?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

const TRANSPORT_OPTIONS: {
  id: TravelFormSubmission["transport_mode"];
  label: string;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "CAR", label: "Car", desc: "Flexible highway drive with stops", Icon: Car },
  { id: "MOTORCYCLE", label: "Bike / Motorcycle", desc: "Two-wheeler & mountain touring", Icon: Bike },
  { id: "TRAIN", label: "Train", desc: "Rail transit corridor estimate", Icon: TrainFront },
  { id: "BUS", label: "Bus", desc: "Intercity coach & transit corridor", Icon: Bus },
  { id: "FLIGHT", label: "Flight", desc: "Aerial corridor + local ground trip", Icon: Plane },
  { id: "BICYCLE", label: "Bicycle", desc: "Scenic cycling routes & trails", Icon: Bike },
  { id: "WALK", label: "Walking", desc: "Heritage walks & trek paths", Icon: Footprints },
  { id: "OTHER", label: "Other transport", desc: "Specify cab, campervan, ferry, etc.", Icon: Compass },
];

const GROUP_OPTIONS: {
  id: TravelFormSubmission["travel_group"];
  label: string;
  desc: string;
  defaultCount?: number;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "SOLO", label: "Solo Traveller", desc: "Exploring alone.", defaultCount: 1, Icon: User },
  { id: "COUPLE", label: "Couple", desc: "A romantic or leisure trip.", defaultCount: 2, Icon: Heart },
  { id: "FAMILY", label: "Family", desc: "Travelling with family.", defaultCount: 4, Icon: Users },
  { id: "FRIENDS", label: "Friends", desc: "Adventure with friends.", defaultCount: 4, Icon: Users },
  { id: "GROUP", label: "Group Tour", desc: "Travelling with a larger group.", defaultCount: 6, Icon: Users },
];

const DURATION_PRESETS = [
  { label: "1 day", days: 1 },
  { label: "2–3 days", days: 3 },
  { label: "4–5 days", days: 5 },
  { label: "6–7 days", days: 7 },
  { label: "More than 7 days", days: 10 },
];

const BUDGET_TIERS: {
  id: NonNullable<TravelFormSubmission["budget_tier"]>;
  label: string;
  sampleAmount: number;
}[] = [
  { id: "BUDGET", label: "Budget friendly", sampleAmount: 5000 },
  { id: "MODERATE", label: "Moderate", sampleAmount: 10000 },
  { id: "PREMIUM", label: "Premium", sampleAmount: 20000 },
  { id: "LUXURY", label: "Luxury", sampleAmount: 50000 },
];

const BUDGET_PRESETS = [5000, 10000, 20000, 50000];

const INTEREST_CARDS = [
  { label: "Mountains", Icon: Mountain },
  { label: "Beaches", Icon: Palmtree },
  { label: "Waterfalls", Icon: Waves },
  { label: "Historical places", Icon: Landmark },
  { label: "Temples and spiritual destinations", Icon: Sparkles },
  { label: "Wildlife and nature", Icon: Trees },
  { label: "Adventure", Icon: Compass },
  { label: "Shopping", Icon: ShoppingBag },
  { label: "Food and restaurants", Icon: Utensils },
  { label: "Photography", Icon: Camera },
  { label: "Cultural experiences", Icon: Landmark },
  { label: "Relaxation", Icon: Heart },
];

const PREFERENCE_OPTIONS = [
  "Family-friendly places",
  "Less crowded destinations",
  "Popular tourist attractions",
  "Hidden gems",
  "Comfortable travel",
  "Adventure-focused travel",
  "Nature-focused travel",
];

export function TravelDetailsForm({
  onSubmit,
  submitting = false,
  initialDestination = "",
  defaultOrigin = "",
  collapsed = false,
  onToggleCollapse,
}: TravelDetailsFormProps) {
  const [origin, setOrigin] = useState(defaultOrigin);
  const [destination, setDestination] = useState(initialDestination);
  const [originCoords, setOriginCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [originPreds, setOriginPreds] = useState<PlaceAutocompletePrediction[]>([]);
  const [destPreds, setDestPreds] = useState<PlaceAutocompletePrediction[]>([]);

  const [transportMode, setTransportMode] = useState<TravelFormSubmission["transport_mode"]>("CAR");
  const [customTransport, setCustomTransport] = useState("");

  const [travelGroup, setTravelGroup] = useState<TravelFormSubmission["travel_group"]>("COUPLE");
  const [travellerCount, setTravellerCount] = useState<number | null>(2);
  const [countUnsure, setCountUnsure] = useState(false);

  const [departureDate, setDepartureDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [flexibleDates, setFlexibleDates] = useState(false);
  const [durationDays, setDurationDays] = useState<number>(3);
  const [customDurationMode, setCustomDurationMode] = useState(false);

  const [budgetTier, setBudgetTier] = useState<TravelFormSubmission["budget_tier"]>(null);
  const [budgetAmount, setBudgetAmount] = useState<string>("");
  const [budgetType, setBudgetType] = useState<"TOTAL" | "PER_PERSON">("TOTAL");

  const [interests, setInterests] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<string[]>([]);
  const [skipPreferences, setSkipPreferences] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const originWrapRef = useRef<HTMLDivElement | null>(null);
  const destWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (defaultOrigin && !origin) setOrigin(defaultOrigin);
  }, [defaultOrigin, origin]);

  useEffect(() => {
    if (initialDestination && !destination) setDestination(initialDestination);
  }, [initialDestination, destination]);

  useEffect(() => {
    const closeDropdowns = (e: MouseEvent) => {
      if (originWrapRef.current && !originWrapRef.current.contains(e.target as Node)) {
        setOriginPreds([]);
      }
      if (destWrapRef.current && !destWrapRef.current.contains(e.target as Node)) {
        setDestPreds([]);
      }
    };
    document.addEventListener("mousedown", closeDropdowns);
    return () => document.removeEventListener("mousedown", closeDropdowns);
  }, []);

  // Derive duration from departure & return date when both are set
  useEffect(() => {
    if (departureDate && returnDate && !flexibleDates) {
      const start = new Date(departureDate);
      const end = new Date(returnDate);
      const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (diff >= 1 && diff <= 30) {
        setDurationDays(diff);
      }
    }
  }, [departureDate, returnDate, flexibleDates]);

  const fetchAutocomplete = async (val: string, setter: (preds: PlaceAutocompletePrediction[]) => void) => {
    if (val.trim().length < 2) {
      setter([]);
      return;
    }
    try {
      const res = await apiFetch<{ predictions: PlaceAutocompletePrediction[] }>(
        `/api/places/autocomplete?input=${encodeURIComponent(val.trim())}`
      );
      setter(res.predictions || []);
    } catch {
      setter([]);
    }
  };

  const selectPrediction = async (
    pred: PlaceAutocompletePrediction,
    kind: "origin" | "destination"
  ) => {
    const displayName = pred.main_text || pred.text;
    if (kind === "origin") {
      setOrigin(displayName);
      setOriginPreds([]);
    } else {
      setDestination(displayName);
      setDestPreds([]);
    }
    try {
      const detail = await apiFetch<PlaceItem | null>(
        `/api/places/details?place_id=${encodeURIComponent(pred.place_id)}`
      );
      if (detail && typeof detail.latitude === "number" && typeof detail.longitude === "number") {
        const coords = { lat: detail.latitude, lng: detail.longitude };
        if (kind === "origin") setOriginCoords(coords);
        else setDestCoords(coords);
      }
    } catch {
      // keep selected name even if coordinate lookup is unavailable
    }
  };

  const swapLocations = () => {
    setOrigin(destination);
    setDestination(origin);
    setOriginCoords(destCoords);
    setDestCoords(originCoords);
    setOriginPreds([]);
    setDestPreds([]);
  };

  const toggleInterest = (label: string) => {
    setInterests((prev) => (prev.includes(label) ? prev.filter((i) => i !== label) : [...prev, label]));
  };

  const togglePreference = (label: string) => {
    setSkipPreferences(false);
    setPreferences((prev) => (prev.includes(label) ? prev.filter((p) => p !== label) : [...prev, label]));
  };

  const completionPct = useMemo(() => {
    let score = 0;
    if (origin.trim().length >= 2) score += 20;
    if (destination.trim().length >= 2) score += 20;
    if (transportMode) score += 15;
    if (travelGroup) score += 15;
    if (durationDays >= 1) score += 15;
    if (interests.length > 0 || budgetAmount || budgetTier || flexibleDates) score += 15;
    return Math.min(score, 100);
  }, [origin, destination, transportMode, travelGroup, durationDays, interests.length, budgetAmount, budgetTier, flexibleDates]);

  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (origin.trim().length < 2) {
      setValidationError("Please enter your starting location.");
      return;
    }
    if (destination.trim().length < 2) {
      setValidationError("Please enter your destination.");
      return;
    }
    if (transportMode === "OTHER" && !customTransport.trim()) {
      setValidationError("Please specify your transport method for 'Other transport'.");
      return;
    }
    if (!flexibleDates && departureDate && returnDate && returnDate < departureDate) {
      setValidationError("Return date cannot be earlier than your travel date.");
      return;
    }
    if (durationDays < 1 || durationDays > 30) {
      setValidationError("Trip duration must be between 1 and 30 days.");
      return;
    }

    const parsedBudget = budgetAmount.trim() ? Number(budgetAmount.replace(/,/g, "")) : null;
    if (parsedBudget !== null && (Number.isNaN(parsedBudget) || parsedBudget < 500)) {
      setValidationError("Custom budget must be at least ₹500 (or leave blank to plan without a fixed limit).");
      return;
    }

    await onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      origin_coordinates: originCoords,
      destination_coordinates: destCoords,
      transport_mode: transportMode,
      custom_transport: transportMode === "OTHER" ? customTransport.trim() : null,
      travel_group: travelGroup,
      traveller_count: countUnsure ? null : travellerCount,
      departure_date: flexibleDates ? null : departureDate || null,
      return_date: flexibleDates ? null : returnDate || null,
      flexible_dates: flexibleDates,
      trip_duration: durationDays,
      budget: parsedBudget,
      budget_type: budgetType,
      budget_tier: budgetTier,
      interests,
      preferences: skipPreferences ? [] : preferences,
    });
  };

  return (
    <div className="glass-card overflow-hidden">
      {/* Welcome Banner */}
      <div className="bg-[#142B3B] text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8AD3B4]">
            <Compass className="w-3.5 h-3.5" /> Interactive Trip Builder
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Welcome to Google Maps AI Travel Planner!
          </h2>
          <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
            Let&apos;s plan your next adventure. Tell me a little about your journey and I&apos;ll create a personalized travel plan for you.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right hidden sm:block">
            <p className="text-[11px] text-white/70">Form Readiness</p>
            <p className="text-sm font-bold text-[#8AD3B4]">{completionPct}%</p>
          </div>
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors"
            >
              {collapsed ? (
                <>
                  Open Travel Form <ChevronDown className="w-4 h-4" />
                </>
              ) : (
                <>
                  Hide Form <ChevronUp className="w-4 h-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full bg-[#142B3B]/10">
        <div
          className="h-full bg-gradient-to-r from-[#247BA0] to-[#4C9A78] transition-all duration-300"
          style={{ width: `${completionPct}%` }}
        />
      </div>

      {!collapsed && (
        <form onSubmit={handlePlanSubmit} className="p-6 space-y-8 bg-white">
          {/* SECTION 2: WHERE ARE YOU GOING? */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs flex items-center justify-center font-extrabold">
                  1
                </span>
                Where are you going?
              </h3>
              <button
                type="button"
                onClick={swapLocations}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8F7F2] hover:bg-[#EDF6FA] text-xs font-semibold text-[#142B3B] border border-[#142B3B]/10 transition-colors"
                title="Swap starting location and destination"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#247BA0]" />
                Swap Locations
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Starting Location */}
              <div className="relative" ref={originWrapRef}>
                <label className="block text-xs font-semibold text-[#172B3A] mb-1.5">
                  Where are you starting from? <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#4C9A78] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => {
                      setOrigin(e.target.value);
                      setOriginCoords(null);
                      fetchAutocomplete(e.target.value, setOriginPreds);
                    }}
                    placeholder="Enter your starting city or location"
                    className="input-field pl-10 pr-8"
                  />
                  {origin && (
                    <button
                      type="button"
                      onClick={() => {
                        setOrigin("");
                        setOriginCoords(null);
                        setOriginPreds([]);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#718096] hover:text-[#142B3B]"
                      aria-label="Clear starting location"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {originCoords && (
                  <p className="text-[11px] text-[#4C9A78] font-medium mt-1">
                    Verified coords: {originCoords.lat.toFixed(4)}, {originCoords.lng.toFixed(4)}
                  </p>
                )}
                {originPreds.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#142B3B]/10 rounded-xl shadow-elevated z-30 overflow-hidden">
                    {originPreds.map((pred) => (
                      <button
                        type="button"
                        key={pred.place_id}
                        onClick={() => selectPrediction(pred, "origin")}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8F7F2] text-xs flex items-center gap-2 border-b border-[#142B3B]/6 last:border-0"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#4C9A78] shrink-0" />
                        <span className="font-semibold text-[#172B3A]">{pred.main_text}</span>
                        {pred.secondary_text && (
                          <span className="text-[#718096] truncate">{pred.secondary_text}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Destination */}
              <div className="relative" ref={destWrapRef}>
                <label className="block text-xs font-semibold text-[#172B3A] mb-1.5">
                  Where do you want to go? <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#247BA0] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => {
                      setDestination(e.target.value);
                      setDestCoords(null);
                      fetchAutocomplete(e.target.value, setDestPreds);
                    }}
                    placeholder="Enter your destination"
                    className="input-field pl-10 pr-8"
                  />
                  {destination && (
                    <button
                      type="button"
                      onClick={() => {
                        setDestination("");
                        setDestCoords(null);
                        setDestPreds([]);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#718096] hover:text-[#142B3B]"
                      aria-label="Clear destination"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {destCoords && (
                  <p className="text-[11px] text-[#247BA0] font-medium mt-1">
                    Verified coords: {destCoords.lat.toFixed(4)}, {destCoords.lng.toFixed(4)}
                  </p>
                )}
                {destPreds.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#142B3B]/10 rounded-xl shadow-elevated z-30 overflow-hidden">
                    {destPreds.map((pred) => (
                      <button
                        type="button"
                        key={pred.place_id}
                        onClick={() => selectPrediction(pred, "destination")}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8F7F2] text-xs flex items-center gap-2 border-b border-[#142B3B]/6 last:border-0"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#247BA0] shrink-0" />
                        <span className="font-semibold text-[#172B3A]">{pred.main_text}</span>
                        {pred.secondary_text && (
                          <span className="text-[#718096] truncate">{pred.secondary_text}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 3: HOW ARE YOU TRAVELLING? */}
          <div className="space-y-3 pt-4 border-t border-[#142B3B]/8">
            <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs flex items-center justify-center font-extrabold">
                2
              </span>
              How are you travelling?
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {TRANSPORT_OPTIONS.map(({ id, label, desc, Icon }) => {
                const selected = transportMode === id;
                return (
                  <button
                    type="button"
                    key={id}
                    onClick={() => setTransportMode(id)}
                    className={`text-left p-3.5 rounded-2xl border transition-all duration-150 flex flex-col gap-2 ${
                      selected
                        ? "border-[#247BA0] bg-[#EDF6FA] ring-2 ring-[#247BA0]/20 shadow-card"
                        : "border-[#142B3B]/10 bg-[#F8F7F2]/60 hover:bg-white hover:border-[#247BA0]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          selected ? "bg-[#247BA0] text-white" : "bg-white text-[#142B3B]"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#247BA0]" />}
                    </div>
                    <div>
                      <p className="font-bold text-xs sm:text-sm text-[#142B3B]">{label}</p>
                      <p className="text-[11px] text-[#718096] leading-snug mt-0.5">{desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {transportMode === "OTHER" && (
              <div className="max-w-md pt-1">
                <label className="block text-xs font-semibold text-[#172B3A] mb-1">
                  Please specify your transport method <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={customTransport}
                  onChange={(e) => setCustomTransport(e.target.value)}
                  placeholder="e.g., Campervan, Rented Taxi, Cruise Ferry"
                  className="input-field"
                />
              </div>
            )}
          </div>

          {/* SECTION 4: WHO IS JOINING YOUR JOURNEY? */}
          <div className="space-y-4 pt-4 border-t border-[#142B3B]/8">
            <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs flex items-center justify-center font-extrabold">
                3
              </span>
              Who is joining your journey?
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {GROUP_OPTIONS.map(({ id, label, desc, defaultCount, Icon }) => {
                const selected = travelGroup === id;
                return (
                  <button
                    type="button"
                    key={id}
                    onClick={() => {
                      setTravelGroup(id);
                      if (id === "SOLO") {
                        setTravellerCount(1);
                        setCountUnsure(false);
                      } else if (id === "COUPLE") {
                        setTravellerCount(2);
                        setCountUnsure(false);
                      } else if (!countUnsure && (!travellerCount || travellerCount <= 2)) {
                        setTravellerCount(defaultCount || 4);
                      }
                    }}
                    className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                      selected
                        ? "border-[#4C9A78] bg-[#EFF7F3] ring-2 ring-[#4C9A78]/20 shadow-card"
                        : "border-[#142B3B]/10 bg-[#F8F7F2]/60 hover:bg-white hover:border-[#4C9A78]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-4 h-4 ${selected ? "text-[#4C9A78]" : "text-[#718096]"}`} />
                      {selected && <Check className="w-3.5 h-3.5 text-[#4C9A78]" />}
                    </div>
                    <p className="font-bold text-xs text-[#142B3B]">{label}</p>
                    <p className="text-[11px] text-[#718096] leading-tight">{desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[#172B3A]">Number of travellers:</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={countUnsure || travelGroup === "SOLO"}
                  value={countUnsure ? "" : travellerCount ?? ""}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    setTravellerCount(Number.isNaN(n) ? null : Math.max(1, Math.min(50, n)));
                  }}
                  placeholder="Optional"
                  className="input-field w-24 py-1.5 text-center"
                />
              </div>

              {travelGroup !== "SOLO" && travelGroup !== "COUPLE" && (
                <label className="inline-flex items-center gap-2 text-xs text-[#718096] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={countUnsure}
                    onChange={(e) => {
                      setCountUnsure(e.target.checked);
                      if (e.target.checked) setTravellerCount(null);
                    }}
                    className="rounded border-[#142B3B]/20 text-[#4C9A78]"
                  />
                  Group size not decided yet
                </label>
              )}
            </div>
          </div>

          {/* SECTION 5: TRIP DURATION & DATES */}
          <div className="space-y-4 pt-4 border-t border-[#142B3B]/8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs flex items-center justify-center font-extrabold">
                  4
                </span>
                Trip Duration &amp; Dates
              </h3>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172B3A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={flexibleDates}
                  onChange={(e) => setFlexibleDates(e.target.checked)}
                  className="rounded border-[#142B3B]/20 text-[#247BA0]"
                />
                Flexible travel dates
              </label>
            </div>

            {!flexibleDates && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                <label className="text-xs font-semibold text-[#172B3A] space-y-1">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#247BA0]" /> Travel Date (Optional)
                  </span>
                  <input
                    type="date"
                    value={departureDate}
                    onChange={(e) => setDepartureDate(e.target.value)}
                    className="input-field py-2"
                  />
                </label>

                <label className="text-xs font-semibold text-[#172B3A] space-y-1">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#4C9A78]" /> Return Date (Optional)
                  </span>
                  <input
                    type="date"
                    value={returnDate}
                    min={departureDate || undefined}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="input-field py-2"
                  />
                </label>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#172B3A]">Trip Duration:</p>
              <div className="flex flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((p) => {
                  const active = !customDurationMode && durationDays === p.days;
                  return (
                    <button
                      type="button"
                      key={p.label}
                      onClick={() => {
                        setCustomDurationMode(false);
                        setDurationDays(p.days);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        active
                          ? "bg-[#142B3B] text-white"
                          : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EDF6FA]"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCustomDurationMode(true)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    customDurationMode
                      ? "bg-[#247BA0] text-white"
                      : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EDF6FA]"
                  }`}
                >
                  Custom duration
                </button>
                {customDurationMode && (
                  <div className="inline-flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={durationDays}
                      onChange={(e) => setDurationDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                      className="input-field w-20 py-1.5 text-center"
                    />
                    <span className="text-xs text-[#718096]">days</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 6: WHAT IS YOUR BUDGET? (OPTIONAL) */}
          <div className="space-y-4 pt-4 border-t border-[#142B3B]/8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs flex items-center justify-center font-extrabold">
                  5
                </span>
                What is your budget? <span className="text-[11px] font-normal normal-case text-[#718096]">(Optional)</span>
              </h3>

              <div className="inline-flex bg-[#F8F7F2] p-1 rounded-xl border border-[#142B3B]/8">
                {(
                  [
                    { id: "TOTAL", label: "Total for the group" },
                    { id: "PER_PERSON", label: "Per person" },
                  ] as const
                ).map((bt) => (
                  <button
                    type="button"
                    key={bt.id}
                    onClick={() => setBudgetType(bt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      budgetType === bt.id ? "bg-[#142B3B] text-white" : "text-[#718096]"
                    }`}
                  >
                    {bt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {BUDGET_TIERS.map((tier) => {
                const active = budgetTier === tier.id;
                return (
                  <button
                    type="button"
                    key={tier.id}
                    onClick={() => {
                      setBudgetTier(active ? null : tier.id);
                      if (!active && !budgetAmount) setBudgetAmount(String(tier.sampleAmount));
                    }}
                    className={`p-3 rounded-xl border text-xs font-semibold transition-all ${
                      active
                        ? "border-[#247BA0] bg-[#EDF6FA] text-[#142B3B]"
                        : "border-[#142B3B]/10 bg-[#F8F7F2]/60 text-[#172B3A] hover:bg-white"
                    }`}
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {BUDGET_PRESETS.map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => setBudgetAmount(String(amt))}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    budgetAmount === String(amt)
                      ? "bg-[#4C9A78] text-white"
                      : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EFF7F3]"
                  }`}
                >
                  ₹{amt.toLocaleString("en-IN")}
                </button>
              ))}
              <div className="relative">
                <Wallet className="w-3.5 h-3.5 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="Custom ₹ INR"
                  className="input-field pl-8 py-1.5 w-40"
                />
              </div>
              {budgetAmount && (
                <button
                  type="button"
                  onClick={() => {
                    setBudgetAmount("");
                    setBudgetTier(null);
                  }}
                  className="text-xs text-[#718096] hover:text-rose-600"
                >
                  Clear budget
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#718096]">
              Budget figures are planning estimates, not confirmed booking or ticket prices.
            </p>
          </div>

          {/* SECTION 7: WHAT DO YOU LIKE? */}
          <div className="space-y-3 pt-4 border-t border-[#142B3B]/8">
            <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs flex items-center justify-center font-extrabold">
                6
              </span>
              What do you like?
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {INTEREST_CARDS.map(({ label, Icon }) => {
                const selected = interests.includes(label);
                return (
                  <button
                    type="button"
                    key={label}
                    onClick={() => toggleInterest(label)}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-all ${
                      selected
                        ? "border-[#247BA0] bg-[#EDF6FA] text-[#142B3B] shadow-sm"
                        : "border-[#142B3B]/10 bg-[#F8F7F2]/60 text-[#172B3A] hover:bg-white"
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${selected ? "text-[#247BA0]" : "text-[#718096]"}`} />
                    <span className="line-clamp-1">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 8: TRAVEL PREFERENCES (OPTIONAL / SKIPPABLE) */}
          <div className="space-y-3 pt-4 border-t border-[#142B3B]/8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#142B3B] flex items-center gap-2">
                Travel Preferences <span className="text-[11px] font-normal normal-case text-[#718096]">(Optional)</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSkipPreferences((v) => !v);
                  if (!skipPreferences) setPreferences([]);
                }}
                className="text-xs font-semibold text-[#247BA0] hover:underline"
              >
                {skipPreferences ? "Include preferences" : "Skip this section"}
              </button>
            </div>

            {!skipPreferences && (
              <div className="flex flex-wrap gap-2">
                {PREFERENCE_OPTIONS.map((pref) => {
                  const selected = preferences.includes(pref);
                  return (
                    <button
                      type="button"
                      key={pref}
                      onClick={() => togglePreference(pref)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        selected
                          ? "bg-[#4C9A78] text-white"
                          : "bg-[#F8F7F2] text-[#172B3A] hover:bg-[#EFF7F3]"
                      }`}
                    >
                      {pref}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {validationError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-800">
              {validationError}
            </div>
          )}

          {/* SECTION 10: PLAN MY TRIP BUTTON */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#718096]">
              Your trip is generated only when you click <strong className="text-[#142B3B]">PLAN MY TRIP</strong> or ask in the chat below.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary py-3.5 px-8 text-sm font-bold tracking-wide shadow-elevated shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#8AD3B4]" />
              {submitting ? "PLANNING YOUR TRIP..." : "PLAN MY TRIP"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
