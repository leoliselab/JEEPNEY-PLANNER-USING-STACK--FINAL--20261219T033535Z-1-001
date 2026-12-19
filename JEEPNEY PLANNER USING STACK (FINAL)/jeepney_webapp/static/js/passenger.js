// =========================================
// PASSENGER DASHBOARD
// =========================================

// Get HTML elements
const requestForm = document.getElementById("passengerRequestForm");
const passengerName = document.getElementById("passengerName");
const passengerStop = document.getElementById("passengerStop");

const formMessage = document.getElementById("passengerFormMessage");

const assignmentEmpty = document.getElementById("assignmentEmpty");
const assignmentResult = document.getElementById("assignmentResult");

const assignmentStatus = document.getElementById("assignmentStatus");
const assignedName = document.getElementById("assignedName");
const assignedStop = document.getElementById("assignedStop");
const assignedBench = document.getElementById("assignedBench");
const assignmentDescription = document.getElementById("assignmentDescription");


// =========================================
// ROUTE (galing sa server, pinapalitan ng driver)
// =========================================

let lastRoute = "";

function drawRoute(route) {

    // Redraw lang pag nagbago ang route
    const key = JSON.stringify(route);
    if (key === lastRoute) return;
    lastRoute = key;

    // Route overview
    const box = document.getElementById("routeStopsBox");
    box.replaceChildren();

    route.stops.forEach(function(stop, index) {
        if (index > 0) {
            const line = document.createElement("span");
            line.className = "passenger-route-line";
            box.appendChild(line);
        }

        const item = document.createElement("div");
        item.className = "passenger-route-stop";

        const number = document.createElement("span");
        number.className = "passenger-stop-number";
        number.textContent = String(stop.stop).padStart(2, "0");

        const label = document.createElement("span");
        label.textContent = stop.name;

        item.append(number, label);
        box.appendChild(item);
    });

    document.getElementById("routeTag").textContent =
        (route.type === "fixed" ? "FIXED" : "CUSTOM") + " · " +
        route.name.toUpperCase() + " · " + route.stops.length + " STOPS";

    // Drop-off dropdown (tinatandaan ang napili)
    const previous = passengerStop.value;
    const placeholder = new Option("Select your destination", "");
    placeholder.disabled = true;
    placeholder.selected = true;

    passengerStop.replaceChildren(placeholder, ...route.stops.map(function(stop) {
        return new Option(
            "Stop " + String(stop.stop).padStart(2, "0") + " - " + stop.name, stop.stop);
    }));

    if (route.stops.some(function(stop) { return String(stop.stop) === previous; })) {
        passengerStop.value = previous;
    }
}

async function loadRoute() {
    try {
        drawRoute(await getData("/route"));
    } catch (error) {
        formMessage.textContent = error.message;
        formMessage.className = "passenger-form-message error";
    }
}


// =========================================
// DISPLAY REQUEST RESULT
// =========================================

function showAssignment(passenger, result) {

    assignmentEmpty.hidden = true;
    assignmentResult.hidden = false;

    if (result.success) {

        assignmentStatus.textContent = "REQUEST ACCEPTED";
        assignmentStatus.style.color = "#a8c7b9";

        assignedName.textContent = passenger.name;

        assignedStop.textContent =
            "STOP " + String(passenger.stop).padStart(2, "0");

        assignedBench.textContent = result.bench.toUpperCase();

        assignmentDescription.textContent =
            "Your seat request was accepted. Please proceed to your assigned bench.";

    } else {

        assignmentStatus.textContent = "NO AVAILABLE SEAT";
        assignmentStatus.style.color = "#d7a3a3";

        assignedName.textContent = passenger.name;

        assignedStop.textContent =
            "STOP " + String(passenger.stop).padStart(2, "0");

        assignedBench.textContent = "NOT ASSIGNED";

        assignmentDescription.textContent =
            "Both benches are currently unable to accept your request. Please wait for the next jeepney.";
    }
}


// =========================================
// FORM SUBMISSION
// =========================================

if (requestForm) {

    // Nilagyan ng async kasi maghihintay ng sagot sa API
    requestForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const name = passengerName.value.trim();
        const stop = Number(passengerStop.value);

        // Check passenger name
        if (name === "") {
            formMessage.textContent = "Please enter your name.";
            formMessage.className = "passenger-form-message error";
            return;
        }

        // Check drop-off stop
        if (!Number.isInteger(stop) || stop < 1 || stop > 8) {
            formMessage.textContent = "Please select a valid drop-off stop.";
            formMessage.className = "passenger-form-message error";
            return;
        }

        // Create passenger record
        const passenger = {
            name: name,
            stop: stop
        };

        // Humingi ng upuan sa API
        try {
            // Ipadala yung info ng pasahero tapos hintayin yung sagot
            const data = await postData("/passengers", passenger);

            // Pag tinanggap, ipakita kung saang bench siya
            showAssignment(passenger, { success: true, bench: data.bench });

            // Success message
            formMessage.textContent = "Your seat request has been accepted.";
            formMessage.className = "passenger-form-message success";

            // I-clear yung stop para makapag-request ulit
            passengerStop.value = "";

        // Pag tinanggihan o may error
        } catch (error) {

            // Pag parehong bench ayaw, ipakitang walang upuan
            if (error.message.startsWith("No bench available")) {
                showAssignment(passenger, { success: false, bench: null });
            }

            // Ipakita yung dahilan galing sa server
            formMessage.textContent = error.message;
            formMessage.className = "passenger-form-message error";
        }

    });

}


// Load agad, tapos i-check every 3 seconds kung pinalitan ng driver ang route
loadRoute();
setInterval(loadRoute, REFRESH_INTERVAL);
