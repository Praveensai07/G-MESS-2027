let io;

export function attachSocket(server, options = {}) {
  return import('socket.io').then(({ Server }) => {
    io = new Server(server, { cors: { origin: options.origin || '*', methods: ['GET', 'POST', 'PATCH'] } });
    io.on('connection', (socket) => {
      // The role room is used by the in-app demo switcher. Real deployments
      // should replace this role claim with a verified responder identity.
      socket.on('join:role', (role) => {
        const allowed = ['admin', 'police'];
        if (allowed.includes(role)) socket.join(`role:${role}`);
      });
      socket.on('join:resource', (resourceId) => {
        if (typeof resourceId === 'string' && resourceId.length >= 8 && resourceId.length <= 32) socket.join(`resource:${resourceId}`);
      });
    });
    return io;
  });
}

function publicView(payload) {
  const source = payload?.toObject?.() || payload;
  const safe = { ...source };
  const scrub = (incident) => {
    if (!incident || typeof incident !== 'object') return incident;
    const result = incident.toObject?.() || { ...incident };
    for (const key of ['location', 'patient', 'deviceFingerprint', 'clientIpHash', 'volunteerId', 'ambulanceId', 'policeId', 'dispatchCost']) delete result[key];
    return result;
  };
  if (safe.incident) safe.incident = scrub(safe.incident);
  if (Array.isArray(safe.incidents)) safe.incidents = safe.incidents.map(scrub);
  // Assignment records contain live resource locations and stay in role rooms.
  if (safe.assignments) delete safe.assignments;
  if (safe.kind && safe.location) delete safe.location;
  return safe;
}

export function emitEvent(event, payload, incidentId) {
  if (!io) return;
  // Public subscribers receive status only, never an exact patient pin.
  io.emit(event, publicView(payload));
  const incident = payload?.incident || payload;
  const assignments = payload?.assignments || {};
  io.to('role:admin').emit(event, payload);
  if (incident?.policeId || assignments.police || incident?.category === 'Police Assistance' || incident?.status === 'critical' || incident?.status === 'traffic_blocked') io.to('role:police').emit(event, payload);
  const volunteerId = incident?.volunteerId || assignments.volunteer?._id;
  const ambulanceId = incident?.ambulanceId || assignments.ambulance?._id;
  if (volunteerId) io.to(`resource:${String(volunteerId)}`).emit(event, payload);
  if (ambulanceId) io.to(`resource:${String(ambulanceId)}`).emit(event, payload);
}

export function getIO() { return io; }
