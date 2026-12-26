"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bot,
  BookmarkCheck,
  CheckCircle2,
  Eraser,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Route as RouteIcon,
  Search,
  Send,
  Sparkles,
  Square,
  Star,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, resolveMediaUrl } from "@/lib/api";
import { InteractiveTripMap } from "@/components/map/InteractiveTripMap";
import { ItineraryEditor } from "@/components/planner/ItineraryEditor";
import { BudgetCalculatorCard } from "@/components/planner/BudgetCalculatorCard";
import { TravelDetailsForm, type TravelFormSubmission } from "@/components/planner/TravelDetailsForm";
import type {
  AIChatResponse,
  AgentWorkflowStep,
  ConversationDetail,
  ConversationSummary,
  ItineraryItem,
  PlaceAutocompletePrediction,
  PlaceItem,
  TripPlan,
} from "@/types";

interface LocalChatMsg {
  role: "user" | "assistant";
  content: string;
}

const WELCOME_MESSAGE: LocalChatMsg = {
  role: "assistant",
  content: "Hi! I'm your AI Travel Assistant. Where would you like to explore today?",
};

const EXAMPLE_SUGGESTIONS = [
  {
    label: "Plan a road trip",
    prompt: "Plan a 3-day road trip from Bengaluru to Coorg for 2 people.",
  },
  {
    label: "Explore nearby destinations",
    prompt: "Find waterfalls near Bengaluru.",
  },
  {
    label: "Find tourist attractions",
    prompt: "Show me the best places to visit in Kerala.",
  },
  {
    label: "Calculate travel distances",
    prompt: "Calculate the driving distance from Bengaluru to Mysuru.",
  },
];

