window.addEventListener("error", function(e) { alert(e.message); });
// Nasa api.py na yung stacks ng bench ha.
// Dito, hihingi at magpapakita na lang ng data.
const passengerForm = document.getElementById("passengerForm");
const passengerName = document.getElementById("passengerName");
const dropoffStop = document.getElementById("dropoffStop");
const driverMessage = document.getElementById("driverMessage");

// para ma Tandaan ng website yung huling stops na nasa map
let lastStopPlan = "";

// Route editor at kasalukuyang route
const routeForm = document.getElementById("routeForm");
const routeNameInput = document.getElementById("routeName");
const routeStopsInput = document.getElementById("routeStops");
const routeMessage = document.getElementById("routeMessage");
const fixedTrip = document.getElementById("fixedTrip");
const presetSelect = document.getElementById("presetSelect");
const usePresetButton = document.getElementById("usePreset");
let lastRoute = "";
let currentRoute = null;
let tripTypeSynced = false;
let seatedNow = 0;


// ========================================
// ROUTE (galing sa server)
// ========================================

function pad(number) {
    return String(number).padStart(2, "0");
}

// Fixed trip o custom trip: ipakita ang tamang form
function showTripType(type) {
    fixedTrip.hidden = type !== "fixed";
    routeForm.hidden = type !== "custom";

    if (type === "custom") {
        ensureCustomMap();

        // Mali ang laki ng map kapag nakatago pa ito, kaya ayusin pagkabukas
        setTimeout(function() {
            if (customMap) {
                customMap.invalidateSize();
                drawCustomMap(true);
            }
        }, 50);
    }
}

document.querySelectorAll('input[name="tripType"]').forEach(function(radio) {
    radio.addEventListener("change", function() {
        tripTypeSynced = true;   // ang pinili ng driver ang masusunod
        showTripType(radio.value);
    });
});

// Kunin ang mga fixed trip sa server
async function loadPresets() {
    try {
        const data = await getData("/routes/presets");

        presetSelect.replaceChildren(...data.presets.map(function(preset) {
            return new Option(preset.name, preset.id);
        }));

        if (currentRoute && currentRoute.preset_id) {
            presetSelect.value = currentRoute.preset_id;
        }
    } catch (error) {
        showRouteMessage(error.message, "error");
    }
}

function drawRoute(route) {

    // Redraw lang pag nagbago ang route, para hindi mawala ang napili sa dropdown
    const key = JSON.stringify(route);
    if (key === lastRoute) return;
    lastRoute = key;
    currentRoute = route;

    // Sa unang load, buksan ang tamang uri ng trip
    if (!tripTypeSynced) {
        tripTypeSynced = true;
        document.querySelector('input[name="tripType"][value="' + route.type + '"]').checked = true;
        showTripType(route.type);

        if (route.type === "custom" && customStops.length === 0) {
            customStops = route.stops.map(copyStop);
            routeNameInput.value = route.name;
            syncCustom(true);
        }
    }

    if (route.preset_id) {
        presetSelect.value = route.preset_id;
    }

    // Route Stops panel
    const box = document.getElementById("routeStopsBox");
    box.replaceChildren();

    route.stops.forEach(function(stop, index) {
        if (index > 0) {
            const line = document.createElement("div");
            line.className = "route-line";
            box.appendChild(line);
        }

        const item = document.createElement("div");
        item.className = "route-stop";

        const number = document.createElement("span");
        number.className = "stop-number";
        number.textContent = pad(stop.stop);

        const label = document.createElement("span");
        label.textContent = stop.name;

        item.append(number, label);
        box.appendChild(item);
    });

    document.getElementById("routeTag").textContent =
        (route.type === "fixed" ? "FIXED" : "CUSTOM") + " · " +
        route.name.toUpperCase() + " · " + route.stops.length + " STOPS";

    // Drop-off dropdown
    const previous = dropoffStop.value;
    const placeholder = new Option("Select destination", "");
    placeholder.disabled = true;
    placeholder.selected = true;

    dropoffStop.replaceChildren(placeholder, ...route.stops.map(function(stop) {
        return new Option("Stop " + stop.stop + " - " + stop.name, stop.stop);
    }));

    if (route.stops.some(function(stop) { return String(stop.stop) === previous; })) {
        dropoffStop.value = previous;
    }
}


