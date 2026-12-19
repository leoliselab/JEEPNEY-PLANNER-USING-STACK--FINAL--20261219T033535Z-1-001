"""Run: python -m unittest test_core"""
import os
import tempfile
import unittest

os.environ["JEEPNEY_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")

import database
from app import app
from reservation_manager import get_enroute_stop_plan
from seed_data import seed_sample_routes
from stack_engine import BenchStack, alight, choose_bench, seat_passenger


class StackRules(unittest.TestCase):
    def test_proposal_cases(self):
        left, right = BenchStack(8), BenchStack(8)
        self.assertTrue(seat_passenger(left, "P1", 6, 8)[0])
        self.assertTrue(seat_passenger(left, "P2", 5, 8)[0])
        self.assertEqual(left.peek()["name"], "P2")
        self.assertTrue(seat_passenger(left, "P3", 5, 8)[0])  # equal stops are allowed
        self.assertTrue(seat_passenger(left, "P4", 2, 8)[0])
        self.assertEqual(seat_passenger(left, "New", 4, 8), (False, "Conflict: would block P4"))
        self.assertEqual(choose_bench(left, right, "New", 4, 8)[:2], (True, "R"))
        self.assertEqual(alight(right)[1], "New alighted")
        self.assertEqual(alight(right)[1], "No passengers")
        self.assertEqual(seat_passenger(left, "Bad", 0, 8)[1], "Invalid stop")

    def test_full_bench(self):
        bench = BenchStack(1)
        seat_passenger(bench, "A", 3, 8)
        self.assertEqual(seat_passenger(bench, "B", 2, 8), (False, "Bench full"))

    def test_skip_stop_plan(self):
        trip = {"bench_l": [{"name": "P1", "stop": 3}], "bench_r": [], "standing": []}
        stops = [{"stop": n, "name": str(n)} for n in (1, 2, 3)]
        plan = get_enroute_stop_plan(trip, stops, [{"rendezvous_stop": 1}])
        self.assertEqual([p["should_stop"] for p in plan], [True, False, True])


class Api(unittest.TestCase):
    def setUp(self):
        if os.path.exists(database.DB_FILE):
            os.remove(database.DB_FILE)
        database.init_db()
        seed_sample_routes()
        self.c = app.test_client()

    def post(self, url, data=None):
        return self.c.post(url, json=data)

    def reserve(self, **extra):
        data = {"trip_id": 2, "name": "Ana", "rendezvous_stop": 1, "dest_stop": 3,
                "preference": "standing"}
        data.update(extra)
        return self.post("/api/passenger/reserve", data)

    def status(self, res_id):
        with database.get_conn() as conn:
            return conn.execute("SELECT status FROM reservations WHERE id=?",
                                (res_id,)).fetchone()[0]

    def test_board_redirects_and_arrive_unloads(self):
        for name, stop, bench in (("P1", 3, "L"), ("P2", 2, "L"), ("P3", 3, "R")):
            reply = self.post("/api/driver/board/2",
                              {"name": name, "dest_stop": stop, "preference": "seated"})
            self.assertEqual(reply.get_json()["bench"], bench)
        self.assertEqual(self.post("/api/driver/arrive/2").get_json()["alighted_count"], 1)
        self.assertEqual(self.post("/api/driver/arrive/2").get_json()["alighted_count"], 2)
        self.assertEqual(self.post("/api/driver/arrive/2").status_code, 409)

    def test_search_multimodal(self):
        reply = self.c.get("/api/passenger/search?from=Alabang&to=Gate 2").get_json()
        modes = [[leg["mode"] for leg in option] for option in reply["itineraries"]]
        self.assertIn(["bus", "jeepney", "tricycle", "walk"], modes)

    def test_no_show_cancelled_after_departure(self):
        res_id = self.reserve().get_json()["reservation_id"]
        self.post("/api/driver/arrive/2", {"next_stop": 2})
        self.assertEqual(self.status(res_id), "CANCELLED_NO_SHOW")

    def test_no_show_cancelled_after_grace(self):
        res_id = self.reserve().get_json()["reservation_id"]
        with database.get_conn() as conn:
            conn.execute("UPDATE reservations SET grace_deadline=0 WHERE id=?", (res_id,))
        self.assertEqual(self.post(f"/api/driver/confirm/{res_id}").status_code, 409)
        self.assertEqual(self.status(res_id), "CANCELLED_NO_SHOW")

    def test_confirm_boards_reserved_rider(self):
        res_id = self.reserve(preference="seated").get_json()["reservation_id"]
        self.assertEqual(self.post(f"/api/driver/confirm/{res_id}").status_code, 200)
        trip = self.c.get("/api/driver/trip/2").get_json()
        self.assertEqual(trip["trip"]["bench_l"][0]["name"], "Ana")
        self.assertEqual(trip["counts"]["seats_left"], 15)

    def test_reservations_hold_slots(self):
        for _ in range(4):
            self.assertEqual(self.reserve().status_code, 201)
        self.assertEqual(self.reserve().status_code, 409)
        walk_in = self.post("/api/driver/board/2",
                            {"name": "W", "dest_stop": 3, "preference": "standing"})
        self.assertEqual(walk_in.status_code, 409)

    def test_cancel(self):
        res_id = self.reserve().get_json()["reservation_id"]
        self.assertEqual(self.post(f"/api/passenger/cancel/{res_id}").status_code, 200)
        self.assertEqual(self.post(f"/api/passenger/cancel/{res_id}").status_code, 409)

    def test_bad_input(self):
        self.assertEqual(self.post("/api/driver/board/2", {}).status_code, 400)
        self.assertEqual(self.reserve(dest_stop=99).status_code, 400)
        self.assertEqual(self.c.get("/api/driver/trip/999").status_code, 404)
        self.assertEqual(self.post("/api/routes", {"stops": [1, 2]}).status_code, 400)

    def test_create_route_and_pages(self):
        reply = self.post("/api/routes", {
            "route_name": "R", "vehicle_type": "jeepney", "origin": "A", "destination": "B",
            "seat_capacity": "16", "stand_capacity": "4",
            "stops": [{"name": "A"}, {"name": "B"}]})
        self.assertEqual(reply.status_code, 201)
        for role in ("driver", "passenger"):
            page = self.c.post("/login", data={"username": "u", "password": "p", "role": role},
                               follow_redirects=True)
            self.assertEqual(page.status_code, 200)


if __name__ == "__main__":
    unittest.main()
