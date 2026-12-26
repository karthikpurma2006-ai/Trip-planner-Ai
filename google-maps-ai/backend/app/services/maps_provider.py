import logging
import math
import time
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote
import httpx

from app.core.config import get_settings
from app.schemas.maps import AlternativeRoute, CoordinatePoint, RouteLeg, RouteResponse
from app.schemas.places import PlaceAutocompletePrediction, PlaceItemSchema

logger = logging.getLogger("google_maps_ai.maps_provider")
_PLACES_SEARCH_CACHE: Dict[Tuple[str, str, int], Tuple[float, List[PlaceItemSchema]]] = {}
_GEOCODE_CACHE: Dict[str, Tuple[float, CoordinatePoint]] = {}


CITY_COORDS: Dict[str, Tuple[float, float]] = {
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "coorg": (12.3375, 75.8069),
    "kodagu": (12.3375, 75.8069),
    "madikeri": (12.4244, 75.7382),
    "ooty": (11.4102, 76.6950),
    "udhagamandalam": (11.4102, 76.6950),
    "mysuru": (12.2958, 76.6394),
    "mysore": (12.2958, 76.6394),
    "goa": (15.2993, 74.1240),
    "panaji": (15.4909, 73.8278),
    "munnar": (10.0889, 77.0595),
    "wayanad": (11.6854, 76.1320),
    "chikmagalur": (13.3161, 75.7720),
    "hampi": (15.3350, 76.4600),
    "kodaikanal": (10.2381, 77.4892),
    "gokarna": (14.5479, 74.3188),
    "chennai": (13.0827, 80.2707),
    "hyderabad": (17.3850, 78.4867),
    "kochi": (9.9312, 76.2673),
    "mumbai": (19.0760, 72.8777),
    "pune": (18.5204, 73.8567),
    "delhi": (28.6139, 77.2090),
    "jaipur": (26.9124, 75.7873),
    "manali": (32.2432, 77.1892),
    "pondicherry": (11.9416, 79.8083),
}