// ========================================
// DISPLAY BENCH STACKS
// ========================================

// Dinagdag yung capacity, galing na sa server
function renderBench(bench, capacity, elementId, countId, nextId) {

    const benchElement = document.getElementById(elementId);
    const countElement = document.getElementById(countId);
    const nextElement = document.getElementById(nextId);

    benchElement.innerHTML = "";

    countElement.textContent =
        bench.length + " / " + capacity + " PASSENGERS";

    if (bench.length === 0) {

        benchElement.innerHTML = `
            <div class="empty-bench">
                <span>EMPTY</span>
                <small>No passengers seated</small>
            </div>
        `;

        nextElement.querySelector("strong").textContent = "None";

        return;
    }

    // Display from TOP to BOTTOM
    for (let i = bench.length - 1; i >= 0; i--) {

        const passenger = bench[i];

        const passengerCard = document.createElement("div");

        passengerCard.className =
            i === bench.length - 1
                ? "bench-passenger top-passenger"
                : i === 0
                    ? "bench-passenger bottom-passenger"
                    : "bench-passenger lower-passenger";

        passengerCard.innerHTML = `
            <div class="passenger-position">
                ${i === bench.length - 1 ? "TOP" : i === 0 ? "BOTTOM" : "SEATED"}
            </div>

            <div class="passenger-details">
                <strong></strong>
                <span>Drop-off: Stop ${passenger.stop}</span>
            </div>
        `;

        passengerCard.querySelector("strong").textContent =
            passenger.name;

        benchElement.appendChild(passengerCard);
    }

    // Display the next passenger to alight
    // Yung nasa dulo ng list ang TOP, siya ang unang bababa
    const nextPassenger = bench[bench.length - 1];

    nextElement.querySelector("strong").textContent =
        nextPassenger.name + " — Stop " + nextPassenger.stop;
}


// ========================================
// UPDATE DASHBOARD
// ========================================

// Ina-update nito yung screen ng driver 
async function updateDashboard() {

    // Dito ilalagay yung sagot ng server
    let state;

    try {
        // Hingin sa API yung laman ng mga bench or yung data
        state = await getData("/state");
    // Pag nag fail, ipakita yung error tapos stop muna
    } catch (error) {
        showMessage(error.message, "error");
        return;
    }

    seatedNow = state.total;
    drawRoute(state.route);

    // eto yung naglalagay sa screen ng bilang at kung sino ang next na bababa
    document.getElementById("totalPassengers").textContent = state.total;
    document.getElementById("leftCount").textContent = state.left.length;
    document.getElementById("rightCount").textContent = state.right.length;
    document.getElementById("nextAlight").textContent =
        state.next ? state.next.name : "None";

    // drawing ng left at right bench
    renderBench(state.left, state.capacity, "leftBench", "leftBenchCount", "leftNext");
    renderBench(state.right, state.capacity, "rightBench", "rightBenchCount", "rightNext");

    // redraw lang ng map pag may nagbago, para di nare-reset yung data
    const stopPlan = JSON.stringify(state.stop_plan);

    if (stopPlan !== lastStopPlan) {
        renderEnrouteMap(state.stop_plan);
        lastStopPlan = stopPlan;
    }
}


// ========================================
// DISPLAY SYSTEM MESSAGES
// ========================================

function showMessage(message, type) {
    driverMessage.textContent = message;
    driverMessage.className = "driver-message " + type;
}


// ========================================
// ADD PASSENGER
// ========================================

