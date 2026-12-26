"use client";

import React, { useState } from "react";
import { AlertTriangle, Calculator, Fuel, Hotel, Info, RefreshCw, Utensils } from "lucide-react";
import type { BudgetBreakdown } from "@/types";

interface BudgetAssumptionsState {
  vehicle_mileage_km_per_l: number;
  fuel_price_per_l: number;
  accommodation_tier: "budget" | "mid" | "luxury";
  food_tier: "budget" | "mid" | "luxury";
}

interface BudgetCalculatorCardProps {
  budget: BudgetBreakdown;
  onRecalculate?: (assumptions: BudgetAssumptionsState) => void;
  recalculating?: boolean;
}

const CATEGORY_COLORS: Record<string, string> = {
  Fuel: "bg-[#247BA0]",
  Accommodation: "bg-[#142B3B]",
  Food: "bg-amber-500",
  Activities: "bg-[#4C9A78]",
  Parking: "bg-sky-500",
  Tolls: "bg-orange-500",
  Miscellaneous: "bg-[#718096]",
};

export function BudgetCalculatorCard({
  budget,
  onRecalculate,
  recalculating = false,
}: BudgetCalculatorCardProps) {
  const [mileage, setMileage] = useState<number>(budget.assumptions?.vehicle_mileage_km_per_l ?? 15);
  const [fuelPrice, setFuelPrice] = useState<number>(budget.assumptions?.fuel_price_per_l ?? 102);
  const [stayTier, setStayTier] = useState<"budget" | "mid" | "luxury">(
    (budget.assumptions?.accommodation_tier as "budget" | "mid" | "luxury") || "mid"
  );
  const [foodTier, setFoodTier] = useState<"budget" | "mid" | "luxury">(
    (budget.assumptions?.food_tier as "budget" | "mid" | "luxury") || "mid"
  );

  const categories = [
    { name: "Fuel", amount: budget.fuel },
    { name: "Accommodation", amount: budget.accommodation },
    { name: "Food", amount: budget.food },
    { name: "Activities", amount: budget.activities },
    { name: "Parking", amount: budget.parking },
    { name: "Tolls", amount: budget.tolls },
    { name: "Miscellaneous", amount: budget.miscellaneous },
  ];

  const total = Math.max(budget.total_estimated, 1);

  return (
    <div className="glass-card p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900">Smart Budget Calculator</h3>
            <p className="text-xs text-slate-500">
              Transparent estimates for planning — not confirmed booking prices
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-brand-700 border border-blue-100">
          Estimated Breakdown
        </span>
      </div>

      {/* Budget Warning */}
      {budget.exceeds_budget && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-amber-900 text-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Estimated cost exceeds your target budget by ₹{Math.abs(budget.budget_remaining).toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              Switch stay/food tier to Budget below or ask the AI planner to &ldquo;reduce budget&rdquo;.
            </p>
          </div>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
          <p className="text-xs text-slate-500">Total Estimated</p>
          <p className="text-lg font-bold text-slate-900 mt-0.5">
            ₹{budget.total_estimated.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
          <p className="text-xs text-slate-500">Per Person</p>
          <p className="text-lg font-bold text-brand-600 mt-0.5">
            ₹{budget.per_person.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
          <p className="text-xs text-slate-500">Daily Average</p>
          <p className="text-lg font-bold text-accent-600 mt-0.5">
            ₹{budget.daily_average.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
          <p className="text-xs text-slate-500">Budget Remaining</p>
          <p
            className={`text-lg font-bold mt-0.5 ${
              budget.budget_remaining < 0 ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {budget.budget_remaining < 0 ? "-" : ""}₹{Math.abs(budget.budget_remaining).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Visual Stacked Distribution Bar */}
      <div className="space-y-2">
        <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-100">
          {categories.map((cat) => {
            const pct = (cat.amount / total) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={cat.name}
                style={{ width: `${pct}%` }}
                className={CATEGORY_COLORS[cat.name]}
                title={`${cat.name}: ₹${cat.amount.toLocaleString("en-IN")} (${pct.toFixed(1)}%)`}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {categories.map((cat) => {
            const pct = ((cat.amount / total) * 100).toFixed(1);
            return (
              <div
                key={cat.name}
                className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-slate-50/80"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${CATEGORY_COLORS[cat.name]}`} />
                  <span className="font-medium text-slate-700">{cat.name}</span>
                </div>
                <div className="font-semibold text-slate-900">
                  ₹{cat.amount.toLocaleString("en-IN")}{" "}
                  <span className="text-slate-400 font-normal">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Assumptions */}
      {onRecalculate && (
        <div className="pt-4 border-t border-slate-200/80 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Info className="w-3.5 h-3.5 text-brand-500" />
            Adjust Fuel &amp; Travel Assumptions
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-xs text-slate-600 space-y-1">
              <span className="flex items-center gap-1"><Fuel className="w-3 h-3" /> Mileage (km/L)</span>
              <input
                type="number"
                min={5}
                max={60}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value) || 15)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>
            <label className="text-xs text-slate-600 space-y-1">
              <span>Fuel Price (₹/L)</span>
              <input
                type="number"
                min={50}
                max={200}
                value={fuelPrice}
                onChange={(e) => setFuelPrice(Number(e.target.value) || 102)}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </label>
            <label className="text-xs text-slate-600 space-y-1">
              <span className="flex items-center gap-1"><Hotel className="w-3 h-3" /> Stay Tier</span>
              <select
                value={stayTier}
                onChange={(e) => setStayTier(e.target.value as "budget" | "mid" | "luxury")}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="budget">Budget</option>
                <option value="mid">Mid-Range</option>
                <option value="luxury">Luxury</option>
              </select>
            </label>
            <label className="text-xs text-slate-600 space-y-1">
              <span className="flex items-center gap-1"><Utensils className="w-3 h-3" /> Food Tier</span>
              <select
                value={foodTier}
                onChange={(e) => setFoodTier(e.target.value as "budget" | "mid" | "luxury")}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="budget">Budget</option>
                <option value="mid">Mid-Range</option>
                <option value="luxury">Luxury</option>
              </select>
            </label>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500">
              Based on {budget.assumptions?.round_trip_distance_km ?? 0} km est. round trip •{" "}
              {budget.assumptions?.nights ?? 1} night(s), {budget.assumptions?.rooms ?? 1} room(s)
            </span>
            <button
              onClick={() =>
                onRecalculate({
                  vehicle_mileage_km_per_l: mileage,
                  fuel_price_per_l: fuelPrice,
                  accommodation_tier: stayTier,
                  food_tier: foodTier,
                })
              }
              disabled={recalculating}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? "animate-spin" : ""}`} />
              Recalculate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