const QUICK_REFINEMENTS = [
  "Make the budget lower",
  "Add more waterfalls",
  "Remove expensive hotels",
  "Change the trip to 2 days",
  "Add restaurants",
  "Make the trip suitable for families",
];

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function PlannerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading: authLoading, notify, isDemoMode } = useAuth();

  const storageKey = `gmaps_ai_chat_state_${user ? `u_${user.id}` : "guest"}`;

  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<LocalChatMsg[]>([WELCOME_MESSAGE]);
  const [tripContext, setTripContext] = useState<Record<string, unknown>>({});
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);

  const [savingTrip, setSavingTrip] = useState(false);
  const [formCollapsed, setFormCollapsed] = useState(false);
  const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);
  const [discoveredPlaces, setDiscoveredPlaces] = useState<PlaceItem[]>([]);
  const [workflowSteps, setWorkflowSteps] = useState<AgentWorkflowStep[]>([]);
  const [disclaimer, setDisclaimer] = useState<string>("");
  const [aiStatusLabel, setAiStatusLabel] = useState<string>("");
  const [selectedMapItem, setSelectedMapItem] = useState<ItineraryItem | null>(null);
  const [activeTab, setActiveTab] = useState<"itinerary" | "map" | "budget">("itinerary");
  const [placeSearchText, setPlaceSearchText] = useState("");
  const [autocompletePreds, setAutocompletePreds] = useState<PlaceAutocompletePrediction[]>([]);
  const [placeSearchResults, setPlaceSearchResults] = useState<PlaceItem[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const sendingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const restoredKeyRef = useRef<string | null>(null);
  const promptAppliedRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, sending]);

  const loadConversations = useCallback(async () => {
    if (!user) {
      setConversations([]);
      return;
    }
    try {
      const list = await apiFetch<ConversationSummary[]>("/api/ai/conversations");
      setConversations(list);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      loadConversations();
    }
  }, [authLoading, loadConversations]);

  // Restore active conversation on refresh cleanly per user scope (never mixing users)
  useEffect(() => {
    if (authLoading || restoredKeyRef.current === storageKey) return;
    restoredKeyRef.current = storageKey;

    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(storageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as {
          sessionId?: string;
          activeConvId?: number | null;
          messages?: LocalChatMsg[];
          tripContext?: Record<string, unknown>;
          tripPlan?: TripPlan | null;
          discoveredPlaces?: PlaceItem[];
        };
        if (parsed.sessionId) setSessionId(parsed.sessionId);
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages);
        } else {
          setMessages([WELCOME_MESSAGE]);
        }
        if (parsed.tripContext) setTripContext(parsed.tripContext);
        if (parsed.tripPlan) {
          setTripPlan(parsed.tripPlan);
          setFormCollapsed(true);
        }
        if (Array.isArray(parsed.discoveredPlaces)) setDiscoveredPlaces(parsed.discoveredPlaces);

        if (user && parsed.activeConvId) {
          setActiveConvId(parsed.activeConvId);
          apiFetch<ConversationDetail>(`/api/ai/conversations/${parsed.activeConvId}`)
            .then((detail) => {
              if (detail.messages?.length) {
                setMessages(
                  detail.messages.map((m) => ({
                    role: m.role as "user" | "assistant",
                    content: m.content,
                  }))
                );
              }
              if (detail.trip_context) setTripContext(detail.trip_context);
              if (detail.latest_plan && "days" in detail.latest_plan) {
                setTripPlan(detail.latest_plan as TripPlan);
              }
            })
            .catch(() => {
              setActiveConvId(null);
            });
        }
      }
    } catch {
      // ignore corrupted local storage
    }
  }, [authLoading, storageKey, user]);

  // Persist current chat snapshot on state changes
  useEffect(() => {
    if (authLoading || restoredKeyRef.current !== storageKey) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          sessionId,
          activeConvId,
          messages,
          tripContext,
          tripPlan,
          discoveredPlaces,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [activeConvId, authLoading, discoveredPlaces, messages, sessionId, storageKey, tripContext, tripPlan]);

  // Prefill URL ?prompt=... ONLY into input box (never auto-submit!) so the user drives every request
  useEffect(() => {
    const p = searchParams.get("prompt");
    if (p && !promptAppliedRef.current) {
      promptAppliedRef.current = true;
      setInput(p);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [searchParams]);

  const sendMessage = useCallback(
    async (text: string, options?: { isRetry?: boolean }) => {
      const trimmed = text.trim();
      if (!trimmed || sendingRef.current) return;

      sendingRef.current = true;
      setChatError(null);
      setFailedPrompt(null);

      // Show user's message immediately, while keeping input controlled until request succeeds
      const historyPayload = messages
        .filter((m) => m.content !== WELCOME_MESSAGE.content)
        .slice(-16);

      if (!options?.isRetry) {
        setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
      }
      setSending(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await apiFetch<AIChatResponse>("/api/ai/chat", {
          method: "POST",
          signal: controller.signal,
          body: JSON.stringify({
            message: trimmed,
            conversation_id: activeConvId,
            session_id: sessionId,
            history: historyPayload,
            trip_context: tripContext,
            current_plan: tripPlan,
          }),
        });

        setInput("");
        setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
        if (res.conversation_id) setActiveConvId(res.conversation_id);
        if (res.session_id) setSessionId(res.session_id);
        if (res.extracted_request) setTripContext(res.extracted_request);
        if (res.trip_plan !== undefined) {
          setTripPlan(res.trip_plan || null);
        }
        if (Array.isArray(res.places)) {
          setDiscoveredPlaces(res.places);
        }
        if (res.workflow_steps?.length) {
          setWorkflowSteps(res.workflow_steps);
        } else if (!res.trip_plan) {
          setWorkflowSteps([]);
        }
        if (res.data_disclaimer) setDisclaimer(res.data_disclaimer);
        setAiStatusLabel(
          res.ai_provider?.startsWith("google_adk")
            ? `Live • ${res.ai_provider}`
            : res.maps_provider === "live_google_maps"
            ? "Smart Structured Assistant + Live Google Maps"
            : "Demo Mode • Structured Travel Assistant"
        );
        if (user) loadConversations();
      } catch (err) {
        const isAbort =
          err instanceof Error && (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
        if (isAbort) {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: "Generation stopped. Feel free to edit your message or ask something else." },
          ]);
        } else {
          const msg = err instanceof Error ? err.message : "Failed to reach AI assistant.";
          // Do not clear user's input if request failed; allow immediate retry
          setInput((prev) => (prev.trim() ? prev : trimmed));
          setChatError(msg);
          setFailedPrompt(trimmed);
          notify(msg, "error");
        }
      } finally {
        abortControllerRef.current = null;
        sendingRef.current = false;
        setSending(false);
      }
    },
    [activeConvId, loadConversations, messages, notify, sessionId, tripContext, tripPlan, user]
  );

  const handleFormPlanSubmit = async (formPayload: TravelFormSubmission) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setChatError(null);
    setFailedPrompt(null);

    const transportLabel =
      formPayload.transport_mode === "OTHER"
        ? formPayload.custom_transport || "Other"
        : formPayload.transport_mode.charAt(0) + formPayload.transport_mode.slice(1).toLowerCase();
    const userSummary = `Plan a ${formPayload.trip_duration}-day ${transportLabel} trip from ${formPayload.origin} to ${formPayload.destination}`;

    setMessages((prev) => [...prev, { role: "user", content: userSummary }]);

    try {
      const res = await apiFetch<AIChatResponse>("/api/ai/plan-from-form", {
        method: "POST",
        body: JSON.stringify({
          ...formPayload,
          conversation_id: activeConvId,
          session_id: sessionId,
        }),
      });

      setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
      if (res.conversation_id) setActiveConvId(res.conversation_id);
      if (res.session_id) setSessionId(res.session_id);
      if (res.extracted_request) setTripContext(res.extracted_request);
      if (res.trip_plan) {
        setTripPlan(res.trip_plan);
        setFormCollapsed(true);
      }
      if (res.workflow_steps?.length) setWorkflowSteps(res.workflow_steps);
      if (res.data_disclaimer) setDisclaimer(res.data_disclaimer);
      setAiStatusLabel(
        res.ai_provider?.startsWith("google_adk")
          ? `Live • ${res.ai_provider}`
          : res.maps_provider === "live_google_maps"
          ? "Smart Structured Assistant + Live Google Maps"
          : "Demo Mode • Structured Travel Assistant"
      );
      if (user) loadConversations();
      notify("Personalized travel plan generated!", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not generate trip from form.";
      setChatError(msg);
      notify(msg, "error");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleStopGeneration = () => {
    abortControllerRef.current?.abort();
  };

  const resetChatState = useCallback(
    async (keepSavedHistory = true) => {
      abortControllerRef.current?.abort();
      const oldSid = sessionId;
      const freshSid = createSessionId();
      setSessionId(freshSid);
      setActiveConvId(null);
      setTripContext({});
      setTripPlan(null);
      setDiscoveredPlaces([]);
      setWorkflowSteps([]);
      setSelectedMapItem(null);
      setChatError(null);
      setFailedPrompt(null);
      setMessages([WELCOME_MESSAGE]);

      try {
        await apiFetch(`/api/ai/sessions/${encodeURIComponent(oldSid)}/clear`, { method: "POST" });
      } catch {
        // ignore cleanup error
      }
      if (!keepSavedHistory) {
        setInput("");
      }
    },
    [sessionId]
  );

  const startNewTrip = () => {
    resetChatState(false);
  };

  const clearCurrentChat = () => {
    resetChatState(false);
    notify("Conversation cleared.", "info");
  };

  const openConversation = async (id: number) => {
    try {
      const detail = await apiFetch<ConversationDetail>(`/api/ai/conversations/${id}`);
      setActiveConvId(detail.id);
      setSessionId(`conv_${detail.id}`);
      setTripContext(detail.trip_context || {});
      setChatError(null);
      setFailedPrompt(null);
      setDiscoveredPlaces([]);
      setMessages(
        detail.messages.length
          ? detail.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))
          : [WELCOME_MESSAGE]
      );
      if (detail.latest_plan && "days" in detail.latest_plan) {
        setTripPlan(detail.latest_plan as TripPlan);
      } else {
        setTripPlan(null);
      }
    } catch {
      notify("Could not load conversation.", "error");
    }
  };

  const deleteConversation = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/ai/conversations/${id}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) startNewTrip();
      notify("Conversation deleted.", "info");
    } catch {
      notify("Failed to delete conversation.", "error");
    }
  };

  const handleRefine = async (
    instruction: string,
    dayNumber?: number,
    assumptions?: {
      vehicle_mileage_km_per_l: number;
      fuel_price_per_l: number;
      accommodation_tier: "budget" | "mid" | "luxury";
      food_tier: "budget" | "mid" | "luxury";
    }
  ) => {
    if (!tripPlan || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setChatError(null);
    try {
      const res = await apiFetch<AIChatResponse>("/api/ai/refine-itinerary", {
        method: "POST",
        body: JSON.stringify({
          instruction,
          current_plan: tripPlan,
          conversation_id: activeConvId,
          day_number: dayNumber,
          assumptions,
        }),
      });
      if (res.trip_plan) setTripPlan(res.trip_plan);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: instruction },
        { role: "assistant", content: res.reply },
      ]);
      notify("Itinerary and budget updated.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not refine itinerary.";
      setChatError(msg);
      notify(msg, "error");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleSaveTrip = async () => {
    if (!tripPlan) return;
    if (!user) {
      notify("Please sign in to save trips to your account.", "info");
      router.push("/login");
      return;
    }
    setSavingTrip(true);
    try {
      const saved = await apiFetch<{ id: number }>("/api/trips", {
        method: "POST",
        body: JSON.stringify(tripPlan),
      });
      notify("Trip saved to My Trips!", "success");
      router.push(`/trips/${saved.id}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save trip.", "error");
    } finally {
      setSavingTrip(false);
    }
  };

  const handleAddFromMap = (item: ItineraryItem) => {
    if (!tripPlan || !tripPlan.days.length) return;
    const targetDay = tripPlan.days[0];
    const nextDays = tripPlan.days.map((d) =>
      d.day_number === targetDay.day_number
        ? { ...d, items: [...d.items, { ...item, order_index: d.items.length }] }
        : d
    );
    setTripPlan({ ...tripPlan, days: nextDays });
    notify(`Added ${item.place_name} to Day ${targetDay.day_number}.`, "success");
  };

  const handleSavePlace = async (item: ItineraryItem) => {
    if (!user) {
      notify("Sign in to save favorite places.", "info");
      return;
    }
    try {
      await apiFetch("/api/places/favorites", {
        method: "POST",
        body: JSON.stringify({
          external_place_id: item.place_id,
          name: item.place_name,
          category: item.category,
          address: item.location_address,
          city: tripPlan?.destination,
          description: item.description,
          latitude: item.latitude,
          longitude: item.longitude,
          rating: item.rating,
          image_url: item.image_url,
          data_source: item.data_source || "demo",
        }),
      });
      notify(`Saved ${item.place_name} to Saved Places!`, "success");
    } catch {
      notify("Could not save place.", "error");
    }
  };

  const handlePlaceSearchInput = async (val: string) => {
    setPlaceSearchText(val);
    if (val.trim().length < 2) {
      setAutocompletePreds([]);
      return;
    }
    try {
      const res = await apiFetch<{ predictions: PlaceAutocompletePrediction[] }>(
        `/api/places/autocomplete?input=${encodeURIComponent(val.trim())}`
      );
      setAutocompletePreds(res.predictions || []);
    } catch {
      setAutocompletePreds([]);
    }
  };

  const runLivePlaceSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? placeSearchText).trim();
    if (!q) return;
    setAutocompletePreds([]);
    setSearchingPlaces(true);
    try {
      const res = await apiFetch<{ results: PlaceItem[]; warning?: string | null }>(
        `/api/places/search?query=${encodeURIComponent(q)}&limit=6`
      );
      setPlaceSearchResults(res.results || []);
      if (res.results?.[0]) {
        const first = res.results[0];
        setSelectedMapItem({
          order_index: 0,
          place_id: first.place_id,
          place_name: first.name,
          category: first.category,
          description: first.description,
          location_address: first.address,
          latitude: first.latitude,
          longitude: first.longitude,
          duration_minutes: first.estimated_visit_minutes,
          rating: first.rating,
          opening_hours: first.opening_hours,
          image_url: first.image_url,
          google_maps_uri: first.google_maps_uri,
          is_verified: first.is_verified,
          data_source: first.data_source,
        });
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Place search failed.", "error");
    } finally {
      setSearchingPlaces(false);
    }
  };

  const handleRouteRecalculate = async (updatedPlan: TripPlan) => {
    try {
      const stopNames = (updatedPlan.days || [])
        .flatMap((d) => d.items || [])
        .filter((it) => !["departure", "return"].includes((it.category || "").toLowerCase()))
        .map((it) => it.place_name)
        .slice(0, 6);

      const tmLower = (updatedPlan.travel_mode || "Car").toLowerCase();
      const routeMode = tmLower.includes("train") || tmLower.includes("bus")
        ? "TRANSIT"
        : tmLower.includes("flight")
        ? "FLIGHT"
        : tmLower.includes("bicycle")
        ? "BICYCLE"
        : tmLower.includes("walk")
        ? "WALK"
        : tmLower.includes("bike") || tmLower.includes("motor")
        ? "TWO_WHEELER"
        : "DRIVE";
      const transitPref = tmLower.includes("train") ? "TRAIN" : tmLower.includes("bus") ? "BUS" : null;

      const routeRes = await apiFetch<{
        distance_km: number;
        duration_minutes: number;
        duration_text: string;
        polyline_points: { lat: number; lng: number }[];
        encoded_polyline?: string | null;
        legs: { start_address: string; end_address: string; distance_km: number; duration_minutes: number }[];
        alternative_routes: TripPlan["route_summary"]["alternative_routes"];
        warnings: string[];
      }>("/api/maps/routes", {
        method: "POST",
        body: JSON.stringify({
          origin: updatedPlan.origin,
          destination: updatedPlan.destination,
          waypoints: stopNames,
          travel_mode: routeMode,
          transit_preference: transitPref,
          compute_alternatives: stopNames.length === 0,
        }),
      });

      setTripPlan({
        ...updatedPlan,
        route_summary: {
          ...updatedPlan.route_summary,
          one_way_distance_km: routeRes.distance_km,
          round_trip_distance_km: Math.round(routeRes.distance_km * 1.4),
          one_way_duration_minutes: routeRes.duration_minutes,
          one_way_duration_text: routeRes.duration_text,
          polyline_points: routeRes.polyline_points,
          encoded_polyline: routeRes.encoded_polyline,
          legs: routeRes.legs,
          alternative_routes: routeRes.alternative_routes,
          warnings: routeRes.warnings,
        },
      });
      notify("Route recalculated for updated itinerary order.", "info");
    } catch {
      // Keep local itinerary edits even if route recalculation fails
    }
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sending && input.trim()) {
        sendMessage(input);
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT SIDEBAR: History & Optional Suggestions */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="glass-card p-4 space-y-3">
            <button onClick={startNewTrip} className="btn-primary w-full">
              <MessageSquarePlus className="w-4 h-4 text-[#4C9A78]" />
              New Chat
            </button>

            <div className="pt-2 border-t border-[#142B3B]/8">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#718096] mb-2">
                Conversation History
              </p>
              {!user ? (
                <p className="text-xs text-[#718096]">
                  Sign in to persist and revisit your saved conversations across devices.
                </p>
              ) : conversations.length === 0 ? (
                <p className="text-xs text-[#718096]">No saved chats yet. Start typing below!</p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {conversations.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => openConversation(c.id)}
                      className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                        activeConvId === c.id
                          ? "bg-[#EDF6FA] text-[#142B3B] font-semibold"
                          : "text-[#172B3A] hover:bg-[#F8F7F2]"
                      }`}
                    >
                      <span className="truncate">{c.title}</span>
                      <button
                        onClick={(e) => deleteConversation(c.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-[#718096] hover:text-rose-600"
                        title="Delete conversation"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="glass-card p-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#718096]">
              Optional Examples
            </p>
            <p className="text-[11px] text-[#718096]">
              Click any topic to fill the message box — edit and press Enter when ready.
            </p>
            <div className="space-y-2">
              {EXAMPLE_SUGGESTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setInput(item.prompt);
                    textareaRef.current?.focus();
                  }}
                  className="w-full text-left p-2.5 rounded-xl border border-[#142B3B]/8 bg-[#F8F7F2] hover:bg-[#EDF6FA] hover:border-[#247BA0]/30 text-xs transition-colors"
                >
                  <p className="font-semibold text-[#142B3B]">{item.label}</p>
                  <p className="text-[11px] text-[#718096] mt-0.5">{item.prompt}</p>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* MAIN AREA: Interactive Form + Chat + Discovered Places + Itinerary + Map + Budget */}
        <section className="lg:col-span-9 space-y-6">
          <TravelDetailsForm
            onSubmit={handleFormPlanSubmit}
            submitting={sending}
            defaultOrigin={user?.profile?.home_city || ""}
            collapsed={formCollapsed}
            onToggleCollapse={() => setFormCollapsed((v) => !v)}
          />

          {/* Quick Place Search & Autocomplete Bar */}
          <div className="glass-card p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runLivePlaceSearch();
              }}
              className="relative flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={placeSearchText}
                  onChange={(e) => handlePlaceSearchInput(e.target.value)}
                  placeholder="Search real places, waterfalls, restaurants, or hotels to inspect on map..."
                  className="input-field pl-10 py-2"
                />
                {autocompletePreds.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#142B3B]/10 rounded-xl shadow-elevated z-30 overflow-hidden">
                    {autocompletePreds.map((pred) => (
                      <button
                        type="button"
                        key={pred.place_id}
                        onClick={() => {
                          setPlaceSearchText(pred.text);
                          runLivePlaceSearch(pred.text);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[#F8F7F2] text-xs flex items-center gap-2 border-b border-[#142B3B]/6 last:border-0"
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
              <button
                type="submit"
                disabled={searchingPlaces}
                className="btn-primary py-2 px-4 text-xs shrink-0"
              >
                {searchingPlaces ? "Searching..." : "Search Places"}
              </button>
            </form>

            {placeSearchResults.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {placeSearchResults.map((p) => (
                  <button
                    key={p.place_id}
                    type="button"
                    onClick={() => {
                      setSelectedMapItem({
                        order_index: 0,
                        place_id: p.place_id,
                        place_name: p.name,
                        category: p.category,
                        description: p.description,
                        location_address: p.address,
                        latitude: p.latitude,
                        longitude: p.longitude,
                        duration_minutes: p.estimated_visit_minutes,
                        rating: p.rating,
                        opening_hours: p.opening_hours,
                        image_url: p.image_url,
                        google_maps_uri: p.google_maps_uri,
                        is_verified: p.is_verified,
                        data_source: p.data_source,
                      });
                    }}
                    className="shrink-0 text-left px-3 py-2 rounded-xl border border-[#142B3B]/10 bg-[#F8F7F2] hover:border-[#247BA0] hover:bg-[#EDF6FA] transition-colors max-w-[220px]"
                  >
                    <p className="font-semibold text-xs text-[#172B3A] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#718096] truncate">
                      {p.category} {p.rating ? `• ★ ${p.rating}` : ""}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* User-Driven Conversational AI Chat Panel */}
          <div className="glass-card overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-[#142B3B]/8 bg-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#142B3B] text-white flex items-center justify-center">
                  <Bot className="w-4 h-4 text-[#4C9A78]" />
                </div>
                <div>
                  <h1 className="font-bold text-[#142B3B] text-sm sm:text-base">
                    AI Travel Assistant
                  </h1>
                  <p className="text-[11px] text-[#718096]">
                    {aiStatusLabel ||
                      (isDemoMode
                        ? "Demo Mode • User-Driven Assistant"
                        : "User-Driven Assistant • Ask anything or plan a trip")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearCurrentChat}
                  disabled={sending}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#142B3B]/12 bg-white hover:bg-[#F8F7F2] text-xs font-semibold text-[#172B3A] disabled:opacity-50"
                  title="Clear current conversation"
                >
                  <Eraser className="w-3.5 h-3.5 text-[#718096]" />
                  Clear
                </button>
                {tripPlan && (
                  <button
                    onClick={handleSaveTrip}
                    disabled={savingTrip}
                    className="btn-accent py-1.5 px-3.5 text-xs"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    {savingTrip ? "Saving..." : "Save to My Trips"}
                  </button>
                )}
              </div>
            </div>

            {/* Messages Area */}
            <div className="p-5 space-y-4 max-h-96 overflow-y-auto bg-[#F8F7F2]/60">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      m.role === "user"
                        ? "bg-[#142B3B] text-white"
                        : "bg-[#EDF6FA] text-[#247BA0]"
                    }`}
                  >
                    {m.role === "user" ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-[#142B3B] text-white rounded-tr-sm"
                        : "bg-white border border-[#142B3B]/8 text-[#172B3A] rounded-tl-sm shadow-card"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}

              {/* Initial inline clickable example chips when starting fresh */}
              {messages.length === 1 && !sending && (
                <div className="pl-10 flex flex-wrap gap-2">
                  {EXAMPLE_SUGGESTIONS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setInput(item.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="px-3 py-1.5 rounded-full bg-white border border-[#142B3B]/10 text-xs font-medium text-[#247BA0] hover:border-[#247BA0] hover:bg-[#EDF6FA] transition-colors shadow-sm"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              {sending && (
                <div className="flex items-center justify-between gap-3 pl-10">
                  <div className="flex items-center gap-2 text-xs text-[#247BA0] font-medium">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Thinking and checking Google Maps data...
                  </div>
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100"
                  >
                    <Square className="w-3 h-3 fill-rose-600" /> Stop
                  </button>
                </div>
              )}

              {chatError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{chatError}</span>
                  </div>
                  {failedPrompt && (
                    <button
                      type="button"
                      onClick={() => sendMessage(failedPrompt, { isRetry: true })}
                      disabled={sending}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" /> Retry
                    </button>
                  )}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick follow-up modification chips (shown only when an itinerary exists) */}
            {tripPlan && (
              <div className="px-5 py-2.5 bg-[#F8F7F2] border-t border-[#142B3B]/8 flex items-center gap-2 overflow-x-auto">
                <span className="text-[11px] font-semibold text-[#718096] shrink-0">Modify plan:</span>
                {QUICK_REFINEMENTS.map((cmd) => (
                  <button
                    key={cmd}
                    onClick={() => handleRefine(cmd)}
                    disabled={sending}
                    className="px-3 py-1 rounded-full bg-white border border-[#142B3B]/10 text-[11px] font-medium text-[#172B3A] hover:border-[#247BA0] hover:text-[#247BA0] shrink-0 transition-colors"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            )}

            {/* Chat Input Form (Enter to Send, Shift+Enter for new line) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="p-3.5 bg-white border-t border-[#142B3B]/8 flex items-end gap-2"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Ask any travel question, check distances, or ask to plan a trip (Enter to send, Shift+Enter for new line)..."
                className="input-field flex-1 resize-none min-h-[44px] max-h-32 py-2.5"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={handleStopGeneration}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="btn-secondary shrink-0 py-2.5"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              )}
            </form>
          </div>

          {/* Informational / Discovery Place Cards (shown cleanly without forcing an itinerary) */}
          {discoveredPlaces.length > 0 && !tripPlan && (
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-[#142B3B] text-sm flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#247BA0]" />
                  Discovered Places ({discoveredPlaces.length})
                </h2>
                {disclaimer && <span className="text-[11px] text-[#718096]">{disclaimer}</span>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {discoveredPlaces.map((p, idx) => (
                  <div
                    key={p.place_id || idx}
                    className="rounded-xl border border-[#142B3B]/8 bg-[#F8F7F2] p-3.5 flex flex-col justify-between space-y-2.5"
                  >
                    <div>
                      {p.image_url && (
                        <img
                          src={resolveMediaUrl(p.image_url)}
                          alt={p.name}
                          className="w-full h-28 object-cover rounded-lg mb-2"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EDF6FA] text-[#247BA0]">
                          {p.is_verified ? "Verified Google Place" : p.category}
                        </span>
                        {p.rating && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {p.rating}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm text-[#142B3B] mt-1.5">{p.name}</h3>
                      {p.address && <p className="text-xs text-[#718096] line-clamp-2 mt-0.5">{p.address}</p>}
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
                        type="button"
                        onClick={() => {
                          setInput(`Plan a 3-day road trip to ${p.name}`);
                          textareaRef.current?.focus();
                        }}
                        className="text-xs font-semibold text-[#4C9A78] hover:text-[#142B3B]"
                      >
                        Draft trip prompt →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Agent Workflow Steps Progress */}
          {workflowSteps.length > 0 && (
            <div className="glass-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#718096] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#247BA0]" />
                  Multi-Agent Workflow Pipeline
                </span>
                {disclaimer && <span className="text-[11px] text-[#718096]">{disclaimer}</span>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {workflowSteps.slice(0, 4).map((st) => (
                  <div
                    key={st.step}
                    className="rounded-xl bg-[#F8F7F2] border border-[#142B3B]/6 p-2.5 text-xs flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#4C9A78] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#172B3A]">{st.agent}</p>
                      <p className="text-[11px] text-[#718096] line-clamp-2">{st.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Generated Trip Workspace */}
          {!tripPlan && selectedMapItem && (
            <InteractiveTripMap
              plan={null}
              selectedItem={selectedMapItem}
              onSelectItem={setSelectedMapItem}
              onSavePlace={handleSavePlace}
            />
          )}

          {tripPlan && (
            <div className="space-y-5">
              {/* Summary Strip + View Tabs */}
              <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-[#142B3B]">{tripPlan.title}</h2>
                  <p className="text-xs text-[#718096] mt-1">
                    {tripPlan.duration_days} Days • {tripPlan.travelers} Travelers •{" "}
                    {tripPlan.travel_mode} • Target Budget ₹
                    {tripPlan.total_budget.toLocaleString("en-IN")} • Est. ₹
                    {tripPlan.estimated_cost.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-[#F8F7F2] p-1 rounded-xl border border-[#142B3B]/8">
                  {(
                    [
                      { id: "itinerary", label: "Itinerary" },
                      { id: "map", label: "Interactive Map" },
                      { id: "budget", label: "Budget" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        activeTab === t.id
                          ? "bg-[#142B3B] text-white shadow-sm"
                          : "text-[#718096] hover:text-[#172B3A]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {activeTab === "itinerary" && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-7">
                    <ItineraryEditor
                      plan={tripPlan}
                      onChange={setTripPlan}
                      onRouteRecalculate={handleRouteRecalculate}
                      onSelectMapItem={(item) => setSelectedMapItem(item)}
                      onRegenerateDay={(dayNum) =>
                        handleRefine(`Add nearby attractions for Day ${dayNum}`, dayNum)
                      }
                      onRegenerateTrip={() =>
                        handleRefine(
                          `Plan a ${tripPlan.duration_days}-day road trip from ${tripPlan.origin} to ${tripPlan.destination} for ${tripPlan.travelers} people with budget ₹${tripPlan.total_budget}.`
                        )
                      }
                      busy={sending}
                    />
                  </div>
                  <div className="xl:col-span-5 space-y-6 sticky top-20">
                    <InteractiveTripMap
                      plan={tripPlan}
                      selectedItem={selectedMapItem}
                      onSelectItem={setSelectedMapItem}
                      onAddPlaceToItinerary={handleAddFromMap}
                      onSavePlace={handleSavePlace}
                    />
                    {tripPlan.route_summary?.legs && tripPlan.route_summary.legs.length > 0 && (
                      <div className="glass-card p-4 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#718096] flex items-center gap-1.5">
                          <RouteIcon className="w-3.5 h-3.5 text-[#247BA0]" />
                          Route Legs Breakdown
                        </h4>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto">
                          {tripPlan.route_summary.legs.map((leg, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#F8F7F2]"
                            >
                              <span className="truncate max-w-[200px] text-[#172B3A]">
                                {leg.start_address} → {leg.end_address}
                              </span>
                              <span className="font-semibold text-[#142B3B] shrink-0 ml-2">
                                {leg.distance_km} km • {leg.duration_minutes} min
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {tripPlan.budget_breakdown && (
                      <BudgetCalculatorCard
                        budget={tripPlan.budget_breakdown}
                        recalculating={sending}
                        onRecalculate={(assumptions) =>
                          handleRefine("Recalculate budget with updated fuel and tier assumptions", undefined, assumptions)
                        }
                      />
                    )}
                  </div>
                </div>
              )}

              {activeTab === "map" && (
                <InteractiveTripMap
                  plan={tripPlan}
                  selectedItem={selectedMapItem}
                  onSelectItem={setSelectedMapItem}
                  onAddPlaceToItinerary={handleAddFromMap}
                  onSavePlace={handleSavePlace}
                />
              )}

              {activeTab === "budget" && tripPlan.budget_breakdown && (
                <BudgetCalculatorCard
                  budget={tripPlan.budget_breakdown}
                  recalculating={sending}
                  onRecalculate={(assumptions) =>
                    handleRefine("Recalculate budget with updated fuel and tier assumptions", undefined, assumptions)
                  }
                />
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function PlannerPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-center text-sm text-[#718096]">
          Loading AI Travel Assistant...
        </div>
      }
    >
      <PlannerContent />
    </Suspense>
  );
}