// Pag pinindot yung Add Passenger
passengerForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    try {
        // Ipadala sa API yung pangalan at stop, tapos hintayin yung sagot
        const result = await postData("/passengers", {
            name: passengerName.value.trim(),
            stop: Number(dropoffStop.value)
        });

        // Success: ipakita yung message tapos linisin yung form
        showMessage(result.message, "success");
        passengerForm.reset();

    // Error: kunyari puno na yung bench
    } catch (error) {
        showMessage(error.message, "error");
    }

    // Refresh ng screen
    updateDashboard();
});


// ========================================
// CHANGE ROUTE
// ========================================

function showRouteMessage(message, type) {
    routeMessage.textContent = message;
    routeMessage.className = "driver-message " + type;
}


// ========================================
// CUSTOM TRIP BUILDER (search + map click)
// ========================================

const MAX_STOPS = 20;

// Search results muna sa Pilipinas. Gawing "" para sa buong mundo.
const SEARCH_COUNTRY = "ph";

const placeSearch = document.getElementById("placeSearch");
const placeResults = document.getElementById("placeResults");
const customStopList = document.getElementById("customStopList");
const customMapInfo = document.getElementById("customMapInfo");

let customStops = [];
let customMap = null;
let customLayer = null;
let previewTimer = null;
let previewToken = 0;

function copyStop(stop) {
    return { name: stop.name, lat: stop.lat, lng: stop.lng };
}

function ensureCustomMap() {
    if (customMap || typeof L === "undefined") return;

    // Default view: Metro Manila, lilipat din agad pag may stops na
    customMap = L.map("customMap").setView([14.5995, 120.9842], 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(customMap);

    customLayer = L.layerGroup().addTo(customMap);

    // Click sa map = dagdag stop
    customMap.on("click", function(event) {
        addStopFromMap(event.latlng.lat, event.latlng.lng);
    });
}

function setInfo(message) {
    customMapInfo.textContent = message;
}

// Iisang lugar para i-update ang listahan, text box at map
function syncCustom(fit) {
    renderCustomList();

    routeStopsInput.value = customStops.map(function(stop) {
        return stop.name + ", " + stop.lat + ", " + stop.lng;
    }).join("\n");

    drawCustomMap(fit);
}

function addStop(name, lat, lng, fit) {

    if (customStops.length >= MAX_STOPS) {
        setInfo("A route can have at most " + MAX_STOPS + " stops.");
        return;
    }

    customStops.push({
        name: (name || "Stop " + (customStops.length + 1)).slice(0, 40),
        lat: Math.round(lat * 1e6) / 1e6,
        lng: Math.round(lng * 1e6) / 1e6
    });

    syncCustom(fit);
}

// Gagamitin ang pangalan ng lugar sa lugar na kiniklik, kung makukuha
async function addStopFromMap(lat, lng) {

    let name = "";

    try {
        const response = await fetch(
            "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17" +
            "&lat=" + lat + "&lon=" + lng
        );
        const data = await response.json();
        name = (data.name || (data.display_name || "").split(",")[0] || "").trim();
    } catch (error) {
        console.error("Reverse search error:", error);
    }

    addStop(name, lat, lng, false);
}

async function searchPlaces() {

    const query = placeSearch.value.trim();
    if (!query) return;

    placeResults.textContent = "Searching...";

    try {
        const response = await fetch(
            "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=" +
            encodeURIComponent(query) +
            (SEARCH_COUNTRY ? "&countrycodes=" + SEARCH_COUNTRY : "")
        );
        const places = await response.json();

        if (!Array.isArray(places) || places.length === 0) {
            placeResults.textContent = "No places found. Try a different name, or click the map.";
            return;
        }

        placeResults.replaceChildren(...places.map(function(place) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "btn btn-sm btn-outline-primary";
            button.style.cssText = "display: block; width: 100%; text-align: left; margin-bottom: 6px;";
            button.textContent = "+ " + place.display_name;

            button.addEventListener("click", function() {
                const name = place.name || place.display_name.split(",")[0];
                addStop(name, Number(place.lat), Number(place.lon), true);
                placeResults.replaceChildren();
                placeSearch.value = "";
            });

            return button;
        }));

    } catch (error) {
        console.error("Search error:", error);
        placeResults.textContent = "Search is unavailable. Check your internet, or click the map instead.";
    }
}

