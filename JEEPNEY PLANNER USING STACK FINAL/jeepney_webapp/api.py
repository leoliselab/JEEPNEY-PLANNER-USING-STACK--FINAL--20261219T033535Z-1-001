import copy

from flask import Blueprint, jsonify, request, session

api = Blueprint("api", __name__, url_prefix="/api")

BENCH_CAPACITY = 4

MAX_STOPS = 20

# FIXED TRIPS: mga nakahandang route, pipiliin lang ng driver.
# SAMPLE lang ang mga stop dito. Palitan ng actual na pangalan at lat/lng.
PRESET_ROUTES = [
    {
        "id": "sample-8",
        "name": "Sample Route (8 stops)",
        "stops": [
            {"stop": 1, "name": "Stop 1", "lat": 14.6570, "lng": 120.9840},
            {"stop": 2, "name": "Stop 2", "lat": 14.6510, "lng": 120.9840},
            {"stop": 3, "name": "Stop 3", "lat": 14.6450, "lng": 120.9838},
            {"stop": 4, "name": "Stop 4", "lat": 14.6390, "lng": 120.9836},
            {"stop": 5, "name": "Stop 5", "lat": 14.6330, "lng": 120.9834},
            {"stop": 6, "name": "Stop 6", "lat": 14.6270, "lng": 120.9832},
            {"stop": 7, "name": "Stop 7", "lat": 14.6210, "lng": 120.9830},
            {"stop": 8, "name": "Stop 8", "lat": 14.6150, "lng": 120.9828},
        ],
    },
    {
        "id": "QUIAPO to PUP STA. MESA",
        "name": "QUIAPO to PUP STA. MESA (LRT) ",
        "stops": [
            {"stop": 1, "name": "Recto", "lat": 14.6034893, "lng": 120.9650959},
            {"stop": 2, "name": "Legarda", "lat": 14.6008699, "lng": 120.9741109},
            {"stop": 3, "name": "Pureza", "lat": 14.6018198, "lng": 121.0027314},
            {"stop": 4, "name": "V. Mapa (SM)", "lat": 14.6044, "lng": 121.0188}
        ],
    },
]


def make_route(name, stops, kind, preset_id=None):
    return {"name": name, "type": kind, "preset_id": preset_id, "stops": stops}


# Ang kasalukuyang trip. "fixed" = galing sa PRESET_ROUTES, "custom" = gawa ng driver
# (PUT /api/route). Nasa memory, kaya nare-reset pag nag restart ang server.
route = make_route(PRESET_ROUTES[0]["name"], copy.deepcopy(PRESET_ROUTES[0]["stops"]),
                   "fixed", PRESET_ROUTES[0]["id"])

# stack ang kada bench: yung huling sasakay, sya yung top data  (pinakamalapit sa exit). para masunod ang LIFO
# nasa memory ang data, kaya pag nag restart and server, ma r reset ang data.
benches = {"left": [], "right": []}


def can_seat(bench, stop):
    if len(bench) >= BENCH_CAPACITY:
        return False, "Bench full."
    if bench and stop > bench[-1]["stop"]:
        return False, "Conflict: would block " + bench[-1]["name"] + "."
    return True, "Passenger can be seated."


def get_state():
    tops = [bench[-1] for bench in benches.values() if bench]
    next_passenger = min(tops, key=lambda p: p["stop"], default=None)
    used_stops = [p["stop"] for bench in benches.values() for p in bench]

    stop_plan = []
    for stop in route["stops"]:
        stop_plan.append({
            "stop_number": stop["stop"],
            "name": stop["name"],
            "lat": stop["lat"],
            "lng": stop["lng"],
            "should_stop": stop["stop"] in used_stops,
        })

    return {
        "left": benches["left"],
        "right": benches["right"],
        "capacity": BENCH_CAPACITY,
        "total": len(used_stops),
        "next": next_passenger,
        "stop_plan": stop_plan,
        "route": route,
    }


# GET /api/state : kinukuha lahat ng kailangan sa driver dashboard
@api.route("/state")
def state():
    if session.get("role") != "driver":
        return jsonify(message="Driver login required."), 403

    return jsonify(get_state())


# GET /api/route : makikita ng driver at passenger ang kasalukuyang route
@api.route("/route")
def get_route():
    if session.get("role") not in ["driver", "passenger"]:
        return jsonify(message="Please log in first."), 401

    return jsonify(route)


def is_number(value, low, high):
    return type(value) in (int, float) and low <= value <= high


# GET /api/routes/presets : listahan ng fixed trips
@api.route("/routes/presets")
def list_presets():
    if session.get("role") not in ["driver", "passenger"]:
        return jsonify(message="Please log in first."), 401

    return jsonify(presets=[
        {"id": p["id"], "name": p["name"], "stop_count": len(p["stops"])}
        for p in PRESET_ROUTES
    ])


