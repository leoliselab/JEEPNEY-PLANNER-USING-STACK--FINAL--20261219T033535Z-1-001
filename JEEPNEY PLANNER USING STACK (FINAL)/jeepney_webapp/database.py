"""SQLite setup and read/write helpers."""
import json
import os
import sqlite3
from contextlib import contextmanager

DB_FILE = os.environ.get(
    "JEEPNEY_DB", os.path.join(os.path.dirname(os.path.abspath(__file__)), "jeepney_planner.db"))


@contextmanager
def get_conn():
    """One locked transaction: two riders cannot grab the same last seat."""
    conn = sqlite3.connect(DB_FILE, timeout=10, isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("BEGIN IMMEDIATE")
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


SCHEMA = [
    """CREATE TABLE IF NOT EXISTS routes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_name TEXT NOT NULL,
        vehicle_type TEXT NOT NULL,
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        seat_capacity INTEGER NOT NULL,
        stand_capacity INTEGER NOT NULL,
        stops_json TEXT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS trips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        route_id INTEGER NOT NULL REFERENCES routes(id),
        is_on_duty INTEGER NOT NULL DEFAULT 0,
        current_stop INTEGER NOT NULL DEFAULT 0,
        bench_l_json TEXT NOT NULL DEFAULT '[]',
        bench_r_json TEXT NOT NULL DEFAULT '[]',
        standing_json TEXT NOT NULL DEFAULT '[]')""",
    """CREATE TABLE IF NOT EXISTS reservations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trip_id INTEGER NOT NULL REFERENCES trips(id),
        passenger_name TEXT NOT NULL,
        rendezvous_stop INTEGER NOT NULL,
        dest_stop INTEGER NOT NULL,
        preference TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'RESERVED',
        grace_deadline REAL,
        owner TEXT)""",
]


def init_db():
    with get_conn() as conn:
        for statement in SCHEMA:
            conn.execute(statement)


def create_route(conn, name, vehicle_type, origin, destination, seats, stand, stops,
                 on_duty=0, current_stop=0):
    route_id = conn.execute(
        "INSERT INTO routes (route_name, vehicle_type, origin, destination, seat_capacity,"
        " stand_capacity, stops_json) VALUES (?,?,?,?,?,?,?)",
        (name, vehicle_type, origin, destination, seats, stand, json.dumps(stops))).lastrowid
    trip_id = conn.execute(
        "INSERT INTO trips (route_id, is_on_duty, current_stop) VALUES (?,?,?)",
        (route_id, on_duty, current_stop)).lastrowid
    return route_id, trip_id


def load_trip(conn, trip_id):
    """Return (trip, route) as plain dicts, or None."""
    row = conn.execute("SELECT * FROM trips WHERE id = ?", (trip_id,)).fetchone()
    if row is None:
        return None
    route = dict(conn.execute("SELECT * FROM routes WHERE id = ?", (row["route_id"],)).fetchone())
    route["stops"] = json.loads(route.pop("stops_json"))
    trip = {
        "id": row["id"],
        "route_id": row["route_id"],
        "is_on_duty": bool(row["is_on_duty"]),
        "current_stop": row["current_stop"],
        "bench_l": json.loads(row["bench_l_json"]),
        "bench_r": json.loads(row["bench_r_json"]),
        "standing": json.loads(row["standing_json"]),
    }
    return trip, route


def save_riders(conn, trip_id, bench_l, bench_r, standing):
    conn.execute(
        "UPDATE trips SET bench_l_json=?, bench_r_json=?, standing_json=? WHERE id=?",
        (json.dumps(bench_l), json.dumps(bench_r), json.dumps(standing), trip_id))


def active_reservations(conn, trip_id):
    rows = conn.execute(
        "SELECT * FROM reservations WHERE trip_id=? AND status='RESERVED' ORDER BY id", (trip_id,))
    return [dict(r) for r in rows]
