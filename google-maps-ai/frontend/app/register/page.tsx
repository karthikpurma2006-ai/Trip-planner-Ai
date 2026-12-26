"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, MapPin, Navigation, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function RegisterPage() {
  const router = useRouter();
  const { register, notify } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [homeCity, setHomeCity] = useState("Bengaluru");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      await register(email, password, fullName, homeCity);
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to register.";
      setError(msg);
      notify(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#F8F7F2]">
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-elevated border border-[#142B3B]/8 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="hidden md:flex md:col-span-5 bg-[#142B3B] text-white p-8 flex-col justify-between relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=900&q=80"
            alt="Mountain road trip"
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
              Join The Platform
            </span>
            <h2 className="text-2xl font-bold leading-snug">
              Every Indian State, thoughtfully mapped for your vehicle.
            </h2>
            <p className="text-xs text-white/75 leading-relaxed">
              Set your home city, preferred budget, and favorite travel themes once — our AI planner personalizes every route.
            </p>
          </div>
        </div>

        <div className="md:col-span-7 p-8 sm:p-10 space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-[#142B3B] tracking-tight">
              Create your account
            </h1>
            <p className="text-sm text-[#718096]">
              Save road trips, favorite stops, and custom budget defaults.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
              <span>Full Name</span>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ananya Sharma"
                  className="input-field pl-10"
                />
              </div>
            </label>

            <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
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

            <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
              <span>Home City (Default Starting Point)</span>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={homeCity}
                  onChange={(e) => setHomeCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="input-field pl-10"
                />
              </div>
            </label>

            <label className="block text-xs font-semibold text-[#172B3A] space-y-1">
              <span>Password (min. 6 characters)</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="input-field pl-10"
                />
              </div>
            </label>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-1">
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="text-center text-sm text-[#718096]">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#247BA0] hover:text-[#142B3B]">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