document.getElementById("placeSearchButton").addEventListener("click", searchPlaces);

placeSearch.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        event.preventDefault();
        searchPlaces();
    }
});

function renderCustomList() {

    if (customStops.length === 0) {
        customStopList.textContent = "No stops yet. Search a place or click the map.";
        return;
    }

    customStopList.replaceChildren(...customStops.map(function(stop, index) {

        const row = document.createElement("div");
        row.style.cssText = "display: flex; align-items: center; gap: 8px; margin-bottom: 6px;";

        const number = document.createElement("strong");
        number.style.minWidth = "26px";
        number.textContent = String(index + 1).padStart(2, "0");

        const name = document.createElement("input");
        name.type = "text";
        name.className = "form-control form-control-sm";
        name.maxLength = 40;
        name.value = stop.name;
        name.setAttribute("aria-label", "Name of stop " + (index + 1));
        name.addEventListener("input", function() {
            stop.name = name.value;
            routeStopsInput.value = customStops.map(function(item) {
                return item.name + ", " + item.lat + ", " + item.lng;
            }).join("\n");
        });

        function control(label, title, disabled, action) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "btn btn-sm btn-outline-secondary";
            button.textContent = label;
            button.title = title;
            button.disabled = disabled;
            button.addEventListener("click", action);
            return button;
        }

        function move(by) {
            const other = index + by;
            [customStops[index], customStops[other]] = [customStops[other], customStops[index]];
            syncCustom(false);
        }

        row.append(
            number,
            name,
            control("↑", "Move up", index === 0, function() { move(-1); }),
            control("↓", "Move down", index === customStops.length - 1, function() { move(1); }),
            control("✕", "Remove stop", false, function() {
                customStops.splice(index, 1);
                syncCustom(true);
            })
        );

        return row;
    }));
}

// Markers agad; ang road route ay hihintayin muna ng kaunti (para hindi spam ang server)
function drawCustomMap(fit) {

    if (!customMap) return;

    customLayer.clearLayers();
    clearTimeout(previewTimer);
    previewToken++;

    const points = customStops.map(function(stop) { return [stop.lat, stop.lng]; });

    customStops.forEach(function(stop, index) {
        const marker = L.marker(points[index], {
            icon: L.divIcon({
                className: "",
                iconSize: [26, 26],
                html: '<div style="width:26px;height:26px;border-radius:50%;background:#0d6efd;' +
                      'color:#fff;font:700 12px/22px sans-serif;text-align:center;' +
                      'border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">' +
                      (index + 1) + "</div>"
            })
        });

        const tip = document.createElement("div");
        tip.textContent = stop.name;
        marker.bindTooltip(tip).addTo(customLayer);
    });

    if (points.length === 0) {
        setInfo("Add at least 2 stops. The road route appears automatically.");
        return;
    }

    if (points.length === 1) {
        if (fit) customMap.setView(points[0], 15);
        setInfo("Add one more stop to see the route.");
        return;
    }

    const straight = L.polyline(points, {
        color: "#0d6efd", weight: 3, opacity: 0.5, dashArray: "6 8"
    }).addTo(customLayer);

    if (fit) customMap.fitBounds(straight.getBounds(), { padding: [30, 30] });

    setInfo("Finding the road route...");

    const token = previewToken;
    previewTimer = setTimeout(function() { previewRoad(points, straight, token); }, 350);
}

async function previewRoad(points, straight, token) {

    try {
        // OSRM expects longitude first
        const path = points.map(function(point) { return point[1] + "," + point[0]; }).join(";");
        const response = await fetch(
            "https://router.project-osrm.org/route/v1/driving/" + path +
            "?overview=full&geometries=geojson"
        );
        const data = await response.json();

        if (data.code !== "Ok") throw new Error(data.code);
        if (token !== previewToken) return;   // may bago nang pagbabago

        const trip = data.routes[0];
        customLayer.removeLayer(straight);

        L.polyline(
            trip.geometry.coordinates.map(function(c) { return [c[1], c[0]]; }),
            { color: "#0d6efd", weight: 4, opacity: 0.7 }
        ).addTo(customLayer);

        setInfo("Road distance: " + (trip.distance / 1000).toFixed(2) +
                " km · about " + Math.max(1, Math.round(trip.duration / 60)) + " min by car");

    } catch (error) {
        console.error("Routing error:", error);
        if (token === previewToken) {
            setInfo("Road route unavailable. The dashed line is straight-line only.");
        }
    }
}

