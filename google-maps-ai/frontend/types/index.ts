export interface UserProfile {
  phone?: string | null;
  home_city?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
  profile?: UserProfile | null;
}

export interface BudgetBreakdown {
  fuel: number;
  accommodation: number;
  food: number;
  activities: number;
  parking: number;
  tolls: number;
  miscellaneous: number;
  total_estimated: number;
  per_person: number;
  daily_average: number;
  user_budget: number;
  budget_remaining: number;
  exceeds_budget: boolean;
  is_estimate: boolean;
  assumptions?: {
    vehicle_mileage_km_per_l?: number;
    fuel_price_per_l?: number;
    round_trip_distance_km?: number;
    nights?: number;
    rooms?: number;
    accommodation_tier?: string;
    food_tier?: string;
    note?: string;
  };
}

export interface ItineraryItem {
  id?: number;
  trip_day_id?: number;
  order_index: number;
  place_id?: string | null;
  place_name: string;
  category: string;
  description?: string | null;
  location_address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  arrival_time?: string | null;
  duration_minutes?: number | null;
  distance_from_prev_km?: number | null;
  travel_minutes_from_prev?: number | null;
  estimated_expense?: number | null;
  rating?: number | null;
  opening_hours?: string | null;
  image_url?: string | null;
  google_maps_uri?: string | null;
  is_verified?: boolean;
  data_source?: string;
}

export interface TripDay {
  id?: number;
  trip_id?: number;
  day_number: number;
  title: string;
  summary?: string | null;
  date_label?: string | null;
  items: ItineraryItem[];
}

export interface CoordinatePoint {
  lat: number;
  lng: number;
}

export interface RouteLeg {
  start_address: string;
  end_address: string;
  distance_km: number;
  duration_minutes: number;
}

export interface AlternativeRoute {
  label: string;
  distance_km: number;
  duration_minutes: number;
  duration_text: string;
  encoded_polyline?: string | null;
  polyline_points?: CoordinatePoint[];
}

export interface RouteSummary {
  one_way_distance_km?: number;
  round_trip_distance_km?: number;
  one_way_duration_minutes?: number;
  one_way_duration_text?: string;
  polyline_points?: CoordinatePoint[];
  encoded_polyline?: string | null;
  legs?: RouteLeg[];
  alternative_routes?: AlternativeRoute[];
  warnings?: string[];
  mode?: string;
  ai_provider?: string;
}

export interface TripPlan {
  id?: number;
  title: string;
  origin: string;
  destination: string;
  origin_lat?: number | null;
  origin_lng?: number | null;
  destination_lat?: number | null;
  destination_lng?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  duration_days: number;
  travelers: number;
  total_budget: number;
  estimated_cost: number;
  travel_mode: string;
  interests: string[];
  status?: "planned" | "upcoming" | "completed";
  data_source?: string;
  route_summary: RouteSummary;
  budget_breakdown: BudgetBreakdown;
  notes?: string | null;
  days: TripDay[];
  created_at?: string;
  updated_at?: string;
}

export interface AgentWorkflowStep {
  step: number;
  agent: string;
  status: string;
  summary: string;
}

export interface AIChatResponse {
  conversation_id?: number | null;
  session_id?: string | null;
  reply: string;
  needs_clarification: boolean;
  missing_fields: string[];
  extracted_request: Record<string, unknown>;
  trip_plan?: TripPlan | null;
  places?: PlaceItem[];
  workflow_steps: AgentWorkflowStep[];
  mode: string;
  ai_provider: string;
  maps_provider: string;
  data_disclaimer: string;
}

export interface ConversationSummary {
  id: number;
  title: string;
  trip_context: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: number;
  conversation_id: number;
  role: "user" | "assistant" | "system";
  content: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  latest_plan: TripPlan | Record<string, unknown>;
  messages: ConversationMessage[];
}

export interface PlaceItem {
  place_id: string;
  name: string;
  category: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  description?: string | null;
  latitude: number;
  longitude: number;
  rating?: number | null;
  user_ratings_total?: number | null;
  estimated_visit_minutes?: number | null;
  estimated_cost?: number | null;
  opening_hours?: string | null;
  image_url?: string | null;
  google_maps_uri?: string | null;
  tags: string[];
  is_verified: boolean;
  data_source: string;
}

export interface PlaceAutocompletePrediction {
  place_id: string;
  text: string;
  main_text: string;
  secondary_text?: string | null;
  types: string[];
  data_source: string;
}

