# Stack-Based Passenger Loading Planner for a Barangay Jeepney Terminal
 
A web app that shows how a stack (LIFO) data structure can decide where each passenger sits in a jeepney, so the passenger who gets off first sits nearest the door and nobody is blocked.
 
Course: Data Structures and Algorithms, BSCPE 2-1, Polytechnic University of the Philippines (Sta. Mesa)
 
## Live Website
 
Our website is published online: **<https://jeepney-planner-using-stack-final.onrender.com/>**
 
Open the link in any browser, on a computer or a phone. Sign in with any username and password, and choose Driver or Passenger. To try both views together, open the link in two windows and use a private (incognito) window for the second one. The sections below are for running the project on your own computer.
 
## Presentation Materials

- Paper Documentation PDF Format: [https://drive.google.com/file/d/1H806Pc0eiRnbr0FvRtTamZxZqRdmbIxl/view?usp=sharing](https://drive.google.com/file/d/1sKZuSGZ5IC_NkvI8dgAdE280kmP0CBaO/view?usp=drive_link)
- PPT presentation (Canva): https://canva.link/9l6k12j6jzuj788
- Recorded presentation (Google Drive): https://drive.google.com/file/d/1RQ16ocbyRnViboHnxH2tkT52tnpCFGQE/view
 
## Group Members
 
- Astoriano, Nash R.
- Domingo, Austine Jeizhen
- Esteron, Rachelle Ann
- Javier, John Gabriel N.
- Labatete, Leopoldo Ellise G.
- Martin, John Marvin G.
- Pladin, Mark Howie P.
- Roy, Khris Gabriel B.
- Valdez, Xian Alexander C.
 
## Project Description
 
In a jeepney, a passenger who sits deep inside can block the people who get off earlier. Our system prevents this with two stacks, one for the Left Bench and one for the Right Bench. The top of each stack is the seat nearest the exit.
 
**How seating works**
 
- A new passenger can sit on a bench only if their drop-off stop is the same as, or earlier than, the stop of the passenger on top. Otherwise they would block that person.
- The system tries the Left Bench first, then the Right Bench. If neither works, the passenger waits for the next jeepney.
- When a passenger gets off, the top of the stack is popped.
- Each bench holds up to 4 passengers.
 
**Features**
 
- Login with two roles: Driver and Passenger.
- Driver view: choose a fixed trip or build a custom trip by searching for places or clicking the map, add passengers, alight passengers, and see both benches, the next passenger to get off, and a live route map.
- Passenger view: see the route and request a seat for a chosen drop-off stop.
- The map draws the road route between stops, with the distance and driving time.
- The pages refresh every 3 seconds, so the driver and passenger views stay in sync.
 
**Built with:** Python, Flask, HTML, CSS, JavaScript, Bootstrap 5, Leaflet, OpenStreetMap.
 
## Installation
 
### Requirements
 
- Python 3.9 or newer ([python.org/downloads](https://www.python.org/downloads/))
- An internet connection (for the map, Bootstrap and fonts)
- A web browser such as Chrome or Edge
 
### Steps
 
1. Download or clone the project and open a terminal in the project folder, the one that contains `app.py`. In PyCharm, use **File > Open** and choose that folder, then open the Terminal tab.
 
2. (Optional but recommended) Create and activate a virtual environment.
 
   Windows (PowerShell):
 
   ```
   python -m venv venv
   venv\Scripts\activate
   ```
 
   macOS or Linux:
 
   ```
   python3 -m venv venv
   source venv/bin/activate
   ```
 
3. Install Flask:
 
   ```
   pip install flask
   ```
 
   If the project has a `requirements.txt`, you can run `pip install -r requirements.txt` instead.
 
## Running the Software
 
1. In the project folder, run:
 
   ```
   python app.py
   ```
 
2. When you see `Running on http://127.0.0.1:5000`, open that address in your browser: <http://127.0.0.1:5000>
 
3. Sign in. Any username and password are accepted. Choose **Driver** or **Passenger** in the "Login As" box.
 
4. To try both views together, open one window as Driver and a second window as Passenger. Use a private (incognito) window for the second one, because two normal tabs share one login.
 
5. Stop the server by pressing `Ctrl+C` in the terminal.
 
### Quick demo
 
1. As Driver, pick a fixed trip, or choose **Custom trip** and add stops by searching places or clicking the map.
2. Add passengers with different drop-off stops and watch them move between the Left and Right benches.
3. Click **Alight Next Passenger** to pop the top passenger from a bench.
4. As Passenger, choose a drop-off stop and click **Request Seat** to see which bench you are assigned.
 
### Using a local copy on a phone (same Wi-Fi or hotspot)
 
You can also just open the live website on the phone. To use your own local copy instead, in `app.py`, change the last line to `app.run(host="0.0.0.0", port=5000)`, restart the server, then open `http://<your-computer-ip>:5000` on the phone.
 
## Project Structure
 
```
app.py              Flask app: pages, login, logout
api.py              API: benches (stacks), routes, passengers
templates/          HTML pages (base, login, driver, passenger)
static/css/         style.css and theme.css
static/js/          app.js, login.js, driver.js, passenger.js
```
 
## Notes and Limitations
 
- Passengers, benches and routes are kept in memory, so they reset when the server restarts.
- Login is for demonstration only: any username and password work.
- The map, place search and road routes use free OpenStreetMap services, so they need internet and have fair-use limits.
- Only one trip is active at a time.
 
