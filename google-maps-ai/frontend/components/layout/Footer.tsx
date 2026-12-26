import React from "react";
import Link from "next/link";
import { Navigation } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#142B3B] text-white/80 border-t border-white/10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white">
                <Navigation className="w-4 h-4" />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#4C9A78] ring-2 ring-[#142B3B]" />
              </div>
              <span className="font-bold text-white text-lg tracking-tight">Google Maps AI</span>
            </div>
            <p className="text-sm text-white/70 max-w-md leading-relaxed">
              An intelligent agent-based travel planning and road trip recommendation platform connecting Google ADK, Gemini, and Google Maps Platform with curated Indian destination guides.
            </p>
            <p className="text-xs text-white/50 max-w-md">
              Independent academic &amp; developer project. Not an official Google product. Editorial and demo estimates are clearly distinguished from live Google Maps data.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-bold text-[#4C9A78] uppercase tracking-[0.14em] mb-4">
              Discover
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/explore" className="hover:text-white transition-colors">
                  Explore India (36 Divisions)
                </Link>
              </li>
              <li>
                <Link href="/planner" className="hover:text-white transition-colors">
                  AI Trip Planner
                </Link>
              </li>
              <li>
                <Link href="/trips" className="hover:text-white transition-colors">
                  My Saved Trips
                </Link>
              </li>
              <li>
                <Link href="/saved" className="hover:text-white transition-colors">
                  Saved Places &amp; Preferences
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-bold text-[#4C9A78] uppercase tracking-[0.14em] mb-4">
              Workspace
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/dashboard" className="hover:text-white transition-colors">
                  User Dashboard
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  Architecture &amp; ADK
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <span>© {new Date().getFullYear()} Google Maps AI. Crafted for thoughtful road trips.</span>
          <span>Google ADK • Gemini • Google Maps Platform</span>
        </div>
      </div>
    </footer>
  );
}
