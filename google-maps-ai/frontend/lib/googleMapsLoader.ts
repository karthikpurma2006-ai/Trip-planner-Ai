import { Loader } from "@googlemaps/js-api-loader";

export interface GoogleLatLngLiteral {
  lat: number;
  lng: number;
}

export interface GoogleMapInstance {
  setCenter: (latLng: GoogleLatLngLiteral) => void;
  setZoom: (zoom: number) => void;
  panTo: (latLng: GoogleLatLngLiteral) => void;
  fitBounds: (bounds: GoogleLatLngBoundsInstance, padding?: number) => void;
}

export interface GoogleMarkerInstance {
  setMap: (map: GoogleMapInstance | null) => void;
  addListener: (eventName: string, handler: () => void) => void;
}

export interface GooglePolylineInstance {
  setMap: (map: GoogleMapInstance | null) => void;
  addListener: (eventName: string, handler: () => void) => void;
}

export interface GoogleLatLngBoundsInstance {
  extend: (point: GoogleLatLngLiteral) => void;
  isEmpty: () => boolean;
}

export interface GoogleMapsApi {
  maps: {
    Map: new (container: HTMLElement, options: Record<string, unknown>) => GoogleMapInstance;
    Marker: new (options: Record<string, unknown>) => GoogleMarkerInstance;
    Polyline: new (options: Record<string, unknown>) => GooglePolylineInstance;
    LatLngBounds: new () => GoogleLatLngBoundsInstance;
    SymbolPath: { CIRCLE: unknown };
  };
}

const MAPS_JS_KEY = (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();

let loaderInstance: Loader | null = null;
let loadPromise: Promise<GoogleMapsApi> | null = null;
let authFailedReason: string | null = null;
const authListeners = new Set<(reason: string) => void>();

if (typeof window !== "undefined") {
  const prevHandler = (window as unknown as { gm_authFailure?: () => void }).gm_authFailure;
  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    authFailedReason =
      "Google Maps JavaScript API authorization or daily quota limit reached; showing interactive coordinate map.";
    authListeners.forEach((cb) => cb(authFailedReason!));
    if (typeof prevHandler === "function") {
      try {
        prevHandler();
      } catch {
        // ignore
      }
    }
  };
}

export function hasGoogleMapsJsKey(): boolean {
  return Boolean(MAPS_JS_KEY);
}

export function getGoogleMapsAuthError(): string | null {
  return authFailedReason;
}

export function subscribeGoogleMapsAuthFailure(cb: (reason: string) => void): () => void {
  authListeners.add(cb);
  return () => {
    authListeners.delete(cb);
  };
}

/**
 * Shared singleton Google Maps JS API loader.
 * Prevents "Loader must not be called again with different options" across client-side routes.
 */
export function loadGoogleMaps(): Promise<GoogleMapsApi> {
  if (!MAPS_JS_KEY) {
    return Promise.reject(new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured."));
  }
  if (authFailedReason) {
    return Promise.reject(new Error(authFailedReason));
  }
  if (!loaderInstance) {
    loaderInstance = new Loader({
      apiKey: MAPS_JS_KEY,
      version: "weekly",
      libraries: ["places"],
    });
  }
  if (!loadPromise) {
    loadPromise = (loaderInstance.load() as unknown as Promise<GoogleMapsApi>).catch((err) => {
      loadPromise = null;
      throw err;
    });
  }
  return loadPromise;
}
