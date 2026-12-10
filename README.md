# Godavari Response

A real-time emergency response and crowd-navigation command platform for Godavari Pushkaralu 2027 in Rajahmundry.

## Run locally

1. Install Node.js 20+ and MongoDB (local or Atlas).
2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`.
3. From this folder run `npm install`, then `npm run seed` and `npm run dev`.
4. Open the Vite URL shown in the terminal. The client also runs with its included sample data if the API is offline; live dispatch persistence and Socket.io require the server and MongoDB.

The client runs at port 5173 and the API at port 4000 by default. See `server/README.md` for API and event details.

Ambulance and police views request street geometry from the public OSRM routing service, with crowd-zone detours and an offline fallback path. Street routing needs browser network access.

## Pilgrim map locations

Edit `client/src/data/pilgrimMapLocations.js` to update the Pilgrim map shoreline, hospitals, camp candidates, and ambulance staging candidates. The map checks every marker against the east side of the supplied shoreline, and hides camp candidates within 500 metres of a listed hospital. Its editable style is `client/public/maps/positron-no-poi.json`; it removes restaurant and other POI layers. Map locations remain editable in the data file above.
## Safety and privacy

Public map responses omit patient coordinates. Exact incident locations are available only to the control room, police, and responders assigned to that incident. SOS is unauthenticated by design; deployments should add rate limits, audit retention, TLS, and operational review before handling real emergencies.
