def _register_and_login(client, email: str, full_name: str = "Test Traveler"):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": full_name,
            "home_city": "Bengaluru",
        },
    )
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_demo_mode(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["demo_mode"] is True
    assert data["mode"] == "demo"


def test_auth_flow_and_profile_update(client):
    headers = _register_and_login(client, "alice@example.com", "Alice Rao")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    upd = client.put(
        "/api/auth/profile",
        headers=headers,
        json={"full_name": "Alice K. Rao", "home_city": "Mysuru", "bio": "Road trip lover"},
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Alice K. Rao"
    assert upd.json()["profile"]["home_city"] == "Mysuru"

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert good_login.status_code == 200
    assert "access_token" in good_login.json()

    logout = client.post("/api/auth/logout", headers=headers)
    assert logout.status_code == 200


def test_ai_planner_chat_and_refinement(client):
    headers = _register_and_login(client, "planner@example.com", "Planner User")

    # Vague prompt asks follow-up clarification
    vague = client.post("/api/ai/chat", headers=headers, json={"message": "hello plan a trip"})
    assert vague.status_code == 200
    assert vague.json()["needs_clarification"] is True

    # Full natural language prompt
    prompt = (
        "Plan a 3-day road trip from Bengaluru to Coorg for 2 people. "
        "My total budget is ₹10,000. I enjoy waterfalls, mountains, nature, adventure, and local food."
    )
    res = client.post("/api/ai/chat", headers=headers, json={"message": prompt})
    assert res.status_code == 200
    body = res.json()
    assert body["needs_clarification"] is False
    assert body["mode"] == "demo"
    plan = body["trip_plan"]
    assert plan is not None
    assert plan["origin"] == "Bengaluru"
    assert plan["destination"] == "Coorg"
    assert plan["duration_days"] == 3
    assert plan["travelers"] == 2
    assert len(plan["days"]) == 3
    assert plan["budget_breakdown"]["is_estimate"] is True
    conv_id = body["conversation_id"]
    assert conv_id is not None

    # Conversational refinement preserving context
    refine = client.post(
        "/api/ai/refine-itinerary",
        headers=headers,
        json={
            "instruction": "Change the trip to 2 days and reduce budget",
            "current_plan": plan,
            "conversation_id": conv_id,
        },
    )
    assert refine.status_code == 200
    refined_plan = refine.json()["trip_plan"]
    assert refined_plan["duration_days"] == 2
    assert refined_plan["destination"] == "Coorg"

    # Check conversation persistence
    convs = client.get("/api/ai/conversations", headers=headers)
    assert convs.status_code == 200
    assert len(convs.json()) >= 1


def test_trips_crud_and_ownership_isolation(client):
    user1_headers = _register_and_login(client, "owner1@example.com", "Owner One")
    user2_headers = _register_and_login(client, "owner2@example.com", "Owner Two")

    gen = client.post(
        "/api/ai/generate-itinerary",
        headers=user1_headers,
        json={
            "structured": {
                "origin": "Bengaluru",
                "destination": "Ooty",
                "duration_days": 4,
                "travelers": 3,
                "budget": 15000,
                "interests": ["Nature", "Waterfalls", "Mountains"],
            }
        },
    )
    assert gen.status_code == 200
    plan = gen.json()["trip_plan"]

    # Save trip
    create_res = client.post("/api/trips", headers=user1_headers, json=plan)
    assert create_res.status_code == 201, create_res.text
    trip_id = create_res.json()["id"]
    assert len(create_res.json()["days"]) == 4

    # User 2 cannot access, modify, or delete User 1's trip
    assert client.get(f"/api/trips/{trip_id}", headers=user2_headers).status_code == 403
    assert client.put(f"/api/trips/{trip_id}", headers=user2_headers, json={"title": "Hacked"}).status_code == 403
    assert client.delete(f"/api/trips/{trip_id}", headers=user2_headers).status_code == 403

    # Duplicate & complete & update
    dup = client.post(f"/api/trips/{trip_id}/duplicate", headers=user1_headers)
    assert dup.status_code == 201
    dup_id = dup.json()["id"]

    comp = client.patch(f"/api/trips/{trip_id}/complete", headers=user1_headers)
    assert comp.status_code == 200
    assert comp.json()["status"] == "completed"

    # Dashboard stats reflect saved trips
    dash = client.get("/api/dashboard/stats", headers=user1_headers)
    assert dash.status_code == 200
    assert dash.json()["total_trips"] == 2
    assert dash.json()["completed_trips"] == 1

    # Delete duplicate
    assert client.delete(f"/api/trips/{dup_id}", headers=user1_headers).status_code == 204


def test_places_maps_and_preferences(client):
    headers = _register_and_login(client, "places@example.com", "Places User")

    explore = client.get("/api/places/explore?filter=Nature")
    assert explore.status_code == 200
    assert len(explore.json()) >= 3
    assert explore.json()[0]["content_type"] == "editorial_sample"

    search = client.get("/api/places/search?query=Coorg&category=attraction")
    assert search.status_code == 200
    places = search.json()["results"]
    assert len(places) >= 2

    route = client.post(
        "/api/maps/routes",
        json={"origin": "Bengaluru", "destination": "Coorg", "travel_mode": "DRIVE"},
    )
    assert route.status_code == 200
    assert route.json()["distance_km"] > 100
    assert route.json()["mode"] == "demo"

    fav = client.post(
        "/api/places/favorites",
        headers=headers,
        json={
            "external_place_id": places[0]["place_id"],
            "name": places[0]["name"],
            "category": "attraction",
            "city": "Coorg",
            "latitude": places[0]["latitude"],
            "longitude": places[0]["longitude"],
        },
    )
    assert fav.status_code == 201
    fav_id = fav.json()["id"]

    favs = client.get("/api/places/favorites", headers=headers)
    assert favs.status_code == 200
    assert len(favs.json()) == 1

    assert client.delete(f"/api/places/favorites/{fav_id}", headers=headers).status_code == 204

    pref_upd = client.put(
        "/api/preferences",
        headers=headers,
        json={"preferred_budget": 20000, "favorite_activities": ["Waterfalls", "Trekking"]},
    )
    assert pref_upd.status_code == 200
    assert pref_upd.json()["preferred_budget"] == 20000


def test_new_maps_places_and_ai_travel_search_endpoints(client):
    cfg = client.get("/api/maps/config")
    assert cfg.status_code == 200
    cfg_data = cfg.json()
    assert cfg_data["demo_mode"] is True
    assert "GOOGLE_MAPS_SERVER_API_KEY" in " ".join(cfg_data["missing_configuration"])

    nearby = client.get("/api/places/nearby?latitude=12.4244&longitude=75.7382&category=attraction")
    assert nearby.status_code == 200
    assert len(nearby.json()["results"]) >= 1

    auto = client.get("/api/places/autocomplete?input=Coor")
    assert auto.status_code == 200
    assert any("Coorg" in p["main_text"] for p in auto.json()["predictions"])

    multi_route = client.post(
        "/api/maps/routes",
        json={
            "origin": "Bengaluru",
            "destination": "Coorg",
            "waypoints": ["Mysuru"],
            "travel_mode": "DRIVE",
        },
    )
    assert multi_route.status_code == 200
    assert len(multi_route.json()["legs"]) == 2

    alt_route = client.post(
        "/api/maps/routes",
        json={
            "origin": "Bengaluru",
            "destination": "Coorg",
            "compute_alternatives": True,
        },
    )
    assert alt_route.status_code == 200
    assert len(alt_route.json()["alternative_routes"]) >= 1

    travel_search = client.post(
        "/api/ai/travel-search",
        json={"query": "Plan a 3-day road trip from Bengaluru to Coorg with waterfalls and nature attractions."},
    )
    assert travel_search.status_code == 200
    ts_data = travel_search.json()
    assert ts_data["trip_plan"]["destination"] == "Coorg"
    assert len(ts_data["places"]) >= 1
    assert ts_data["route"]["distance_km"] > 100


def test_polyline_decoder_and_live_provider_parsing():
    from app.services.maps_provider import LiveGoogleMapsProvider, _decode_polyline

    # Standard Google encoded polyline sample ("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
    pts = _decode_polyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
    assert len(pts) == 3
    assert abs(pts[0].lat - 38.5) < 0.01
    assert abs(pts[0].lng - (-120.2)) < 0.01

    provider = LiveGoogleMapsProvider(api_key="dummy-server-key")
    parsed = provider._parse_place(
        {
            "id": "ChIJ123",
            "displayName": {"text": "Abbey Falls"},
            "formattedAddress": "Madikeri, Karnataka",
            "location": {"latitude": 12.4557, "longitude": 75.7164},
            "rating": 4.4,
            "userRatingCount": 12000,
            "types": ["tourist_attraction"],
            "googleMapsUri": "https://maps.google.com/?cid=123",
            "photos": [{"name": "places/ChIJ123/photos/abc"}],
        }
    )
    assert parsed.place_id == "ChIJ123"
    assert parsed.is_verified is True
    assert parsed.google_maps_uri == "https://maps.google.com/?cid=123"
    assert parsed.image_url.startswith("/api/places/photo?name=")
    assert "dummy-server-key" not in parsed.image_url


def test_india_tourism_explorer_all_36_divisions_and_favorites(client):
    summary = client.get("/api/tourism/summary")
    assert summary.status_code == 200
    s_data = summary.json()
    assert s_data["states_count"] == 28
    assert s_data["union_territories_count"] == 8
    assert s_data["total_divisions"] == 36
    assert s_data["total_curated_destinations"] >= 350

    states = client.get("/api/tourism/divisions?division_type=state")
    assert states.status_code == 200
    assert len(states.json()) == 28

    uts = client.get("/api/tourism/divisions?division_type=union_territory")
    assert uts.status_code == 200
    assert len(uts.json()) == 8

    ka = client.get("/api/tourism/divisions/karnataka")
    assert ka.status_code == 200
    ka_data = ka.json()
    assert ka_data["capital"] == "Bengaluru"
    assert len(ka_data["destinations"]) == 15

    # Category filter & global search
    waterfalls = client.get("/api/tourism/destinations?category=Waterfalls&page_size=20")
    assert waterfalls.status_code == 200
    assert waterfalls.json()["total"] >= 10

    first_dest = ka_data["destinations"][0]
    detail = client.get(f"/api/tourism/destinations/{first_dest['slug']}")
    assert detail.status_code == 200
    assert detail.json()["destination"]["name"] == first_dest["name"]
    assert detail.json()["destination"]["data_source"] == "curated_seed"

    # Tourism favorites
    headers = _register_and_login(client, "tourism@example.com", "Tourism Tester")
    fav_add = client.post(f"/api/tourism/favorites/{first_dest['id']}", headers=headers)
    assert fav_add.status_code == 201
    assert fav_add.json()["is_favorite"] is True

    fav_list = client.get("/api/tourism/favorites", headers=headers)
    assert fav_list.status_code == 200
    assert len(fav_list.json()) == 1

    fav_del = client.delete(f"/api/tourism/favorites/{first_dest['id']}", headers=headers)
    assert fav_del.status_code == 200
    assert fav_del.json()["is_favorite"] is False

    # Multi-word search ("hampi KARNATAKA") and associated division lookup ("hampi" -> Karnataka)
    hampi_multi = client.get("/api/tourism/destinations?q=hampi+KARNATAKA")
    assert hampi_multi.status_code == 200
    hm_data = hampi_multi.json()
    assert hm_data["total"] >= 1
    assert any(item["name"] == "Hampi" for item in hm_data["items"])
    assert "karnataka" in hm_data["matching_division_slugs"]

    divs_hampi = client.get("/api/tourism/divisions?q=hampi")
    assert divs_hampi.status_code == 200
    assert any(d["slug"] == "karnataka" for d in divs_hampi.json())

    south_divs = client.get("/api/tourism/divisions?region=SOUTH+INDIA")
    assert south_divs.status_code == 200
    assert len(south_divs.json()) == 8

    nature_dests = client.get("/api/tourism/destinations?category=Nature")
    assert nature_dests.status_code == 200
    assert nature_dests.json()["total"] >= 20