DEMO_PLACES_DB: Dict[str, List[Dict[str, Any]]] = {
    "coorg": [
        {
            "place_id": "demo_coorg_abbey_falls",
            "name": "Abbey Falls",
            "category": "attraction",
            "tags": ["waterfall", "nature", "photography"],
            "address": "Abbey Falls Rd, Hebbettageri, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Iconic 70-foot waterfall surrounded by private coffee and spice plantations near Madikeri.",
            "latitude": 12.4557,
            "longitude": 75.7164,
            "rating": 4.4,
            "estimated_visit_minutes": 75,
            "estimated_cost": 50.0,
            "image_url": "https://images.unsplash.com/photo-1546587348-d12660c30c50?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_mandalpatti",
            "name": "Mandalpatti Viewpoint",
            "category": "attraction",
            "tags": ["mountain", "adventure", "nature", "jeep"],
            "address": "Mandalpatti Rd, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "High-altitude misty ridge in Pushpagiri Reserve offering panoramic Western Ghats views.",
            "latitude": 12.5480,
            "longitude": 75.7000,
            "rating": 4.6,
            "estimated_visit_minutes": 120,
            "estimated_cost": 600.0,
            "image_url": "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_raja_seat",
            "name": "Raja's Seat",
            "category": "attraction",
            "tags": ["mountain", "sunset", "nature", "family"],
            "address": "Stuart Hill, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Historic hilltop garden overlooking green valleys and dramatic sunset clouds.",
            "latitude": 12.4150,
            "longitude": 75.7367,
            "rating": 4.3,
            "estimated_visit_minutes": 60,
            "estimated_cost": 40.0,
            "image_url": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_iruppu",
            "name": "Iruppu Falls",
            "category": "attraction",
            "tags": ["waterfall", "nature", "adventure"],
            "address": "Kurchi, Brahmagiri Range, Kodagu, Karnataka 571217",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Freshwater cascade in the Brahmagiri hills reached via a short forest trail and hanging bridge.",
            "latitude": 11.9665,
            "longitude": 75.9838,
            "rating": 4.5,
            "estimated_visit_minutes": 90,
            "estimated_cost": 100.0,
            "image_url": "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_dubare",
            "name": "Dubare Elephant Camp & River Rafting",
            "category": "attraction",
            "tags": ["adventure", "nature", "family"],
            "address": "Kushalnagar, Kodagu, Karnataka 571234",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Cauvery river camp known for elephant interactions, coracle rides, and seasonal rafting.",
            "latitude": 12.3712,
            "longitude": 75.9022,
            "rating": 4.2,
            "estimated_visit_minutes": 120,
            "estimated_cost": 500.0,
            "image_url": "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_golden_temple",
            "name": "Namdroling Monastery (Golden Temple)",
            "category": "attraction",
            "tags": ["culture", "family", "sightseeing"],
            "address": "Bylakuppe, Mysuru District, Karnataka 571104",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Serene Tibetan Buddhist monastery en route to Coorg featuring towering golden statues.",
            "latitude": 12.4295,
            "longitude": 75.9739,
            "rating": 4.7,
            "estimated_visit_minutes": 60,
            "estimated_cost": 0.0,
            "image_url": "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_rest_coorg_cuisine",
            "name": "Coorg Cuisine",
            "category": "restaurant",
            "tags": ["local food", "authentic", "south indian"],
            "address": "Main Rd, Stuart Hill, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Renowned for traditional Kodava dishes, pandi curry, kadambuttu, and bamboo shoot curry.",
            "latitude": 12.4210,
            "longitude": 75.7412,
            "rating": 4.4,
            "estimated_visit_minutes": 60,
            "estimated_cost": 450.0,
            "image_url": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_rest_raintree",
            "name": "Raintree Restaurants",
            "category": "restaurant",
            "tags": ["local food", "family", "cafe"],
            "address": "General Thimmaiah Rd, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Heritage bungalow dining serving Kodava platters, Malnad delicacies, and estate coffee.",
            "latitude": 12.4235,
            "longitude": 75.7392,
            "rating": 4.3,
            "estimated_visit_minutes": 60,
            "estimated_cost": 550.0,
            "image_url": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_rest_kamat",
            "name": "Kamat Lokaruchi (Highway Breakfast Stop)",
            "category": "restaurant",
            "tags": ["breakfast", "local food", "family"],
            "address": "Mysuru-Bengaluru Highway, Ramanagara, Karnataka",
            "city": "Ramanagara",
            "state": "Karnataka",
            "description": "Popular road-trip stop for crisp masala dosa, idli-vada, and filter coffee.",
            "latitude": 12.7150,
            "longitude": 77.2810,
            "rating": 4.2,
            "estimated_visit_minutes": 45,
            "estimated_cost": 250.0,
            "image_url": "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_hotel_misty",
            "name": "Misty Woods Estate Homestay",
            "category": "hotel",
            "tags": ["budget", "mid", "nature", "family"],
            "address": "Galibeedu Rd, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Cozy plantation homestay surrounded by cardamom and Arabica coffee slopes.",
            "latitude": 12.4410,
            "longitude": 75.7290,
            "rating": 4.5,
            "estimated_visit_minutes": 60,
            "estimated_cost": 2200.0,
            "price_level": "mid",
            "image_url": "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_coorg_hotel_heritage",
            "name": "Coorg Wilderness Resort & Spa",
            "category": "hotel",
            "tags": ["luxury", "resort", "nature"],
            "address": "Virajpet-Madikeri Rd, Madikeri, Karnataka 571201",
            "city": "Coorg",
            "state": "Karnataka",
            "description": "Upscale forest-facing resort with heated infinity pool and guided estate walks.",
            "latitude": 12.3980,
            "longitude": 75.7495,
            "rating": 4.7,
            "estimated_visit_minutes": 60,
            "estimated_cost": 6500.0,
            "price_level": "luxury",
            "image_url": "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80",
        },
    ],
    "ooty": [
        {
            "place_id": "demo_ooty_doddabetta",
            "name": "Doddabetta Peak",
            "category": "attraction",
            "tags": ["mountain", "nature", "sightseeing"],
            "address": "Doddabetta Rd, Ooty, Tamil Nadu 643002",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Highest peak in the Nilgiri Hills at 2,637 m with telescope house and valley views.",
            "latitude": 11.4008,
            "longitude": 76.7358,
            "rating": 4.4,
            "estimated_visit_minutes": 75,
            "estimated_cost": 50.0,
            "image_url": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_pykara",
            "name": "Pykara Waterfalls & Lake",
            "category": "attraction",
            "tags": ["waterfall", "nature", "boating", "family"],
            "address": "Mysore-Ooty Hwy, Pykara, Tamil Nadu 643224",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Scenic cascades and pine-fringed reservoir popular for speed-boating and walks.",
            "latitude": 11.4663,
            "longitude": 76.6012,
            "rating": 4.5,
            "estimated_visit_minutes": 90,
            "estimated_cost": 150.0,
            "image_url": "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_botanical",
            "name": "Government Botanical Garden",
            "category": "attraction",
            "tags": ["nature", "family", "sightseeing"],
            "address": "Vannarapettai, Ooty, Tamil Nadu 643002",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "22-hectare terraced garden dating to 1848 with fossilized tree trunk and fern house.",
            "latitude": 11.4184,
            "longitude": 76.7115,
            "rating": 4.5,
            "estimated_visit_minutes": 90,
            "estimated_cost": 100.0,
            "image_url": "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_emerald",
            "name": "Emerald & Avalanche Lake Viewpoint",
            "category": "attraction",
            "tags": ["nature", "mountain", "adventure"],
            "address": "Emerald Village, Nilgiris, Tamil Nadu 643209",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Tranquil silent-valley lakes flanked by rolling tea gardens away from town crowds.",
            "latitude": 11.3247,
            "longitude": 76.6174,
            "rating": 4.7,
            "estimated_visit_minutes": 110,
            "estimated_cost": 100.0,
            "image_url": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_catherine",
            "name": "Catherine Falls (Kotagiri)",
            "category": "attraction",
            "tags": ["waterfall", "nature", "adventure"],
            "address": "Aravenu, Kotagiri, Tamil Nadu 643201",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Double-cascading 250-foot waterfall surrounded by Nilgiri shola forests.",
            "latitude": 11.3910,
            "longitude": 76.8902,
            "rating": 4.5,
            "estimated_visit_minutes": 90,
            "estimated_cost": 50.0,
            "image_url": "https://images.unsplash.com/photo-1546587348-d12660c30c50?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_rest_earl",
            "name": "Earl's Secret (Kings Cliff)",
            "category": "restaurant",
            "tags": ["local food", "heritage", "family"],
            "address": "Havelock Rd, Police Quarters, Ooty, Tamil Nadu 643001",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Colonial hillside dining serving Nilgiri curries, grilled specials, and warm soups.",
            "latitude": 11.4148,
            "longitude": 76.7019,
            "rating": 4.4,
            "estimated_visit_minutes": 60,
            "estimated_cost": 650.0,
            "image_url": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_rest_hyderabad_biryani",
            "name": "Nahar Sidewalk Cafe & Adyar Ananda Bhavan",
            "category": "restaurant",
            "tags": ["local food", "budget", "family"],
            "address": "Charring Cross, Commercial Rd, Ooty, Tamil Nadu 643001",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Popular town-center spot for hot tiffin, wood-fired pizza, and Nilgiri masala tea.",
            "latitude": 11.4112,
            "longitude": 76.7031,
            "rating": 4.2,
            "estimated_visit_minutes": 50,
            "estimated_cost": 350.0,
            "image_url": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_hotel_meadows",
            "name": "Nilgiri Pine View Cottage",
            "category": "hotel",
            "tags": ["mid", "budget", "family", "nature"],
            "address": "Fern Hill Rd, Ooty, Tamil Nadu 643004",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "Warm hill cottage with fireplace rooms, lawn parking, and valley sunrise views.",
            "latitude": 11.3991,
            "longitude": 76.6894,
            "rating": 4.4,
            "estimated_visit_minutes": 60,
            "estimated_cost": 2400.0,
            "price_level": "mid",
            "image_url": "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": "demo_ooty_hotel_savoy",
            "name": "Savoy Heritage Hill Resort",
            "category": "hotel",
            "tags": ["luxury", "resort"],
            "address": "Sylks Rd, Ooty, Tamil Nadu 643001",
            "city": "Ooty",
            "state": "Tamil Nadu",
            "description": "19th-century colonial garden property with manicured lawns and spa.",
            "latitude": 11.4170,
            "longitude": 76.6960,
            "rating": 4.7,
            "estimated_visit_minutes": 60,
            "estimated_cost": 7200.0,
            "price_level": "luxury",
            "image_url": "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80",
        },
    ],
}


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _resolve_city_coords(place_name: str) -> Tuple[float, float]:
    key = place_name.strip().lower()
    for city, coords in CITY_COORDS.items():
        if city in key:
            return coords
    # Default Bengaluru if unknown in demo mode
    return (12.9716, 77.5946)