# PUT /api/route : pinapalitan ng driver ang trip
#   fixed:  {"preset": "sample-8"}
#   custom: {"name": "...", "stops": [{"name", "lat", "lng"}, ...]}
@api.route("/route", methods=["PUT"])
def change_route():
    global route

    if session.get("role") != "driver":
        return jsonify(message="Driver login required."), 403

    data = request.get_json(silent=True) or {}

    if "preset" in data:
        preset = next((p for p in PRESET_ROUTES if p["id"] == data["preset"]), None)

        if preset is None:
            return jsonify(message="Fixed trip not found."), 404

        new_route = make_route(preset["name"], copy.deepcopy(preset["stops"]),
                               "fixed", preset["id"])
    else:
        name = str(data.get("name", "")).strip()
        raw_stops = data.get("stops")

        if not name or len(name) > 40:
            return jsonify(message="Route name must be 1 to 40 characters."), 400

        if not isinstance(raw_stops, list) or not 2 <= len(raw_stops) <= MAX_STOPS:
            return jsonify(message="A route needs 2 to " + str(MAX_STOPS) + " stops."), 400

        stops = []
        for number, item in enumerate(raw_stops, start=1):
            item = item if isinstance(item, dict) else {}
            stop_name = str(item.get("name", "")).strip()

            if not stop_name or len(stop_name) > 40:
                return jsonify(message="Stop " + str(number) + ": name must be 1 to 40 characters."), 400

            if not is_number(item.get("lat"), -90, 90) or not is_number(item.get("lng"), -180, 180):
                return jsonify(message="Stop " + str(number) + ": latitude or longitude is not valid."), 400

            stops.append({"stop": number, "name": stop_name,
                          "lat": item["lat"], "lng": item["lng"]})

        new_route = make_route(name, stops, "custom")

    # Mawawalan ng saysay ang drop-off ng mga nakaupo kapag nagbago ang route
    seated = sum(len(bench) for bench in benches.values())
    if seated and data.get("clear") is not True:
        return jsonify(message=str(seated) + " passenger(s) are still seated. "
                       "Alight them first or confirm clearing the benches."), 409

    for bench in benches.values():
        bench.clear()

    route = new_route
    kind = "Fixed" if new_route["type"] == "fixed" else "Custom"
    return jsonify(message=kind + " trip set: " + new_route["name"] + " ("
                   + str(len(new_route["stops"])) + " stops).", route=route)


# POST /api/passengers : naglalagay ng bagong pasahero sa bench (PUSH)
@api.route("/passengers", methods=["POST"])
def add_passenger():
    if session.get("role") not in ["driver", "passenger"]:
        return jsonify(message="Please log in first."), 401

    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    stop = data.get("stop")

    if not name or len(name) > 40:
        return jsonify(message="Name must be 1 to 40 characters."), 400

    last_stop = len(route["stops"])

    if type(stop) is not int or not 1 <= stop <= last_stop:
        return jsonify(message="Please select a stop from 1 to " + str(last_stop) + "."), 400

    reasons = []
    for side, bench in benches.items():
        allowed, reason = can_seat(bench, stop)

        if allowed:
            passenger = {"name": name, "stop": stop}
            bench.append(passenger)
            bench_name = side.title() + " Bench"

            return jsonify(
                message=name + " was seated on the " + bench_name + ".",
                bench=bench_name,
                passenger=passenger,
            ), 201

        reasons.append(reason)

    message = "No bench available. " + " ".join(reasons) + " Please wait for the next jeepney."
    return jsonify(message=message), 409


# POST /api/benches/left/alight : tinatanggal yung pasahero sa top/exit (POP)
@api.route("/benches/<side>/alight", methods=["POST"])
def alight(side):
    if session.get("role") != "driver":
        return jsonify(message="Driver login required."), 403

    if side not in benches:
        return jsonify(message="Bench not found."), 404

    bench_name = side.title() + " Bench"

    if not benches[side]:
        return jsonify(message="No passengers on the " + bench_name + "."), 409

    passenger = benches[side].pop()
    message = f"{passenger['name']} alighted at Stop {passenger['stop']} from the {bench_name}."
    return jsonify(message=message, passenger=passenger)


# DELETE /api/passengers : binabakante parehong bench para sa new session
@api.route("/passengers", methods=["DELETE"])
def reset_trip():
    if session.get("role") != "driver":
        return jsonify(message="Driver login required."), 403

    for bench in benches.values():
        bench.clear()

    return jsonify(message="Both benches were cleared.")

