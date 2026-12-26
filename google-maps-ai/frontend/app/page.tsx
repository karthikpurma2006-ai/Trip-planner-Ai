"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Calculator,
  Compass,
  MapPin,
  Navigation,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { ExploreDestination, PlaceAutocompletePrediction } from "@/types";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Describe Your Ideal Road Trip",
    description:
      "Type naturally — origin, destination, budget, travelers, and interests like waterfalls, heritage, or local cuisine.",
    icon: Bot,
  },
  {
    step: "02",
    title: "Multi-Agent ADK Research",
    description:
      "Specialized AI agents discover attractions, calculate real driving distances, match stays, and build a balanced daily pace.",
    icon: Route,
  },
  {
    step: "03",
    title: "Customize Map, Budget & Save",
    description:
      "Refine via chat, reorder stops day-by-day, inspect interactive map routes, adjust fuel assumptions, and save to your account.",
    icon: Navigation,
  },
];

const FEATURES = [
  {
    title: "Google ADK Multi-Agent Core",
    description:
      "Modular Destination, Route, Accommodation, Restaurant, Budget, and Itinerary agents coordinated seamlessly.",
    icon: Sparkles,
    tint: "bg-[#EDF6FA] text-[#247BA0]",
  },
  {
    title: "Interactive Route & Place Maps",
    description:
      "Inspect origin, stops, dining, and hotels via Google Maps JS API with transparent Demo Map fallback.",
    icon: MapPin,
    tint: "bg-[#EFF7F3] text-[#4C9A78]",
  },
  {
    title: "Transparent 7-Category Budget",
    description:
      "Itemized fuel, stay, food, activities, parking, tolls, and misc estimates with editable mileage inputs.",
    icon: Calculator,
    tint: "bg-[#EEF2F5] text-[#142B3B]",
  },
  {
    title: "Private Trips & Saved Places",
    description:
      "JWT-authenticated database workspace with ownership checks, chat history, and saved travel preferences.",
    icon: ShieldCheck,
    tint: "bg-[#EDF6FA] text-[#247BA0]",
  },
];