def _generate_fallback_places(destination: str, lat: float, lng: float) -> List[Dict[str, Any]]:
    slug = destination.lower().replace(" ", "_")
    return [
        {
            "place_id": f"demo_{slug}_viewpoint",
            "name": f"{destination} Scenic Viewpoint",
            "category": "attraction",
            "tags": ["nature", "sightseeing", "mountain"],
            "address": f"Hilltop Loop Rd, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Popular panoramic lookout point in {destination} (Demo Sample).",
            "latitude": round(lat + 0.018, 4),
            "longitude": round(lng - 0.014, 4),
            "rating": 4.5,
            "estimated_visit_minutes": 75,
            "estimated_cost": 100.0,
            "image_url": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": f"demo_{slug}_falls",
            "name": f"{destination} Cascade & Nature Trail",
            "category": "attraction",
            "tags": ["waterfall", "nature", "adventure"],
            "address": f"Forest Trail Rd, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Lush green nature reserve and seasonal stream near {destination} (Demo Sample).",
            "latitude": round(lat - 0.021, 4),
            "longitude": round(lng + 0.019, 4),
            "rating": 4.4,
            "estimated_visit_minutes": 90,
            "estimated_cost": 150.0,
            "image_url": "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": f"demo_{slug}_heritage",
            "name": f"{destination} Heritage Fort & Market",
            "category": "attraction",
            "tags": ["historical", "culture", "family", "sightseeing"],
            "address": f"Old Town Square, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Historic landmark and artisan street market in {destination} (Demo Sample).",
            "latitude": round(lat + 0.008, 4),
            "longitude": round(lng + 0.011, 4),
            "rating": 4.3,
            "estimated_visit_minutes": 60,
            "estimated_cost": 80.0,
            "image_url": "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": f"demo_{slug}_lake",
            "name": f"{destination} Lakeside Park",
            "category": "attraction",
            "tags": ["nature", "family", "sunset"],
            "address": f"Lakefront Promenade, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Evening promenade with boating and sunset views in {destination} (Demo Sample).",
            "latitude": round(lat - 0.012, 4),
            "longitude": round(lng - 0.018, 4),
            "rating": 4.4,
            "estimated_visit_minutes": 60,
            "estimated_cost": 200.0,
            "image_url": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": f"demo_{slug}_rest1",
            "name": f"{destination} Spice Kitchen",
            "category": "restaurant",
            "tags": ["local food", "family"],
            "address": f"MG Road, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Regional thalis, fresh filter coffee, and local specialties in {destination} (Demo Sample).",
            "latitude": round(lat + 0.004, 4),
            "longitude": round(lng - 0.005, 4),
            "rating": 4.4,
            "estimated_visit_minutes": 60,
            "estimated_cost": 450.0,
            "image_url": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": f"demo_{slug}_rest2",
            "name": f"{destination} Courtyard Cafe",
            "category": "restaurant",
            "tags": ["local food", "cafe", "breakfast"],
            "address": f"Station Rd, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Relaxed cafe ideal for breakfast and highway snacks in {destination} (Demo Sample).",
            "latitude": round(lat - 0.006, 4),
            "longitude": round(lng + 0.006, 4),
            "rating": 4.3,
            "estimated_visit_minutes": 45,
            "estimated_cost": 350.0,
            "image_url": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
        },
        {
            "place_id": f"demo_{slug}_hotel_mid",
            "name": f"{destination} Green Valley Inn",
            "category": "hotel",
            "tags": ["mid", "budget", "family"],
            "address": f"Bypass Rd, {destination}",
            "city": destination,
            "state": "India",
            "description": f"Comfortable mid-range stay with dedicated parking in {destination} (Demo Sample).",
            "latitude": round(lat + 0.009, 4),
            "longitude": round(lng - 0.009, 4),
            "rating": 4.3,
            "estimated_visit_minutes": 60,
            "estimated_cost": 2200.0,
            "price_level": "mid",
            "image_url": "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
        },
    ]


def _decode_polyline(encoded: str) -> List[CoordinatePoint]:
    """Decode a Google Maps encoded polyline string into lat/lng CoordinatePoints."""
    if not encoded:
        return []
    points: List[CoordinatePoint] = []
    index = 0
    lat = 0
    lng = 0
    length = len(encoded)
    while index < length:
        for is_lng in (False, True):
            shift = 0
            result = 0
            while index < length:
                b = ord(encoded[index]) - 63
                index += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lng:
                lng += delta
            else:
                lat += delta
        points.append(CoordinatePoint(lat=round(lat / 1e5, 6), lng=round(lng / 1e5, 6)))
    return points


