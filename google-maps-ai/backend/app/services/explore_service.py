from typing import List, Optional
from app.schemas.places import ExploreDestinationSchema

# Editorial sample catalog of popular Indian road trip destinations.
# Explicitly marked content_type="editorial_sample" to distinguish from live Google Maps API data.
EXPLORE_DESTINATIONS: List[ExploreDestinationSchema] = [
    ExploreDestinationSchema(
        slug="coorg",
        name="Coorg (Kodagu)",
        state="Karnataka",
        short_description="Misty coffee estates, cascading waterfalls, and lush Western Ghats viewpoints ideal for scenic weekend drives.",
        image_url="https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?auto=format&fit=crop&w=1000&q=80",
        latitude=12.3375,
        longitude=75.8069,
        ideal_days=3,
        estimated_budget_from_bengaluru=10000.0,
        popular_attractions=["Abbey Falls", "Raja's Seat", "Dubare Elephant Camp", "Mandalpatti Viewpoint", "Talacauvery"],
        suitable_interests=["Waterfalls", "Nature", "Coffee Estates", "Adventure", "Local Food"],
        filters=["Nature", "Mountains", "Adventure", "Weekend trips", "Family trips"],
        best_season="October to March",
    ),
    ExploreDestinationSchema(
        slug="ooty",
        name="Ooty (Udhagamandalam)",
        state="Tamil Nadu",
        short_description="Classic Nilgiri hill station featuring hairpin mountain roads, tea gardens, heritage rail, and cool lakes.",
        image_url="https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1000&q=80",
        latitude=11.4102,
        longitude=76.6950,
        ideal_days=4,
        estimated_budget_from_bengaluru=15000.0,
        popular_attractions=["Doddabetta Peak", "Ooty Botanical Gardens", "Pykara Waterfalls", "Emerald Lake", "Tea Factory"],
        suitable_interests=["Mountains", "Nature", "Waterfalls", "Sightseeing", "Family"],
        filters=["Mountains", "Nature", "Family trips", "Weekend trips"],
        best_season="October to June",
    ),
    ExploreDestinationSchema(
        slug="mysuru",
        name="Mysuru",
        state="Karnataka",
        short_description="Royal heritage city celebrated for grand palaces, Chamundi Hills, silk markets, and iconic filter coffee.",
        image_url="https://images.unsplash.com/photo-1600100397608-f010f423b971?auto=format&fit=crop&w=1000&q=80",
        latitude=12.2958,
        longitude=76.6394,
        ideal_days=2,
        estimated_budget_from_bengaluru=6500.0,
        popular_attractions=["Mysore Palace", "Chamundi Hills", "Brindavan Gardens", "St. Philomena's Cathedral", "Devaraja Market"],
        suitable_interests=["Historical", "Culture", "Local Food", "Family", "Budget"],
        filters=["Historical places", "Family trips", "Budget travel", "Weekend trips"],
        best_season="September to March",
    ),
    ExploreDestinationSchema(
        slug="goa",
        name="Goa",
        state="Goa",
        short_description="Sun-soaked Arabian Sea coastline blending vibrant beaches, Portuguese forts, spice plantations, and coastal cuisine.",
        image_url="https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=80",
        latitude=15.2993,
        longitude=74.1240,
        ideal_days=4,
        estimated_budget_from_bengaluru=18000.0,
        popular_attractions=["Baga & Calangute Beach", "Fort Aguada", "Dudhsagar Falls", "Palolem Beach", "Fontainhas Latin Quarter"],
        suitable_interests=["Beaches", "Adventure", "Nightlife", "Local Food", "Waterfalls"],
        filters=["Beaches", "Adventure", "Historical places", "Weekend trips"],
        best_season="November to February",
    ),
    ExploreDestinationSchema(
        slug="munnar",
        name="Munnar",
        state="Kerala",
        short_description="Rolling emerald tea plantations, misty valleys, shola forests, and Eravikulam wildlife viewpoints.",
        image_url="https://images.unsplash.com/photo-1593693411515-c20261bcad6e?auto=format&fit=crop&w=1000&q=80",
        latitude=10.0889,
        longitude=77.0595,
        ideal_days=3,
        estimated_budget_from_bengaluru=14000.0,
        popular_attractions=["Eravikulam National Park", "Top Station", "Mattupetty Dam", "Attukad Waterfalls", "Tea Museum"],
        suitable_interests=["Mountains", "Nature", "Waterfalls", "Photography", "Tea Trails"],
        filters=["Mountains", "Nature", "Family trips", "Weekend trips"],
        best_season="September to May",
    ),
    ExploreDestinationSchema(
        slug="wayanad",
        name="Wayanad",
        state="Kerala",
        short_description="Forested highlands with ancient Edakkal caves, spice estates, wildlife sanctuaries, and scenic misty waterfalls.",
        image_url="https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=80",
        latitude=11.6854,
        longitude=76.1320,
        ideal_days=3,
        estimated_budget_from_bengaluru=11000.0,
        popular_attractions=["Edakkal Caves", "Soochipara Falls", "Banasura Sagar Dam", "Chembra Peak", "Pookode Lake"],
        suitable_interests=["Adventure", "Nature", "Waterfalls", "Trekking", "Wildlife"],
        filters=["Adventure", "Nature", "Mountains", "Budget travel", "Weekend trips"],
        best_season="October to May",
    ),
    ExploreDestinationSchema(
        slug="chikmagalur",
        name="Chikmagalur",
        state="Karnataka",
        short_description="Birthplace of Indian coffee featuring Mullayanagiri peak, winding ghat drives, and secluded waterfalls.",
        image_url="https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1000&q=80",
        latitude=13.3161,
        longitude=75.7720,
        ideal_days=2,
        estimated_budget_from_bengaluru=8500.0,
        popular_attractions=["Mullayanagiri Peak", "Hebbe Falls", "Baba Budangiri", "Kudremukh", "Coffee Museum"],
        suitable_interests=["Mountains", "Coffee", "Adventure", "Waterfalls", "Nature"],
        filters=["Mountains", "Nature", "Adventure", "Budget travel", "Weekend trips"],
        best_season="September to March",
    ),
    ExploreDestinationSchema(
        slug="hampi",
        name="Hampi",
        state="Karnataka",
        short_description="UNESCO World Heritage boulder-strewn Vijayanagara ruins, riverside temples, and dramatic sunset ridges.",
        image_url="https://images.unsplash.com/photo-1600100397852-9bc8a6a19a2d?auto=format&fit=crop&w=1000&q=80",
        latitude=15.3350,
        longitude=76.4600,
        ideal_days=3,
        estimated_budget_from_bengaluru=9500.0,
        popular_attractions=["Virupaksha Temple", "Vittala Temple & Stone Chariot", "Matanga Hill", "Lotus Mahal", "Tungabhadra Coracle Ride"],
        suitable_interests=["Historical", "Architecture", "Photography", "Budget", "Culture"],
        filters=["Historical places", "Budget travel", "Adventure", "Weekend trips"],
        best_season="October to February",
    ),
    ExploreDestinationSchema(
        slug="kodaikanal",
        name="Kodaikanal",
        state="Tamil Nadu",
        short_description="Serene princess of hill stations offering pine forests, misty cliffs, star-shaped lake, and homemade chocolates.",
        image_url="https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=1000&q=80",
        latitude=10.2381,
        longitude=77.4892,
        ideal_days=3,
        estimated_budget_from_bengaluru=13500.0,
        popular_attractions=["Kodaikanal Lake", "Coaker's Walk", "Pillar Rocks", "Guna Caves", "Silver Cascade Falls"],
        suitable_interests=["Mountains", "Nature", "Waterfalls", "Family", "Relaxation"],
        filters=["Mountains", "Nature", "Family trips", "Weekend trips"],
        best_season="September to May",
    ),
    ExploreDestinationSchema(
        slug="gokarna",
        name="Gokarna",
        state="Karnataka",
        short_description="Laid-back coastal temple town famous for scenic cliff-side beach treks, golden coves, and calm sunsets.",
        image_url="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80",
        latitude=14.5479,
        longitude=74.3188,
        ideal_days=3,
        estimated_budget_from_bengaluru=9000.0,
        popular_attractions=["Om Beach", "Kudle Beach", "Half Moon Beach", "Mahabaleshwar Temple", "Mirjan Fort"],
        suitable_interests=["Beaches", "Trekking", "Budget", "Adventure", "Local Food"],
        filters=["Beaches", "Budget travel", "Adventure", "Weekend trips"],
        best_season="October to March",
    ),
]


def list_explore_destinations(
    filter_tag: Optional[str] = None,
    query: Optional[str] = None,
) -> List[ExploreDestinationSchema]:
    results = EXPLORE_DESTINATIONS
    if filter_tag and filter_tag.lower() != "all":
        tag_lower = filter_tag.strip().lower()
        results = [
            d for d in results
            if any(f.lower() == tag_lower for f in d.filters)
            or any(i.lower() == tag_lower for i in d.suitable_interests)
        ]
    if query and query.strip():
        q = query.strip().lower()
        results = [
            d for d in results
            if q in d.name.lower()
            or q in d.state.lower()
            or q in d.short_description.lower()
            or any(q in a.lower() for a in d.popular_attractions)
        ]
    return results
