"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { resolveMediaUrl } from "@/lib/api";
import type { DestinationPhoto } from "@/types";

interface DestinationGalleryProps {
  name: string;
  featuredImage: string;
  photos: DestinationPhoto[];
}

export function DestinationGallery({ name, featuredImage, photos }: DestinationGalleryProps) {
  const allPhotos = photos.length
    ? photos.map((p) => ({ url: resolveMediaUrl(p.url) || featuredImage, caption: p.caption || name }))
    : [{ url: resolveMediaUrl(featuredImage) || featuredImage, caption: name }];

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div
        onClick={() => setLightboxOpen(true)}
        className="relative h-64 sm:h-80 rounded-2xl overflow-hidden cursor-pointer bg-slate-200 group"
      >
        <img
          src={allPhotos[activeIdx]?.url}
          alt={allPhotos[activeIdx]?.caption || name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-slate-900/75 text-white text-xs font-medium backdrop-blur-sm">
          {activeIdx + 1} / {allPhotos.length} • Click to expand
        </span>
      </div>

      {allPhotos.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
          {allPhotos.map((p, idx) => (
            <button
              type="button"
              key={idx}
              onClick={() => setActiveIdx(idx)}
              className={`h-16 rounded-xl overflow-hidden border-2 transition-all ${
                activeIdx === idx ? "border-brand-500 ring-2 ring-brand-200" : "border-transparent opacity-80 hover:opacity-100"
              }`}
            >
              <img src={p.url} alt={p.caption} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          {allPhotos.length > 1 && (
            <button
              type="button"
              onClick={() => setActiveIdx((i) => (i - 1 + allPhotos.length) % allPhotos.length)}
              className="p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 mr-3"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <div className="max-w-4xl max-h-[82vh] flex flex-col items-center">
            <img
              src={allPhotos[activeIdx]?.url}
              alt={allPhotos[activeIdx]?.caption}
              className="max-h-[75vh] w-auto rounded-2xl object-contain"
            />
            <p className="text-xs text-slate-300 mt-3">{allPhotos[activeIdx]?.caption}</p>
          </div>
          {allPhotos.length > 1 && (
            <button
              type="button"
              onClick={() => setActiveIdx((i) => (i + 1) % allPhotos.length)}
              className="p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 ml-3"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