// Pag in-edit ang text box, basahin ulit bilang listahan
routeStopsInput.addEventListener("change", function() {
    try {
        customStops = readStops(routeStopsInput.value);
        syncCustom(true);
    } catch (error) {
        showRouteMessage(error.message, "error");
    }
});

document.getElementById("clearStops").addEventListener("click", function() {
    customStops = [];
    syncCustom(true);
});

document.getElementById("copyCurrent").addEventListener("click", function() {
    if (!currentRoute) return;
    customStops = currentRoute.stops.map(copyStop);
    routeNameInput.value = currentRoute.name;
    syncCustom(true);
});

renderCustomList();

// Mabubura ang mga nakaupo kapag pinalitan ang trip
function confirmClear() {
    return seatedNow === 0 || confirm(
        "Changing the trip will remove the " + seatedNow +
        " seated passenger(s). Continue?");
}

usePresetButton.addEventListener("click", async function() {

    try {
        if (!confirmClear()) return;

        const result = await updateData("/route", {
            preset: presetSelect.value,
            clear: seatedNow > 0
        });

        showRouteMessage(result.message, "success");

    } catch (error) {
        showRouteMessage(error.message, "error");
    }

    updateDashboard();
});

// Isang stop kada linya: pangalan, latitude, longitude
function readStops(text) {
    const number = /^-?\d+(\.\d+)?$/;
    const lines = text.split("\n").map(function(line) { return line.trim(); })
                      .filter(function(line) { return line !== ""; });

    return lines.map(function(line, index) {
        const parts = line.split(",").map(function(part) { return part.trim(); });
        const lng = parts.pop();
        const lat = parts.pop();
        const name = parts.join(", ");

        if (!name || !number.test(lat || "") || !number.test(lng || "")) {
            throw new Error("Line " + (index + 1) + ' must look like: Name, 14.6570, 120.9840');
        }

        return { name: name, lat: Number(lat), lng: Number(lng) };
    });
}

routeForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    try {
        const stops = customStops.map(function(stop) {
            return { name: stop.name.trim(), lat: stop.lat, lng: stop.lng };
        });

        if (!confirmClear()) return;

        const result = await updateData("/route", {
            name: routeNameInput.value.trim(),
            stops: stops,
            clear: seatedNow > 0
        });

        showRouteMessage(result.message, "success");

    } catch (error) {
        showRouteMessage(error.message, "error");
    }

    updateDashboard();
});


loadPresets();


// ========================================
// ALIGHT PASSENGER
// ========================================

// Pagbaba ng pasahero, "left" o "right" yung side
async function alightPassenger(side) {

    try {
        // Sabihan yung API na i-pop yung nasa TOP
        const result = await postData("/benches/" + side + "/alight", {});
        showMessage(result.message, "success");
    // kunyari wala namang nakaupo
    } catch (error) {
        showMessage(error.message, "error");
    }

    // Refresh ulit
    updateDashboard();
}

document.getElementById("leftAlight").addEventListener("click", function() {
    // Para sa left bench
    alightPassenger("left");
});

document.getElementById("rightAlight").addEventListener("click", function() {
    // Para sa right bench
    alightPassenger("right");
});


// ========================================
// LOAD NOW, THEN REFRESH EVERY 3 SECONDS
// ========================================

// Load agad pagbukas ng page
updateDashboard();
// Tapos ulit-ulit every 3 seconds para makita agad yung bagong pasahero
setInterval(updateDashboard, REFRESH_INTERVAL);