export interface MapsConfigStatus {
  app_mode: string;
  demo_mode: boolean;
  maps_live: boolean;
  ai_live: boolean;
  server_key_configured: boolean;
  gemini_key_configured: boolean;
  mcp_status: {
    enabled: boolean;
    configured: boolean;
    transport: string;
    endpoint: string;
    has_maps_key: boolean;
    mode: string;
  };
  missing_configuration: string[];
  message: string;
}

export interface RegionSummary {
  slug: string;
  name: string;
  description?: string | null;
  division_count: number;
}

export interface DivisionSummary {
  id: number;
  slug: string;
  name: string;
  division_type: "state" | "union_territory";
  region_name: string;
  capital: string;
  intro: string;
  hero_image: string;
  latitude: number;
  longitude: number;
  destination_count: number;
  popular_attractions: string[];
}

export interface DestinationPhoto {
  id: number;
  url: string;
  caption?: string | null;
  source: string;
  order_index: number;
}

export interface TourismDestination {
  id: number;
  slug: string;
  name: string;
  division_type: "state" | "union_territory";
  division_slug: string;
  division_name: string;
  region_name: string;
  district: string;
  category: string;
  tags: string[];
  description: string;
  latitude: number;
  longitude: number;
  featured_image: string;
  best_season?: string | null;
  suggested_duration?: string | null;
  permit_info?: string | null;
  travel_tips?: string | null;
  is_family_friendly: boolean;
  is_adventure: boolean;
  budget_tier: string;
  data_source: string;
  is_verified: boolean;
  is_favorite: boolean;
  photos: DestinationPhoto[];
}

export interface DivisionDetail extends DivisionSummary {
  highlights: string[];
  major_cities: string[];
  languages: string[];
  best_season: string;
  tourism_website?: string | null;
  destinations: TourismDestination[];
}

export interface PaginatedDestinations {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  matching_division_slugs?: string[];
  items: TourismDestination[];
}

export interface TourismSummary {
  states_count: number;
  union_territories_count: number;
  total_divisions: number;
  total_curated_destinations: number;
  regions: RegionSummary[];
  categories: string[];
  maps_live: boolean;
}

export interface DestinationDetailResponse {
  destination: TourismDestination;
  division: DivisionSummary;
  live_verification?: PlaceItem | null;
  disclaimer: string;
}

export interface LiveDiscoveryResponse {
  division_slug: string;
  division_name: string;
  filter_type: string;
  mode: string;
  data_source: string;
  cached: boolean;
  results: PlaceItem[];
  disclaimer: string;
}

export interface SavedPlace {
  id: number;
  external_place_id?: string | null;
  name: string;
  category: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  description?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
  image_url?: string | null;
  data_source: string;
  notes?: string | null;
  created_at: string;
}

export interface ExploreDestination {
  slug: string;
  name: string;
  state: string;
  short_description: string;
  image_url: string;
  latitude: number;
  longitude: number;
  ideal_days: number;
  estimated_budget_from_bengaluru: number;
  popular_attractions: string[];
  suitable_interests: string[];
  filters: string[];
  best_season: string;
  content_type: string;
}

export interface TravelPreferences {
  preferred_travel_style: string;
  preferred_budget: number;
  favorite_activities: string[];
  preferred_accommodation: string;
  food_preferences: string;
  preferred_travel_mode: string;
  vehicle_mileage_km_per_l: number;
  fuel_price_per_l: number;
}

export interface DashboardStats {
  total_trips: number;
  upcoming_trips: number;
  completed_trips: number;
  planned_trips: number;
  saved_places_count: number;
  conversations_count: number;
  total_estimated_spend: number;
  total_distance_km: number;
  top_destinations: { name: string; count: number }[];
  status_breakdown: { status: string; count: number }[];
  recent_trips: {
    id: number;
    title: string;
    origin: string;
    destination: string;
    duration_days: number;
    estimated_cost: number;
    total_budget: number;
    status: string;
    data_source: string;
    updated_at: string;
  }[];
  app_mode: string;
}

export interface HealthStatus {
  status: string;
  app_name: string;
  version: string;
  mode: "demo" | "live";
  demo_mode: boolean;
  ai_live: boolean;
  maps_live: boolean;
  gemini_model: string;
  mcp: {
    enabled: boolean;
    transport: string;
    has_maps_key: boolean;
    mode: string;
  };
}
