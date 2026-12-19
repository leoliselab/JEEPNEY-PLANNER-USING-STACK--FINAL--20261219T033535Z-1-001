"""Breadth-First Search over on-duty routes plus short walking links."""
from collections import deque

WALK_LINKS = [
    {"from": "Market", "to": "Oak St.", "mins": 3, "meters": 180},
    {"from": "Oak St.", "to": "Subdivision Gate 2", "mins": 4, "meters": 250},
]


def find_transition_phases(routes, from_query, to_query, max_legs=4, max_results=5):
    """routes: dicts with id, trip_id, route_name, vehicle_type, current_stop, stops."""
    from_q, to_q = from_query.strip().lower(), to_query.strip().lower()
    if not from_q or not to_q:
        return []

    places = [s["name"] for r in routes for s in r["stops"]] + [w["from"] for w in WALK_LINKS]
    queue = deque((p, [], {p.lower()}) for p in dict.fromkeys(places) if from_q in p.lower())
    results = []

    while queue and len(results) < max_results:
        place, legs, visited = queue.popleft()
        if legs and to_q in place.lower():
            results.append(legs)
            continue
        if len(legs) >= max_legs:
            continue

        for r in routes:
            if any(leg.get("route_id") == r["id"] for leg in legs):
                continue
            stops = r["stops"]
            start = next((i for i, s in enumerate(stops) if s["name"].lower() == place.lower()), None)
            # Skip vehicles that already left this stop
            if start is None or r["current_stop"] > stops[start]["stop"]:
                continue
            for end in range(start + 1, len(stops)):
                target = stops[end]["name"]
                if target.lower() in visited:
                    continue
                leg = {
                    "mode": r["vehicle_type"], "route_id": r["id"], "trip_id": r["trip_id"],
                    "route_name": r["route_name"],
                    "from_stop": stops[start]["name"], "from_num": stops[start]["stop"],
                    "to_stop": target, "to_num": stops[end]["stop"],
                    "mins": sum(s["mins"] for s in stops[start + 1:end + 1]),
                }
                queue.append((target, legs + [leg], visited | {target.lower()}))

        for w in WALK_LINKS:
            if w["from"].lower() == place.lower() and w["to"].lower() not in visited:
                leg = {"mode": "walk", "from_stop": w["from"], "to_stop": w["to"],
                       "mins": w["mins"], "meters": w["meters"]}
                queue.append((w["to"], legs + [leg], visited | {w["to"].lower()}))

    return sorted(results, key=lambda p: (len(p), sum(x["mins"] for x in p)))
