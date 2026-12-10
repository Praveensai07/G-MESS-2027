# API and Socket.io

REST base path: `/api`.

- `GET /health` — server status.
- `GET /state?role=public|admin|police|volunteer|ambulance` — resources, crowd polygons, and active incidents. Public responses omit patient coordinates and identity.
- `GET /incidents?role=public|admin|police|volunteer|ambulance&resourceId=...` — incident list; volunteer and ambulance results require a matching assigned resource ID.
- `POST /incidents` — unauthenticated SOS; body: `{ category, latitude, longitude, ghatZone, deviceFingerprint, profile }`.
- `PATCH /incidents/:id/accept`, `/assessment`, and `/status` — response workflow updates.
- `PATCH /resources/:id/duty` — volunteer availability and GeoJSON `[longitude, latitude]` location.
- `PATCH /resources/:id/beds` — update a connected hospital’s emergency bed count; broadcasts `hospital:beds`.
- `POST /profiles` — save a responder or pilgrim profile.
- `POST /simulate` — create a demo incident for the control room.

Socket.io broadcasts `incident:new`, `incident:updated`, `dispatch:update`, `resource:location`, and `traffic:blocked`. The demo client joins the admin or police role room, or a responder resource room for assigned volunteer and ambulance updates. Public broadcasts contain status only and omit patient coordinates. Room claims are demo-only and must be backed by verified responder identity before deployment. Live GPS sharing should be enabled only for enrolled responders in a production deployment.