def _format_duration_text(duration_minutes: int) -> str:
    hours = duration_minutes // 60
    mins = duration_minutes % 60
    return f"{hours} hr {mins} min" if hours else f"{mins} min"


class MapsProvider(ABC):
    @abstractmethod
    async def search_places(
        self,
        query: str,
        category: Optional[str] = None,
        limit: int = 10,
    ) -> List[PlaceItemSchema]:
        pass

    @abstractmethod
    async def nearby_search(
        self,
        latitude: float,
        longitude: float,
        radius_meters: int = 15000,
        category: Optional[str] = None,
        limit: int = 10,
    ) -> List[PlaceItemSchema]:
        pass

    @abstractmethod
    async def autocomplete(
        self,
        input_text: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
    ) -> List[PlaceAutocompletePrediction]:
        pass

    @abstractmethod
    async def get_place_details(self, place_id: str) -> Optional[PlaceItemSchema]:
        pass

    @abstractmethod
    async def compute_route(
        self,
        origin: str,
        destination: str,
        waypoints: Optional[List[str]] = None,
        travel_mode: str = "DRIVE",
        compute_alternatives: bool = True,
        transit_preference: Optional[str] = None,
    ) -> RouteResponse:
        pass


class DemoMapsProvider(MapsProvider):
    """Realistic offline demo maps provider using verified coordinates and clearly labeled sample places."""

    def _to_schema(self, item: Dict[str, Any]) -> PlaceItemSchema:
        return PlaceItemSchema(
            place_id=item["place_id"],
            name=item["name"],
            category=item["category"],
            address=item.get("address"),
            city=item.get("city"),
            state=item.get("state"),
            description=item.get("description"),
            latitude=item["latitude"],
            longitude=item["longitude"],
            rating=item.get("rating"),
            estimated_visit_minutes=item.get("estimated_visit_minutes", 60),
            estimated_cost=item.get("estimated_cost", 0.0),
            price_level=item.get("price_level"),
            opening_hours="06:00 AM - 06:30 PM (Demo Sample)",
            image_url=item.get("image_url"),
            google_maps_uri=None,
            tags=item.get("tags", []),
            is_verified=False,
            data_source="demo",
        )

    def _get_dataset_for_query(self, query: str) -> List[Dict[str, Any]]:
        q = query.lower()
        for city_key, items in DEMO_PLACES_DB.items():
            if city_key in q:
                return items
        for city_key, (lat, lng) in CITY_COORDS.items():
            if city_key in q:
                return _generate_fallback_places(city_key.title(), lat, lng)
        all_items = [item for items in DEMO_PLACES_DB.values() for item in items]
        matched = [
            item for item in all_items
            if q in item["name"].lower()
            or q in item["description"].lower()
            or q in item["city"].lower()
            or any(q in t for t in item["tags"])
        ]
        if matched:
            return matched
        lat, lng = _resolve_city_coords(query)
        return _generate_fallback_places(query.strip().title() or "Destination", lat, lng)

    async def search_places(
        self,
        query: str,
        category: Optional[str] = None,
        limit: int = 10,
    ) -> List[PlaceItemSchema]:
        dataset = self._get_dataset_for_query(query)
        if category and category.lower() != "all":
            cat_l = category.lower()
            filtered = [p for p in dataset if p["category"].lower() == cat_l or cat_l in p.get("tags", [])]
            if filtered:
                dataset = filtered
        return [self._to_schema(item) for item in dataset[:limit]]

    async def nearby_search(
        self,
        latitude: float,
        longitude: float,
        radius_meters: int = 15000,
        category: Optional[str] = None,
        limit: int = 10,
    ) -> List[PlaceItemSchema]:
        radius_km = max(radius_meters / 1000.0, 5.0)
        all_items = [item for items in DEMO_PLACES_DB.values() for item in items]
        nearby = []
        for item in all_items:
            dist = _haversine_km(latitude, longitude, item["latitude"], item["longitude"])
            if dist <= max(radius_km, 45.0):
                if category and category.lower() != "all":
                    if item["category"].lower() != category.lower() and category.lower() not in item.get("tags", []):
                        continue
                nearby.append((dist, item))
        nearby.sort(key=lambda x: x[0])
        if nearby:
            return [self._to_schema(item) for _, item in nearby[:limit]]
        fallback = _generate_fallback_places("Nearby Area", latitude, longitude)
        if category and category.lower() != "all":
            filtered = [p for p in fallback if p["category"].lower() == category.lower()]
            if filtered:
                fallback = filtered
        return [self._to_schema(item) for item in fallback[:limit]]

    async def autocomplete(
        self,
        input_text: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
    ) -> List[PlaceAutocompletePrediction]:
        q = input_text.strip().lower()
        if not q:
            return []
        predictions: List[PlaceAutocompletePrediction] = []
        seen = set()

        for city in sorted(CITY_COORDS.keys()):
            if q in city and city.title() not in seen:
                seen.add(city.title())
                predictions.append(
                    PlaceAutocompletePrediction(
                        place_id=f"demo_city_{city}",
                        text=f"{city.title()}, India",
                        main_text=city.title(),
                        secondary_text="India (Demo City)",
                        types=["locality"],
                        data_source="demo",
                    )
                )

        for items in DEMO_PLACES_DB.values():
            for item in items:
                if q in item["name"].lower() and item["name"] not in seen:
                    seen.add(item["name"])
                    predictions.append(
                        PlaceAutocompletePrediction(
                            place_id=item["place_id"],
                            text=f"{item['name']}, {item['city']}",
                            main_text=item["name"],
                            secondary_text=item.get("address") or item.get("city"),
                            types=[item["category"]],
                            data_source="demo",
                        )
                    )
        return predictions[:6]

    async def get_place_details(self, place_id: str) -> Optional[PlaceItemSchema]:
        for items in DEMO_PLACES_DB.values():
            for item in items:
                if item["place_id"] == place_id:
                    return self._to_schema(item)
        return None

    async def compute_route(
        self,
        origin: str,
        destination: str,
        waypoints: Optional[List[str]] = None,
        travel_mode: str = "DRIVE",
        compute_alternatives: bool = True,
        transit_preference: Optional[str] = None,
    ) -> RouteResponse:
        if travel_mode == "FLIGHT":
            o_lat, o_lng = _resolve_city_coords(origin)
            d_lat, d_lng = _resolve_city_coords(destination)
            air_km = round(max(_haversine_km(o_lat, o_lng, d_lat, d_lng), 40.0), 1)
            flight_mins = max(int(round((air_km / 650.0) * 60.0 + 45.0)), 60)
            arc_pts = [
                CoordinatePoint(
                    lat=round(o_lat + (d_lat - o_lat) * (i / 10) + math.sin((i / 10) * math.pi) * 0.45, 5),
                    lng=round(o_lng + (d_lng - o_lng) * (i / 10), 5),
                )
                for i in range(11)
            ]
            return RouteResponse(
                origin=origin,
                destination=destination,
                origin_coords=CoordinatePoint(lat=o_lat, lng=o_lng),
                destination_coords=CoordinatePoint(lat=d_lat, lng=d_lng),
                distance_km=air_km,
                duration_minutes=flight_mins,
                duration_text=_format_duration_text(flight_mins),
                polyline_points=arc_pts,
                legs=[
                    RouteLeg(
                        start_address=f"{origin} (Air Corridor)",
                        end_address=f"{destination} (Air Corridor)",
                        distance_km=air_km,
                        duration_minutes=flight_mins,
                    )
                ],
                alternative_routes=[],
                warnings=[
                    "FLIGHT CORRIDOR ESTIMATE: Great-circle air distance shown (not a road route). Live flight schedules/fares are not connected; verify airline availability."
                ],
                mode="demo",
                data_source="demo",
                is_traffic_estimate=False,
                raw_metadata={"method": "aerial_great_circle", "transit_preference": transit_preference},
            )

        stops = [origin] + [w for w in (waypoints or []) if w.strip()] + [destination]
        stop_coords = [_resolve_city_coords(s) for s in stops]
        speed_map = {
            "DRIVE": 52.0,
            "TWO_WHEELER": 42.0,
            "TRANSIT": 54.0 if transit_preference == "TRAIN" else 44.0,
            "BICYCLE": 16.0,
            "WALK": 4.8,
        }
        speed_kmh = speed_map.get(travel_mode, 50.0)

        legs: List[RouteLeg] = []
        polyline_points: List[CoordinatePoint] = []
        total_km = 0.0
        total_mins = 0

        for idx in range(len(stops) - 1):
            lat1, lng1 = stop_coords[idx]
            lat2, lng2 = stop_coords[idx + 1]
            straight_km = _haversine_km(lat1, lng1, lat2, lng2)
            leg_km = round(max(straight_km * (1.32 if straight_km > 20 else 1.25), 4.0), 1)
            leg_mins = max(int(round((leg_km / speed_kmh) * 60)), 5)
            total_km += leg_km
            total_mins += leg_mins
            legs.append(
                RouteLeg(
                    start_address=stops[idx],
                    end_address=stops[idx + 1],
                    distance_km=leg_km,
                    duration_minutes=leg_mins,
                )
            )
            seg_steps = 6
            for s in range(seg_steps + 1):
                if idx > 0 and s == 0:
                    continue
                t = s / seg_steps
                curve = math.sin(t * math.pi) * 0.04
                polyline_points.append(
                    CoordinatePoint(
                        lat=round(lat1 + (lat2 - lat1) * t + curve, 5),
                        lng=round(lng1 + (lng2 - lng1) * t - curve * 0.6, 5),
                    )
                )

        total_km = round(total_km, 1)
        duration_text = _format_duration_text(total_mins)

        alternatives: List[AlternativeRoute] = []
        if compute_alternatives and not waypoints:
            alt_km = round(total_km * 1.09, 1)
            alt_mins = int(round(total_mins * 1.12))
            o_lat, o_lng = stop_coords[0]
            d_lat, d_lng = stop_coords[-1]
            alt_pts = [
                CoordinatePoint(
                    lat=round(o_lat + (d_lat - o_lat) * (i / 6) - math.sin((i / 6) * math.pi) * 0.1, 5),
                    lng=round(o_lng + (d_lng - o_lng) * (i / 6) + math.sin((i / 6) * math.pi) * 0.08, 5),
                )
                for i in range(7)
            ]
            alternatives.append(
                AlternativeRoute(
                    label="Scenic Highway Alternate (Demo)",
                    distance_km=alt_km,
                    duration_minutes=alt_mins,
                    duration_text=_format_duration_text(alt_mins),
                    polyline_points=alt_pts,
                )
            )

        warnings_list = [
            "DEMO MODE: Route calculated from geographic coordinates; configure GOOGLE_MAPS_SERVER_API_KEY for live Google Routes API traffic estimates."
        ]
        if travel_mode == "TRANSIT":
            t_lbl = transit_preference.lower() if transit_preference else "transit"
            warnings_list = [
                f"TRANSIT ESTIMATE ({t_lbl.upper()}): Corridor distance estimate shown. Live {t_lbl} schedules, seat availability, and ticket fares are not available in demo mode."
            ]

        return RouteResponse(
            origin=origin,
            destination=destination,
            origin_coords=CoordinatePoint(lat=stop_coords[0][0], lng=stop_coords[0][1]),
            destination_coords=CoordinatePoint(lat=stop_coords[-1][0], lng=stop_coords[-1][1]),
            distance_km=total_km,
            duration_minutes=total_mins,
            duration_text=duration_text,
            polyline_points=polyline_points,
            legs=legs,
            alternative_routes=alternatives,
            warnings=warnings_list,
            mode="demo",
            data_source="demo",
            is_traffic_estimate=True,
            raw_metadata={"method": "haversine_road_estimate"},
        )


