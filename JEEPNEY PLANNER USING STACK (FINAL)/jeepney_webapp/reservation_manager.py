"""ETA, live counts, en-route stop plan and no-show auto-cancel."""
import time

GRACE_SECONDS = 60


def calc_eta_minutes(stops, current_stop, rendezvous_stop):
    if current_stop > rendezvous_stop:
        return -1  # already passed
    return sum(s["mins"] for s in stops if current_stop < s["stop"] <= rendezvous_stop)


def get_live_counts(trip, route, reservations):
    held_seats = sum(r["preference"] == "seated" for r in reservations)
    held_stand = sum(r["preference"] == "standing" for r in reservations)
    used_seats = len(trip["bench_l"]) + len(trip["bench_r"]) + held_seats
    return {
        "seats_left": max(0, route["seat_capacity"] - used_seats),
        "seats_total": route["seat_capacity"],
        "stand_left": max(0, route["stand_capacity"] - len(trip["standing"]) - held_stand),
        "stand_total": route["stand_capacity"],
    }


def get_enroute_stop_plan(trip, stops, reservations):
    """should_stop=False means nobody boards or alights there (transparent marker)."""
    onboard = trip["bench_l"] + trip["bench_r"] + trip["standing"]
    plan = []
    for s in stops:
        number = s["stop"]
        alighting = sum(p["stop"] == number for p in onboard)
        boarding = sum(r["rendezvous_stop"] == number for r in reservations)
        plan.append({
            "stop": number, "stop_number": number, "name": s["name"],
            "lat": s.get("lat"), "lng": s.get("lng"),
            "alighting_count": alighting, "boarding_count": boarding,
            "should_stop": alighting > 0 or boarding > 0,
        })
    return plan


def run_auto_cancel(conn, trip_id, current_stop, now=None):
    """Cancel missed or expired reservations, then start timers at the current stop."""
    now = time.time() if now is None else now
    conn.execute(
        "UPDATE reservations SET status='CANCELLED_NO_SHOW' WHERE trip_id=? AND status='RESERVED'"
        " AND (rendezvous_stop < ? OR (rendezvous_stop = ? AND grace_deadline <= ?))",
        (trip_id, current_stop, current_stop, now))
    conn.execute(
        "UPDATE reservations SET grace_deadline=? WHERE trip_id=? AND status='RESERVED'"
        " AND rendezvous_stop=? AND grace_deadline IS NULL",
        (now + GRACE_SECONDS, trip_id, current_stop))
