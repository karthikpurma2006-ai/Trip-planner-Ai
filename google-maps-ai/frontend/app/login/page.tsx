"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, Navigation } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { login, notify } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to sign in.";
      setError(msg);
      notify(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#F8F7F2]">
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-elevated border border-[#142B3B]/8 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Editorial Panel */}
        <div className="hidden md:flex md:col-span-5 bg-[#142B3B] text-white p-8 flex-col justify-between relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=900&q=80"
            alt="Scenic highway"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Navigation className="w-4 h-4 text-[#4C9A78]" />
            </div>
            <span className="font-bold text-base">Google Maps AI</span>
          </div>
          <div className="relative z-10 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#4C9A78]">
              Traveler Workspace
            </span>
            <h2 className="text-2xl font-bold leading-snug">
              Pick up every itinerary right where you left off.
            </h2>
            <p className="text-xs text-white/75 leading-relaxed">
              Manage saved road trips across all 36 States &amp; UTs, favorite places, and custom fuel assumptions.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-8 sm:p-10 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-[#142B3B] tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-[#718096]">
              Sign in to access your saved road trips and AI planning history.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Email Address</span>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-10"
                />
              </div>
            </label>

            <label className="block text-xs font-semibold text-[#172B3A] space-y-1.5">
              <span>Password</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                />
              </div>
            </label>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="text-center text-sm text-[#718096]">
            New to Google Maps AI?{" "}
            <Link href="/register" className="font-semibold text-[#247BA0] hover:text-[#142B3B]">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