class LiveGoogleMapsProvider(MapsProvider):
    """Live Google Maps Platform provider using Places API (New), Routes API v2, and Geocoding API."""

    PLACES_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
    PLACES_NEARBY_URL = "https://places.googleapis.com/v1/places:searchNearby"
    PLACES_AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete"
    PLACES_BASE_URL = "https://places.googleapis.com/v1/places"
    ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes"
    GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"

    PLACE_FIELD_MASK = (
        "places.id,places.displayName,places.formattedAddress,"
        "places.location,places.rating,places.userRatingCount,"
        "places.types,places.editorialSummary,places.regularOpeningHours,"
        "places.photos,places.googleMapsUri"
    )

    def __init__(self, api_key: str):
        self.api_key = api_key
        self._demo = DemoMapsProvider()

    def _parse_place(self, p: Dict[str, Any], category_hint: Optional[str] = None) -> PlaceItemSchema:
        loc = p.get("location", {})
        types = p.get("types", [])
        inferred_cat = category_hint if (category_hint and category_hint != "all") else (
            "restaurant" if any("restaurant" in t or "food" in t or "cafe" in t for t in types)
            else "hotel" if any("lodging" in t or "hotel" in t for t in types)
            else "attraction"
        )
        hours_desc = None
        if p.get("regularOpeningHours", {}).get("weekdayDescriptions"):
            hours_desc = "; ".join(p["regularOpeningHours"]["weekdayDescriptions"][:2])

        photo_url = None
        photos = p.get("photos", [])
        if photos and isinstance(photos, list) and photos[0].get("name"):
            # Safe server-side photo proxy route so GOOGLE_MAPS_SERVER_API_KEY is never sent to browser
            photo_url = f"/api/places/photo?name={quote(photos[0]['name'], safe='')}&max_width=800"

        return PlaceItemSchema(
            place_id=p.get("id", ""),
            name=p.get("displayName", {}).get("text", "Unknown Place"),
            category=inferred_cat,
            address=p.get("formattedAddress"),
            description=p.get("editorialSummary", {}).get("text"),
            latitude=float(loc.get("latitude", 0.0)),
            longitude=float(loc.get("longitude", 0.0)),
            rating=p.get("rating"),
            user_ratings_total=p.get("userRatingCount"),
            opening_hours=hours_desc,
            image_url=photo_url,
            google_maps_uri=p.get("googleMapsUri"),
            tags=types[:5],
            is_verified=True,
            data_source="live_google_maps",
        )

    async def search_places(
        self,
        query: str,
        category: Optional[str] = None,
        limit: int = 10,
    ) -> List[PlaceItemSchema]:
        text_query = f"{category} in {query}" if category and category.lower() != "all" else query
        cache_key = (text_query.lower().strip(), (category or "all").lower(), min(limit, 20))
        cached = _PLACES_SEARCH_CACHE.get(cache_key)
        if cached and (time.time() - cached[0]) < 300.0:
            return list(cached[1])

        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": self.PLACE_FIELD_MASK,
        }
        payload = {"textQuery": text_query, "maxResultCount": min(limit, 20)}
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(self.PLACES_SEARCH_URL, headers=headers, json=payload)
                resp.raise_for_status()
                data = resp.json()
            results = [self._parse_place(p, category) for p in data.get("places", [])]
            _PLACES_SEARCH_CACHE[cache_key] = (time.time(), results)
            return results
        except (httpx.HTTPStatusError, httpx.RequestError) as exc:
            logger.warning("Live Places search fallback for '%s' (%s); returning DemoMapsProvider dataset.", text_query, exc)
            return await self._demo.search_places(query=query, category=category, limit=limit)

    async def nearby_search(
        self,
        latitude: float,
        longitude: float,
        radius_meters: int = 15000,
        category: Optional[str] = None,
        limit: int = 10,
    ) -> List[PlaceItemSchema]:
        type_map = {
            "attraction": ["tourist_attraction", "park", "museum"],
            "restaurant": ["restaurant", "cafe"],
            "hotel": ["hotel", "lodging"],
        }
        included_types = type_map.get((category or "").lower(), ["tourist_attraction", "restaurant", "hotel"])
        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": self.PLACE_FIELD_MASK,
        }
        payload = {
            "includedTypes": included_types,
            "maxResultCount": min(limit, 20),
            "locationRestriction": {
                "circle": {
                    "center": {"latitude": latitude, "longitude": longitude},
                    "radius": float(min(max(radius_meters, 500), 50000)),
                }
            },
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(self.PLACES_NEARBY_URL, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        return [self._parse_place(p, category) for p in data.get("places", [])]

    async def autocomplete(
        self,
        input_text: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
    ) -> List[PlaceAutocompletePrediction]:
        if not input_text.strip():
            return []
        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
        }
        payload: Dict[str, Any] = {"input": input_text}
        if latitude is not None and longitude is not None:
            payload["locationBias"] = {
                "circle": {
                    "center": {"latitude": latitude, "longitude": longitude},
                    "radius": 50000.0,
                }
            }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(self.PLACES_AUTOCOMPLETE_URL, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        preds: List[PlaceAutocompletePrediction] = []
        for s in data.get("suggestions", []):
            pp = s.get("placePrediction")
            if not pp:
                continue
            sf = pp.get("structuredFormat", {})
            preds.append(
                PlaceAutocompletePrediction(
                    place_id=pp.get("placeId", ""),
                    text=pp.get("text", {}).get("text", ""),
                    main_text=sf.get("mainText", {}).get("text", pp.get("text", {}).get("text", "")),
                    secondary_text=sf.get("secondaryText", {}).get("text"),
                    types=pp.get("types", [])[:4],
                    data_source="live_google_maps",
                )
            )
        return preds[:6]

    async def get_place_details(self, place_id: str) -> Optional[PlaceItemSchema]:
        headers = {
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": (
                "id,displayName,formattedAddress,location,rating,"
                "userRatingCount,types,editorialSummary,regularOpeningHours,"
                "photos,googleMapsUri"
            ),
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(f"{self.PLACES_BASE_URL}/{place_id}", headers=headers)
            if resp.status_code == 404:
                return None
            resp.raise_for_status()
            p = resp.json()

        return self._parse_place(p)

    async def fetch_photo_bytes(self, photo_name: str, max_width: int = 800) -> Tuple[bytes, str]:
        """Fetch Places API (New) photo media server-side without exposing server key."""
        url = f"https://places.googleapis.com/v1/{photo_name}/media"
        params = {"maxWidthPx": min(max(max_width, 200), 1600), "key": self.api_key}
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            content_type = resp.headers.get("content-type", "image/jpeg")
            return resp.content, content_type

    async def _geocode(self, address: str) -> CoordinatePoint:
        key = address.strip().lower()
        cached = _GEOCODE_CACHE.get(key)
        if cached and (time.time() - cached[0]) < 600.0:
            return cached[1]
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(self.GEOCODE_URL, params={"address": address, "key": self.api_key})
                resp.raise_for_status()
                data = resp.json()
            results = data.get("results", [])
            if not results:
                lat, lng = _resolve_city_coords(address)
                pt = CoordinatePoint(lat=lat, lng=lng)
                _GEOCODE_CACHE[key] = (time.time(), pt)
                return pt
            loc = results[0]["geometry"]["location"]
            pt = CoordinatePoint(lat=float(loc["lat"]), lng=float(loc["lng"]))
            _GEOCODE_CACHE[key] = (time.time(), pt)
            return pt
        except (httpx.HTTPStatusError, httpx.RequestError) as exc:
            logger.warning("Live Geocoding fallback for '%s' (%s); using local coordinate index.", address, exc)
            lat, lng = _resolve_city_coords(address)
            return CoordinatePoint(lat=lat, lng=lng)

    async def compute_route(
        self,
        origin: str,
        destination: str,
        waypoints: Optional[List[str]] = None,
        travel_mode: str = "DRIVE",
        compute_alternatives: bool = True,
        transit_preference: Optional[str] = None,
    ) -> RouteResponse:
        # Handle FLIGHT cleanly without misleadingly returning a driving route as a flight
        if travel_mode == "FLIGHT":
            o_coords = await self._geocode(origin)
            d_coords = await self._geocode(destination)
            air_km = round(max(_haversine_km(o_coords.lat, o_coords.lng, d_coords.lat, d_coords.lng), 40.0), 1)
            flight_mins = max(int(round((air_km / 650.0) * 60.0 + 45.0)), 60)
            arc_pts = [
                CoordinatePoint(
                    lat=round(o_coords.lat + (d_coords.lat - o_coords.lat) * (i / 10) + math.sin((i / 10) * math.pi) * 0.45, 5),
                    lng=round(o_coords.lng + (d_coords.lng - o_coords.lng) * (i / 10), 5),
                )
                for i in range(11)
            ]
            return RouteResponse(
                origin=origin,
                destination=destination,
                origin_coords=o_coords,
                destination_coords=d_coords,
                distance_km=air_km,
                duration_minutes=flight_mins,
                duration_text=_format_duration_text(flight_mins),
                polyline_points=arc_pts,
                legs=[
                    RouteLeg(
                        start_address=f"{origin} (Air Corridor)",
                        end_address=f"{destination} (Air Corridor)",
                        distance_km=air_km,
                        duration_minutes=flight_mins,
                    )
                ],
                alternative_routes=[],
                warnings=[
                    "FLIGHT ESTIMATE: Aerial great-circle distance shown from verified geocoded coordinates. No live flight schedule or ticket pricing API is connected; verify flights directly."
                ],
                mode="live",
                data_source="live_google_maps",
                is_traffic_estimate=False,
                raw_metadata={"method": "geocoded_aerial_great_circle"},
            )

        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": (
                "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,"
                "routes.routeLabels,routes.legs.distanceMeters,routes.legs.duration"
            ),
        }
        clean_waypoints = [w.strip() for w in (waypoints or []) if w.strip()]
        payload: Dict[str, Any] = {
            "origin": {"address": origin},
            "destination": {"address": destination},
            "travelMode": travel_mode,
        }
        if travel_mode == "DRIVE":
            payload["routingPreference"] = "TRAFFIC_AWARE"
        elif travel_mode == "TRANSIT":
            if transit_preference == "TRAIN":
                payload["transitPreferences"] = {"allowedTravelModes": ["TRAIN", "RAIL", "SUBWAY"]}
            elif transit_preference == "BUS":
                payload["transitPreferences"] = {"allowedTravelModes": ["BUS"]}

        # Google Routes API forbids intermediates for TRANSIT and computeAlternativeRoutes with intermediates
        if clean_waypoints and travel_mode != "TRANSIT":
            payload["intermediates"] = [{"address": wp} for wp in clean_waypoints]
        elif compute_alternatives and travel_mode in ("DRIVE", "TWO_WHEELER"):
            payload["computeAlternativeRoutes"] = True

        routes: List[Dict[str, Any]] = []
        route_api_error: Optional[str] = None
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(self.ROUTES_URL, headers=headers, json=payload)
                resp.raise_for_status()
                data = resp.json()
            routes = data.get("routes", [])
        except httpx.HTTPStatusError as exc:
            route_api_error = f"Routes API HTTP {exc.response.status_code}"

        # Honest fallback when TRANSIT / WALK / BICYCLE is unsupported along an intercity corridor
        if not routes:
            if travel_mode in ("TRANSIT", "BICYCLE", "WALK"):
                o_coords = await self._geocode(origin)
                d_coords = await self._geocode(destination)
                straight_km = _haversine_km(o_coords.lat, o_coords.lng, d_coords.lat, d_coords.lng)
                est_km = round(max(straight_km * 1.28, 5.0), 1)
                spd = 52.0 if transit_preference == "TRAIN" else 42.0 if travel_mode == "TRANSIT" else 16.0 if travel_mode == "BICYCLE" else 4.8
                est_mins = max(int(round((est_km / spd) * 60.0)), 10)
                pts = [
                    CoordinatePoint(
                        lat=round(o_coords.lat + (d_coords.lat - o_coords.lat) * (i / 6), 5),
                        lng=round(o_coords.lng + (d_coords.lng - o_coords.lng) * (i / 6), 5),
                    )
                    for i in range(7)
                ]
                mode_label = (
                    f"{transit_preference.lower()} transit"
                    if transit_preference
                    else travel_mode.lower()
                )
                return RouteResponse(
                    origin=origin,
                    destination=destination,
                    origin_coords=o_coords,
                    destination_coords=d_coords,
                    distance_km=est_km,
                    duration_minutes=est_mins,
                    duration_text=_format_duration_text(est_mins),
                    polyline_points=pts,
                    legs=[
                        RouteLeg(
                            start_address=origin,
                            end_address=destination,
                            distance_km=est_km,
                            duration_minutes=est_mins,
                        )
                    ],
                    alternative_routes=[],
                    warnings=[
                        f"Google Routes API returned no live {mode_label} route between {origin} and {destination}"
                        + (f" ({route_api_error})" if route_api_error else "")
                        + ". Showing corridor estimate only — timetables/schedules are not fabricated."
                    ],
                    mode="live",
                    data_source="live_google_maps",
                    is_traffic_estimate=False,
                    raw_metadata={"fallback_corridor": True, "requested_mode": travel_mode},
                )
            raise ValueError(f"Google Routes API returned no routes between {origin} and {destination}.")

        primary = routes[0]
        distance_km = round(primary.get("distanceMeters", 0) / 1000.0, 1)
        dur_str = str(primary.get("duration", "0s")).rstrip("s")
        duration_minutes = max(int(round(float(dur_str) / 60.0)), 1)
        duration_text = _format_duration_text(duration_minutes)

        encoded = primary.get("polyline", {}).get("encodedPolyline")
        decoded_pts = _decode_polyline(encoded) if encoded else []

        stops = [origin] + clean_waypoints + [destination]
        legs: List[RouteLeg] = []
        raw_legs = primary.get("legs", [])
        for idx, leg in enumerate(raw_legs):
            s_addr = stops[idx] if idx < len(stops) else origin
            e_addr = stops[idx + 1] if idx + 1 < len(stops) else destination
            leg_km = round(leg.get("distanceMeters", 0) / 1000.0, 1)
            leg_dur_s = str(leg.get("duration", "0s")).rstrip("s")
            leg_mins = max(int(round(float(leg_dur_s) / 60.0)), 1)
            legs.append(
                RouteLeg(
                    start_address=s_addr,
                    end_address=e_addr,
                    distance_km=leg_km,
                    duration_minutes=leg_mins,
                )
            )
        if not legs:
            legs.append(
                RouteLeg(
                    start_address=origin,
                    end_address=destination,
                    distance_km=distance_km,
                    duration_minutes=duration_minutes,
                )
            )

        alternatives: List[AlternativeRoute] = []
        for idx, alt in enumerate(routes[1:], start=1):
            alt_km = round(alt.get("distanceMeters", 0) / 1000.0, 1)
            alt_dur_s = str(alt.get("duration", "0s")).rstrip("s")
            alt_mins = max(int(round(float(alt_dur_s) / 60.0)), 1)
            alt_enc = alt.get("polyline", {}).get("encodedPolyline")
            labels = alt.get("routeLabels", [])
            label = labels[0].replace("_", " ").title() if labels else f"Alternate Route {idx}"
            alternatives.append(
                AlternativeRoute(
                    label=label,
                    distance_km=alt_km,
                    duration_minutes=alt_mins,
                    duration_text=_format_duration_text(alt_mins),
                    encoded_polyline=alt_enc,
                    polyline_points=_decode_polyline(alt_enc) if alt_enc else [],
                )
            )

        o_coords = decoded_pts[0] if decoded_pts else await self._geocode(origin)
        d_coords = decoded_pts[-1] if decoded_pts else await self._geocode(destination)

        return RouteResponse(
            origin=origin,
            destination=destination,
            origin_coords=o_coords,
            destination_coords=d_coords,
            distance_km=distance_km,
            duration_minutes=duration_minutes,
            duration_text=duration_text,
            encoded_polyline=encoded,
            polyline_points=decoded_pts or [o_coords, d_coords],
            legs=legs,
            alternative_routes=alternatives,
            warnings=[
                "Live Google Routes API traffic-aware estimate; actual travel duration depends on live road conditions."
            ],
            mode="live",
            data_source="live_google_maps",
            is_traffic_estimate=True,
        )


def get_maps_provider() -> MapsProvider:
    settings = get_settings()
    if settings.is_maps_live:
        return LiveGoogleMapsProvider(api_key=settings.effective_maps_server_key)
    return DemoMapsProvider()
