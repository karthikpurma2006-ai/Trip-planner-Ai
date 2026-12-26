"use client";

import React from "react";
import Link from "next/link";
import { Bot, Database, Layers, Map, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function AboutPage() {
  const { health } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF6FA] text-[#247BA0] text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" /> System Architecture &amp; Transparency
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#142B3B] tracking-tight">
          About Google Maps AI
        </h1>
        <p className="text-base text-[#718096] leading-relaxed max-w-3xl">
          Google Maps AI is a full-stack intelligent road trip planning platform built with Next.js, FastAPI, PostgreSQL, Google Agent Development Kit (ADK), Gemini, and Google Maps Platform APIs. It is an independent academic/developer project and is not an official Google product.
        </p>
      </div>

      {/* Live System Status */}
      <div className="surface-card p-6 space-y-4">
        <h2 className="font-bold text-[#142B3B] text-base">Current Runtime Configuration</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#142B3B]/8">
            <span className="text-[#718096]">Active Mode</span>
            <p className="font-bold text-[#142B3B] uppercase mt-1">{health?.mode ?? "demo"}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#142B3B]/8">
            <span className="text-[#718096]">AI Engine</span>
            <p className="font-bold text-[#142B3B] mt-1">{health?.gemini_model ?? "demo_orchestrator"}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#142B3B]/8">
            <span className="text-[#718096]">Maps Provider</span>
            <p className="font-bold text-[#4C9A78] mt-1">
              {health?.maps_live ? "Live Google Maps" : "Demo Maps Provider"}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#142B3B]/8">
            <span className="text-[#718096]">Google Maps MCP</span>
            <p className="font-bold text-[#247BA0] mt-1">{health?.mcp?.mode ?? "adapter_demo_fallback"}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="surface-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#EDF6FA] text-[#247BA0] flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-[#142B3B] text-base">Google ADK Multi-Agent System</h3>
          <p className="text-sm text-[#718096] leading-relaxed">
            The backend uses Google ADK&apos;s <code>LlmAgent</code> and <code>Runner</code> to coordinate six specialized modules: Destination Research, Route Planning, Accommodation Research, Restaurant Discovery, Budget Planning, and Itinerary Generation.
          </p>
        </div>

        <div className="surface-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFF7F3] text-[#4C9A78] flex items-center justify-center">
            <Map className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-[#142B3B] text-base">Google Maps APIs &amp; MCP</h3>
          <p className="text-sm text-[#718096] leading-relaxed">
            Supports Google Places API (New), Routes API v2, Maps JavaScript API, and optional Model Context Protocol (<code>MCPToolset</code>) integration, alongside a transparent Demo Provider when API keys are omitted.
          </p>
        </div>

        <div className="surface-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2F5] text-[#142B3B] flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-[#142B3B] text-base">Relational Persistence</h3>
          <p className="text-sm text-[#718096] leading-relaxed">
            Relational tables store users, profiles, travel preferences, trips, trip days, itinerary items, saved places, tourism divisions/destinations, and AI chat conversations with SQLAlchemy ORM and Alembic migrations.
          </p>
        </div>

        <div className="surface-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#EDF6FA] text-[#247BA0] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-[#142B3B] text-base">Security &amp; Data Integrity</h3>
          <p className="text-sm text-[#718096] leading-relaxed">
            Argon2 password hashing, JWT bearer auth, server-side ownership checks on every resource, rate limiting, and strict separation between verified live Google Maps data and clearly labeled demo/editorial estimates.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/planner" className="btn-primary">
          <Layers className="w-4 h-4 text-[#4C9A78]" /> Try the AI Planner
        </Link>
        <Link href="/explore" className="btn-ghost">
          Explore Destinations
        </Link>
      </div>
    </div>
  );
}
