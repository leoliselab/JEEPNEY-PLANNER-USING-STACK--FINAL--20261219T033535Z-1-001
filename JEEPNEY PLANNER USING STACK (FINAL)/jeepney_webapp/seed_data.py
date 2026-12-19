"""Demo routes, loaded only when the database is empty."""
from database import create_route, get_conn


def _stops(*items):
    return [{"stop": i, "name": name, "mins": mins, "lat": lat, "lng": lng}
            for i, (name, mins, lat, lng) in enumerate(items, start=1)]


def seed_sample_routes():
    with get_conn() as conn:
        if conn.execute("SELECT COUNT(*) FROM routes").fetchone()[0]:
            return
        create_route(conn, "Highway Bus #08", "bus", "Alabang", "Crossing", 40, 15, _stops(
            ("Alabang", 0, 14.592, 120.978), ("Crossing", 12, 14.599, 120.985)), 1, 1)
        create_route(conn, "Brgy Jeep #04", "jeepney", "Crossing", "Market", 16, 4, _stops(
            ("Crossing", 0, 14.599, 120.985), ("School", 4, 14.603, 120.990),
            ("Market", 4, 14.607, 120.996)), 1, 1)
        create_route(conn, "TODA Trike #19", "tricycle", "Market", "Oak St.", 3, 0, _stops(
            ("Market", 0, 14.607, 120.996), ("Oak St.", 5, 14.611, 121.001)), 1, 1)
        # Eight stops, matching the Stop 1-8 dropdowns in the current pages
        create_route(conn, "Terminal Jeep (8 stops)", "jeepney", "Stop 1", "Stop 8", 8, 4, _stops(
    ("Stop 1", 0, 14.60344, 120.9885),
            ("Stop 2", 4, 14.6072739,120.989889)

), 1, 1)