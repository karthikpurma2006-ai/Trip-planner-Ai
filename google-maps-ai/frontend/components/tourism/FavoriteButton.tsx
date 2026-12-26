"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

interface FavoriteButtonProps {
  destinationId: number;
  initialFavorite?: boolean;
  onToggle?: (nextState: boolean) => void;
  compact?: boolean;
}

export function FavoriteButton({
  destinationId,
  initialFavorite = false,
  onToggle,
  compact = false,
}: FavoriteButtonProps) {
  const router = useRouter();
  const { user, notify } = useAuth();
  const [isFav, setIsFav] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      notify("Sign in to save destinations to your favorites.", "info");
      router.push("/login");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ is_favorite: boolean }>(
        `/api/tourism/favorites/${destinationId}`,
        { method: isFav ? "DELETE" : "POST" }
      );
      setIsFav(res.is_favorite);
      onToggle?.(res.is_favorite);
      notify(res.is_favorite ? "Added to Favorites!" : "Removed from Favorites.", "success");
    } catch {
      notify("Could not update favorite status.", "error");
    } finally {
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
        className={`p-2 rounded-full backdrop-blur-md border transition-all ${
          isFav
            ? "bg-rose-500 border-rose-400 text-white shadow-md"
            : "bg-white/95 border-white text-[#142B3B] hover:bg-white hover:text-rose-600"
        }`}
      >
        <Heart className={`w-4 h-4 ${isFav ? "fill-white" : ""}`} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
        isFav
          ? "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
          : "bg-white border-[#142B3B]/12 text-[#172B3A] hover:bg-[#F8F7F2]"
      }`}
    >
      <Heart className={`w-3.5 h-3.5 ${isFav ? "fill-rose-500 text-rose-500" : ""}`} />
      {isFav ? "Favorited" : "Add to Favorites"}
    </button>
  );
}
