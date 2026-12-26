"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Navigation,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTripSelection } from "@/context/TripSelectionContext";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/explore", label: "Explore India" },
  { href: "/planner", label: "AI Trip Planner" },
  { href: "/trips", label: "My Trips" },
  { href: "/saved", label: "Saved Places" },
  { href: "/about", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, health, isDemoMode, logout } = useAuth();
  const { selectedStops, clearStops } = useTripSelection();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    setNotifOpen(false);
    router.push("/");
  };

  const unreadCount = selectedStops.length + (isDemoMode ? 1 : 0);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#142B3B]/8">
      {/* Subtle Environment Utility Strip */}
      {(health?.maps_live && !health?.ai_live) || isDemoMode ? (
        <div className="bg-[#142B3B] text-white/90 text-[11px] font-medium py-1.5 px-4 text-center flex items-center justify-center gap-2">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              health?.maps_live ? "bg-[#4C9A78]" : "bg-amber-400"
            }`}
          />
          {health?.maps_live && !health?.ai_live ? (
            <span>
              Live Google Maps Active (Places API New, Routes API, Maps JS) • AI Planner running Demo Orchestrator
            </span>
          ) : (
            <span>
              DEMO MODE ACTIVE — Sample destinations, coordinates &amp; estimated budgets shown cleanly apart from live APIs.
            </span>
          )}
        </div>
      ) : null}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="relative w-9 h-9 rounded-xl bg-[#142B3B] flex items-center justify-center text-white shadow-card group-hover:bg-[#1D3E54] transition-colors">
            <Navigation className="w-4 h-4" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#4C9A78] ring-2 ring-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-[#142B3B] tracking-tight leading-none text-base">
              Google Maps AI
            </span>
            <span className="text-[10px] font-semibold text-[#247BA0] tracking-[0.12em] uppercase mt-1">
              Intelligent Road Trips
            </span>
          </div>
        </Link>

        {/* Desktop Center Nav */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const active =
              pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative px-3.5 py-2 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                  active
                    ? "text-[#142B3B] font-semibold bg-[#F8F7F2]"
                    : "text-[#718096] hover:text-[#172B3A] hover:bg-[#F8F7F2]/70"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3.5 -bottom-[1px] h-[2px] rounded-full bg-[#247BA0]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Side: Notifications, Dashboard, Profile, Auth */}
        <div className="hidden lg:flex items-center gap-2">
          {/* Notifications Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 rounded-xl text-[#718096] hover:text-[#142B3B] hover:bg-[#F8F7F2] transition-colors"
              aria-label="Trip and system notifications"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#4C9A78] ring-2 ring-white" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#142B3B]/10 shadow-elevated p-4 z-50 space-y-3">
                <div className="flex items-center justify-between border-b border-[#142B3B]/8 pb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#142B3B]">
                    Workspace Updates
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EFF7F3] text-[#4C9A78]">
                    {health?.maps_live ? "Maps Live" : "Demo Mode"}
                  </span>
                </div>

                {selectedStops.length > 0 ? (
                  <div className="rounded-xl bg-[#F8F7F2] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#172B3A]">
                        {selectedStops.length} Stop{selectedStops.length > 1 ? "s" : ""} Selected for AI Trip
                      </span>
                      <button
                        type="button"
                        onClick={clearStops}
                        className="text-[11px] font-semibold text-[#718096] hover:text-[#142B3B]"
                      >
                        Clear
                      </button>
                    </div>
                    <p className="text-[11px] text-[#718096] line-clamp-2">
                      {selectedStops.map((s) => s.name).join(" • ")}
                    </p>
                    <Link
                      href="/planner"
                      onClick={() => setNotifOpen(false)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#247BA0] hover:underline"
                    >
                      Open in AI Trip Planner <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                ) : (
                  <div className="text-xs text-[#718096] py-1">
                    No active stops queued. Explore India or open the AI Planner to start a road trip.
                  </div>
                )}

                <div className="rounded-xl border border-[#142B3B]/8 p-2.5 flex items-start gap-2.5 text-[11px] text-[#718096]">
                  <Sparkles className="w-3.5 h-3.5 text-[#247BA0] shrink-0 mt-0.5" />
                  <span>
                    {health?.ai_live
                      ? "Gemini ADK agent and Google Maps Platform are connected."
                      : "Curated destination catalog (363 places across 36 States & UTs) is ready offline and online."}
                  </span>
                </div>
              </div>
            )}
          </div>

          {user ? (
            <>
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                  pathname.startsWith("/dashboard")
                    ? "bg-[#EDF6FA] text-[#142B3B] font-semibold"
                    : "text-[#172B3A] hover:bg-[#F8F7F2]"
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-[#247BA0]" />
                Dashboard
              </Link>
              <Link
                href="/profile"
                className={`inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
                  pathname.startsWith("/profile")
                    ? "bg-[#142B3B] text-white border-[#142B3B]"
                    : "bg-[#F8F7F2] text-[#172B3A] border-[#142B3B]/10 hover:border-[#247BA0]/40"
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-[#247BA0] text-white text-[11px] font-bold flex items-center justify-center uppercase">
                  {(user.full_name || "T").charAt(0)}
                </span>
                <span className="max-w-[96px] truncate">
                  {(user.full_name || "Traveler").split(" ")[0]}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[#718096] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden xl:inline">Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-4 py-2 rounded-xl text-[13.5px] font-semibold text-[#172B3A] hover:bg-[#F8F7F2] transition-colors"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-xl text-[13.5px] font-semibold text-white bg-[#142B3B] hover:bg-[#1D3E54] shadow-card transition-colors"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden p-2 rounded-xl text-[#172B3A] hover:bg-[#F8F7F2]"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#142B3B]/8 bg-white px-4 py-4 space-y-1.5 shadow-elevated">
          {NAV_LINKS.map((item) => {
            const active =
              pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                  active
                    ? "bg-[#EDF6FA] text-[#142B3B] font-semibold"
                    : "text-[#172B3A] hover:bg-[#F8F7F2]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 border-t border-[#142B3B]/8 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#172B3A] hover:bg-[#F8F7F2]"
                >
                  <Compass className="w-4 h-4 text-[#247BA0]" /> Dashboard
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#172B3A] hover:bg-[#F8F7F2]"
                >
                  <UserIcon className="w-4 h-4 text-[#4C9A78]" /> Profile ({user.full_name})
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 text-left"
                >
                  <LogOut className="w-4 h-4" /> Logout
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl text-sm font-semibold border border-[#142B3B]/15 text-[#172B3A]"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#142B3B]"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