const SAMPLE_TESTIMONIALS = [
  {
    name: "Aarav Menon",
    route: "Bengaluru → Coorg (3 Days)",
    quote:
      "Typed one sentence about waterfalls and a ₹10,000 budget, and received a practical 3-day drive itinerary covering Abbey Falls and Mandalpatti.",
    tag: "Sample Demo Review",
  },
  {
    name: "Sneha Kulkarni",
    route: "Bengaluru → Ooty (4 Days)",
    quote:
      "Saying 'remove expensive stays and add family stops' updated both the itinerary cards and route markers without starting over.",
    tag: "Sample Demo Review",
  },
  {
    name: "Rohan Verma",
    route: "Bengaluru → Hampi (3 Days)",
    quote:
      "Having fuel mileage, tolls, and per-person breakdowns right beside the map made splitting road-trip costs effortless.",
    tag: "Sample Demo Review",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [searchText, setSearchText] = useState("");
  const [predictions, setPredictions] = useState<PlaceAutocompletePrediction[]>([]);
  const [destinations, setDestinations] = useState<ExploreDestination[]>([]);

  useEffect(() => {
    apiFetch<ExploreDestination[]>("/api/places/explore")
      .then((list) => setDestinations(list.slice(0, 6)))
      .catch(() => setDestinations([]));
  }, []);

  const handleSearchChange = async (val: string) => {
    setSearchText(val);
    if (val.trim().length < 2) {
      setPredictions([]);
      return;
    }
    try {
      const res = await apiFetch<{ predictions: PlaceAutocompletePrediction[] }>(
        `/api/places/autocomplete?input=${encodeURIComponent(val.trim())}`
      );
      setPredictions(res.predictions || []);
    } catch {
      setPredictions([]);
    }
  };

  const handleStartPlanning = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = searchText.trim()
      ? searchText.trim()
      : "Plan a 3-day road trip from Bengaluru to Coorg for 2 people. My total budget is ₹10,000. I enjoy waterfalls, mountains, nature, adventure, and local food.";
    router.push(`/planner?prompt=${encodeURIComponent(prompt)}`);
  };

  return (
    <div className="flex flex-col bg-[#F8F7F2]">
      {/* Editorial Hero Section */}
      <section className="gradient-hero border-b border-[#142B3B]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Editorial Copy & Planner Prompt Bar */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white shadow-card border border-[#142B3B]/8 text-[#142B3B] text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#4C9A78]" />
                Google ADK • Gemini • Google Maps Platform
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-[#142B3B] leading-[1.1]">
                Your Journey,{" "}
                <span className="text-[#247BA0]">Planned by AI.</span>
              </h1>

              <p className="text-base sm:text-[17px] text-[#718096] leading-relaxed max-w-xl">
                Plan personalized road trips across India through natural conversation. Get real routes, curated destinations across all 36 States &amp; UTs, dining stops, and transparent budget estimates.
              </p>

              {/* Search / Prompt Bar */}
              <form
                onSubmit={handleStartPlanning}
                className="bg-white p-2 rounded-2xl shadow-elevated border border-[#142B3B]/10 flex flex-col sm:flex-row gap-2 relative"
              >
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-[#718096] absolute left-4 shrink-0" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Try: 3-day Bengaluru to Coorg for 2 people, ₹10,000 budget..."
                    className="w-full pl-11 pr-4 py-3 text-sm text-[#172B3A] placeholder:text-[#718096]/75 bg-transparent focus:outline-none"
                  />
                  {predictions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#142B3B]/10 rounded-2xl shadow-elevated z-30 text-left overflow-hidden">
                      {predictions.map((pred) => (
                        <button
                          type="button"
                          key={pred.place_id}
                          onClick={() => {
                            setPredictions([]);
                            router.push(
                              `/planner?prompt=${encodeURIComponent(
                                `Plan a 3-day road trip from Bengaluru to ${pred.main_text} for 2 people.`
                              )}`
                            );
                          }}
                          className="w-full px-4 py-3 hover:bg-[#F8F7F2] text-xs flex items-center gap-2.5 border-b border-[#142B3B]/6 last:border-0 transition-colors"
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
                <button type="submit" className="btn-primary py-3 px-6 shrink-0">
                  Start Planning
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Quick Prompt Chips */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium text-[#718096] mr-1">Popular routes:</span>
                {[
                  "3-day Bengaluru to Coorg ₹10,000",
                  "4-day Bengaluru to Ooty for 3 people",
                  "Weekend trip to Mysuru heritage & food",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => router.push(`/planner?prompt=${encodeURIComponent(sample)}`)}
                    className="text-xs px-3 py-1.5 rounded-full bg-white border border-[#142B3B]/10 text-[#172B3A] hover:border-[#247BA0] hover:text-[#247BA0] transition-colors shadow-sm"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Editorial Visual Collage */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
              <Link
                href="/explore/karnataka"
                className="col-span-2 relative h-52 rounded-2xl overflow-hidden shadow-elevated group"
              >
                <img
                  src="https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1200&q=80"
                  alt="Southern India road trip terrain"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#142B3B]/85 via-[#142B3B]/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#4C9A78] bg-white/95 px-2.5 py-0.5 rounded-full">
                      Explore India
                    </span>
                    <p className="font-bold text-lg mt-1.5 leading-tight">
                      28 States &amp; 8 Union Territories
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>

              <Link
                href="/explore/himachal-pradesh"
                className="relative h-40 rounded-2xl overflow-hidden shadow-card group"
              >
                <img
                  src="https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=900&q=80"
                  alt="Himalayan mountain pass"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#142B3B]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 text-white">
                  <p className="text-xs font-bold">Himalayan Passes</p>
                  <p className="text-[11px] text-white/80">Himachal &amp; Ladakh</p>
                </div>
              </Link>

              <Link
                href="/explore/kerala"
                className="relative h-40 rounded-2xl overflow-hidden shadow-card group"
              >
                <img
                  src="https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=900&q=80"
                  alt="Kerala misty hills and backwaters"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#142B3B]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 text-white">
                  <p className="text-xs font-bold">Misty Ghats &amp; Coast</p>
                  <p className="text-[11px] text-white/80">Coorg &amp; Kerala</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Indian Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-9">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
              Editorial Sample Catalog
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#142B3B] mt-1 tracking-tight">
              Popular Indian Road Trip Destinations
            </h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#247BA0] hover:text-[#142B3B] transition-colors"
          >
            Explore all 36 States &amp; UTs <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {destinations.map((dest) => (
            <div
              key={dest.slug}
              className="surface-card surface-card-hover overflow-hidden group flex flex-col"
            >
              <div className="relative h-52 overflow-hidden bg-[#142B3B]/10">
                <img
                  src={dest.image_url}
                  alt={dest.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#142B3B]/60 via-transparent to-transparent" />
                <span className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-white/95 text-[11px] font-semibold text-[#142B3B] shadow-sm">
                  {dest.state}
                </span>
                <span className="absolute top-3.5 right-3.5 px-2.5 py-0.5 rounded-full bg-[#142B3B]/80 backdrop-blur-sm text-[10px] font-medium text-white">
                  Editorial Sample
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="font-bold text-lg text-[#172B3A] tracking-tight">{dest.name}</h3>
                <p className="text-sm text-[#718096] mt-1.5 line-clamp-2 flex-1 leading-relaxed">
                  {dest.short_description}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3.5">
                  {dest.suitable_interests.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EDF6FA] text-[#247BA0] font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-4 pt-3.5 border-t border-[#142B3B]/8 flex items-center justify-between">
                  <span className="text-xs text-[#718096]">
                    Ideal: <strong className="text-[#172B3A]">{dest.ideal_days} days</strong> • ~₹
                    {dest.estimated_budget_from_bengaluru.toLocaleString("en-IN")}
                  </span>
                  <Link
                    href={`/planner?prompt=${encodeURIComponent(
                      `Plan a ${dest.ideal_days}-day road trip from Bengaluru to ${dest.name} for 2 people. My budget is ₹${dest.estimated_budget_from_bengaluru}. I enjoy ${dest.suitable_interests.slice(0, 3).join(", ")}.`
                    )}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#247BA0] hover:text-[#142B3B] transition-colors"
                  >
                    Plan with AI <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-[#142B3B]/8 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-11">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
                How It Works
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#142B3B] mt-1 tracking-tight">
                From Natural Language to Drive-Ready Itinerary
              </h2>
            </div>
            <p className="text-sm text-[#718096] max-w-md">
              Built on specialized planning modules so stops, routes, dining, and costs stay synchronized.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl bg-[#F8F7F2] p-6 space-y-4 border border-[#142B3B]/6"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-[#142B3B] text-white flex items-center justify-center shadow-card">
                      <Icon className="w-5 h-5 text-[#4C9A78]" />
                    </div>
                    <span className="text-xl font-bold text-[#142B3B]/20">{item.step}</span>
                  </div>
                  <h3 className="font-bold text-[#172B3A] text-lg tracking-tight">{item.title}</h3>
                  <p className="text-sm text-[#718096] leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="text-center max-w-2xl mx-auto mb-11">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#247BA0]">
            Platform Architecture
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#142B3B] mt-1 tracking-tight">
            Designed for Real Routes &amp; Honest Estimates
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="surface-card p-6 space-y-3">
                <div className={`w-10 h-10 rounded-xl ${f.tint} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-[#172B3A] text-[15px]">{f.title}</h3>
                <p className="text-xs sm:text-[13px] text-[#718096] leading-relaxed">
                  {f.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sample Testimonials & CTA */}
      <section className="bg-white border-t border-[#142B3B]/8 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#718096]">
                Sample / Demo User Scenarios
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#142B3B] mt-1 tracking-tight">
                What Travelers Experience in Demo Workflows
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {SAMPLE_TESTIMONIALS.map((t) => (
                <div
                  key={t.name}
                  className="rounded-2xl bg-[#F8F7F2] border border-[#142B3B]/8 p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-0.5 text-amber-400">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className="w-4 h-4 fill-amber-400" />
                        ))}
                      </div>
                      <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#718096] border border-[#142B3B]/8">
                        {t.tag}
                      </span>
                    </div>
                    <p className="text-sm text-[#172B3A] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                  <div className="pt-3 border-t border-[#142B3B]/8">
                    <p className="font-bold text-sm text-[#142B3B]">{t.name}</p>
                    <p className="text-xs font-medium text-[#247BA0]">{t.route}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Grounded Call to Action Card */}
          <div className="rounded-3xl bg-[#142B3B] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-elevated">
            <div className="space-y-2 max-w-xl">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
                Ready for the Highway
              </span>
              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Start crafting your next Indian road trip.
              </h3>
              <p className="text-sm text-white/75">
                Pick a state from our 36-division catalog or describe your dream drive straight to the AI Planner.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/explore" className="btn-ghost bg-white/10 text-white border-white/20 hover:bg-white/20">
                Explore India
              </Link>
              <Link href="/planner" className="btn-accent py-3 px-6">
                <Compass className="w-4 h-4" />
                Launch AI Planner
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
