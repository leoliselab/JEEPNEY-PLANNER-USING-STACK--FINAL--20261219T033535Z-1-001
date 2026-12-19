# Jeepney Loading Planner

## Run
    pip install -r requirements.txt
    python app.py          # http://localhost:5000

## Add a browser tab logo
Put a square JPG image named `favicon.jpg` in the `static` folder. It will be
shown as the browser tab icon on every page. For example:
`static/favicon.jpg`.

## Test
    python -m unittest test_core

Delete `jeepney_planner.db` to reset the demo data.

## Publish a demo on Render
1. Push the contents of this folder to a GitHub repository.
2. In Render, create a **New Web Service** and connect that repository.
3. Use these commands:
   - Build: `pip install -r requirements.txt`
   - Start: `gunicorn app:app`
4. Add the environment variable `JEEPNEY_SECRET_KEY` with a long random value.
5. Deploy. Render will provide a public URL for the demo.

If the GitHub repository contains this project inside a subfolder, set that
folder as Render's **Root Directory**. This demo keeps its route/passenger state
in memory, so the state resets when the service restarts.

## Endpoints
POST bodies are JSON. Errors return `{"ok": false, "message": "..."}`.

| Method and URL | Body |
|---|---|
| GET /api/trips | |
| POST /api/routes | route_name, vehicle_type, origin, destination, seat_capacity, stand_capacity, stops[{name, mins, lat, lng}] |
| POST /api/driver/onduty/<trip_id> | |
| GET /api/driver/trip/<trip_id> | |
| POST /api/driver/board/<trip_id> | name, dest_stop, preference (seated or standing) |
| POST /api/driver/alight/<trip_id> | bench (L or R) |
| POST /api/driver/arrive/<trip_id> | optional next_stop |
| POST /api/driver/confirm/<res_id> | |
| GET /api/passenger/search?from=&to= | |
| POST /api/passenger/reserve | trip_id, name, dest_stop, preference, optional rendezvous_stop |
| POST /api/passenger/cancel/<res_id> | |

Seeded trips: 1 = bus, 2 = jeepney, 3 = tricycle, 4 = 8-stop jeepney.
