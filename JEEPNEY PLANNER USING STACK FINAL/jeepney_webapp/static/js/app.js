/* =========================================
   JEEPNEY LOADING PLANNER
   SHARED FRONTEND JAVASCRIPT
========================================= */

// API configuration
const API_BASE_URL = "/api";


// =========================================
// API REQUEST FUNCTION
// =========================================

async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(
            `${API_BASE_URL}${endpoint}`,
            {
                ...options,
                headers: {
                    "Content-Type": "application/json",
                    ...options.headers
                }
            }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.message || data.error || "Request failed."
            );
        }

        return data;

    } catch (error) {
        console.error("API Error:", error);
        throw error;
    }
}


// =========================================
// GET REQUEST
// =========================================

async function getData(endpoint) {
    return await apiRequest(endpoint, {
        method: "GET"
    });
}


// =========================================
// POST REQUEST
// =========================================

async function postData(endpoint, data) {
    return await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(data)
    });
}


// =========================================
// UPDATE REQUEST
// =========================================

async function updateData(endpoint, data) {
    return await apiRequest(endpoint, {
        method: "PUT",
        body: JSON.stringify(data)
    });
}


// =========================================
// DELETE REQUEST
// =========================================

async function deleteData(endpoint) {
    return await apiRequest(endpoint, {
        method: "DELETE"
    });
}


// =========================================
// DISPLAY MESSAGE
// =========================================

function showMessage(element, message, type = "info") {
    if (!element) return;

    element.textContent = message;
    element.className = `alert alert-${type}`;
    element.hidden = false;
}


// =========================================
// CLEAR MESSAGE
// =========================================

function clearMessage(element) {
    if (!element) return;

    element.textContent = "";
    element.hidden = true;
}


// =========================================
// FORMAT STOP NUMBER
// =========================================

function formatStop(stop) {
    return String(stop).padStart(2, "0");
}


// =========================================
// EN-ROUTE MAP
// =========================================

let enRouteMap = null;
let enRouteMarkers = [];

// =========================================
// ROAD ROUTE (OSRM public demo server, no API key)
// =========================================

let roadLine = null;
let roadKey = "";
let roadMessage = "";

async function drawRoadRoute(points, messageElement) {

    const key = JSON.stringify(points);

    // Same stops as before: keep the line, do not ask the server again
    if (key === roadKey) {
        if (messageElement) messageElement.textContent = roadMessage;
        return;
    }
    roadKey = key;

    if (roadLine) enRouteMap.removeLayer(roadLine);

    // Dashed straight line while loading, and as the fallback
    roadLine = L.polyline(points, {
        color: "#0d6efd", weight: 3, opacity: 0.5, dashArray: "6 8"
    }).addTo(enRouteMap);
    enRouteMap.fitBounds(roadLine.getBounds(), { padding: [30, 30] });
    roadMessage = "Finding the road route...";
    if (messageElement) messageElement.textContent = roadMessage;

    try {
        // OSRM expects longitude first
        const path = points.map(([lat, lng]) => `${lng},${lat}`).join(";");
        const response = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${path}` +
            "?overview=full&geometries=geojson"
        );
        const data = await response.json();
        if (data.code !== "Ok") throw new Error(data.code);
        if (key !== roadKey) return;   // the driver switched trips meanwhile

        const route = data.routes[0];
        enRouteMap.removeLayer(roadLine);
        roadLine = L.polyline(
            route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
            { color: "#0d6efd", weight: 4, opacity: 0.65 }
        ).addTo(enRouteMap);
        enRouteMap.fitBounds(roadLine.getBounds(), { padding: [30, 30] });
        roadMessage = `Road distance: ${(route.distance / 1000).toFixed(2)} km`;

    } catch (error) {
        console.error("Routing error:", error);
        if (key !== roadKey) return;
        roadKey = "";   // try again on the next redraw
        roadMessage = "Road route unavailable. Dashed line is straight-line only.";
    }

    if (messageElement) messageElement.textContent = roadMessage;
}


function renderEnrouteMap(stopPlan) {

    const mapElement = document.getElementById("routeMap");
    const messageElement = document.getElementById("mapMessage");

    if (!mapElement) return;

    if (typeof L === "undefined") {
        if (messageElement) {
            messageElement.textContent =
                "Leaflet could not be loaded.";
        }
        return;
    }

    if (!Array.isArray(stopPlan) || stopPlan.length === 0) {
        if (messageElement) {
            messageElement.textContent =
                "No route information is available yet.";
        }
        return;
    }

    // Create the map only once
    if (!enRouteMap) {

        enRouteMap = L.map("routeMap");

        L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors"
            }
        ).addTo(enRouteMap);
    }

    // Remove previous markers
    enRouteMarkers.forEach(marker => {
        enRouteMap.removeLayer(marker);
    });

    enRouteMarkers = [];

    const routeCoordinates = [];

    stopPlan.forEach((stop, index) => {

        const lat = Number(stop.lat ?? stop.latitude);
        const lng = Number(stop.lng ?? stop.longitude);

        // Skip stops without valid coordinates
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return;
        }

        const shouldStop = stop.should_stop === true;

        const marker = L.circleMarker([lat, lng], {
            radius: 9,
            color: "#0d6efd",
            weight: 2,
            fillColor: "#0d6efd",
            fillOpacity: shouldStop ? 1 : 0.25,
            opacity: shouldStop ? 1 : 0.25
        }).addTo(enRouteMap);

        const popup = document.createElement("div");
        popup.textContent =
            `Stop ${stop.stop_number ?? index + 1}` +
            (stop.name ? `: ${stop.name}` : "");
        marker.bindPopup(popup);

        enRouteMarkers.push(marker);
        routeCoordinates.push([lat, lng]);
    });

    // Draw the route along the roads
    if (routeCoordinates.length > 0) {

        drawRoadRoute(routeCoordinates, messageElement);

    } else if (messageElement) {
        messageElement.textContent =
            "Route stops do not contain valid coordinates.";
    }

    setTimeout(() => {
        enRouteMap.invalidateSize();
    }, 100);
}


// =========================================
// REFRESH INTERVAL
// =========================================

const REFRESH_INTERVAL = 3000;


// =========================================
// GLOBAL FRONTEND UTILITIES
// =========================================

window.JeepneyApp = {
    apiRequest,
    getData,
    postData,
    updateData,
    deleteData,
    showMessage,
    clearMessage,
    formatStop,
    renderEnrouteMap,
    REFRESH_INTERVAL
};