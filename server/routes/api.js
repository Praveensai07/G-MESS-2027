import { Router } from 'express';
import Incident from '../models/Incident.js';
import Resource from '../models/Resource.js';
import CrowdZone from '../models/CrowdZone.js';
import User from '../models/User.js';
import { escalateIncident, processSos } from '../services/dispatchEngine.js';
import { emitEvent } from '../socket.js';

const router = Router();
const cleanIncident = (doc, reveal = false) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (!reveal) {
    for (const key of ['location', 'patient', 'deviceFingerprint', 'clientIpHash', 'volunteerId', 'ambulanceId', 'policeId', 'destinationFacilityId', 'dispatchCost']) delete obj[key];
  }
  return obj;
};

router.get('/health', (_req, res) => res.json({ ok: true, service: 'godavari-response-api', time: new Date().toISOString() }));
router.get('/state', async (req, res, next) => {
  try {
    const role = req.query.role || 'public';
    const reveal = ['admin', 'police', 'volunteer', 'ambulance'].includes(role);
    const [resources, zones, incidents] = await Promise.all([
      Resource.find({}).lean(), CrowdZone.find({}).lean(),
      Incident.find(role === 'admin' ? {} : { status: { $ne: 'resolved' } }).sort({ createdAt: -1 }).limit(50)
    ]);
    const assignedResourceId = role === 'volunteer'
      ? incidents.find((i) => i.volunteerId)?.volunteerId
      : role === 'ambulance' ? incidents.find((i) => i.ambulanceId)?.ambulanceId : null;
    const responder = ['volunteer', 'ambulance'].includes(role)
      ? resources.find((r) => r.kind === role && String(r._id) === String(assignedResourceId) && r.onDuty)
        || resources.find((r) => r.kind === role && r.onDuty && ['available', 'standby', 'online', 'alerted', 'dispatched'].includes(r.status))
      : null;
    const visibleIncidents = role === 'volunteer'
      ? incidents.filter((i) => responder && String(i.volunteerId) === String(responder._id))
      : role === 'ambulance'
        ? incidents.filter((i) => responder && String(i.ambulanceId) === String(responder._id))
        : role === 'police'
          ? incidents.filter((i) => i.policeId || i.category === 'Police Assistance' || ['critical', 'traffic_blocked'].includes(i.status))
          : incidents;
    res.json({ resources, zones, responderId: responder?._id, incidents: visibleIncidents.map((i) => cleanIncident(i, reveal)), privacy: { patientCoordinatesVisible: reveal } });
  } catch (error) { next(error); }
});

router.post('/incidents', async (req, res, next) => {
  try {
    const result = await processSos(req.body, { ip: req.ip });
    // The anonymous requester gets progress and the case ID, never a patient pin.
    const incident = cleanIncident(result.incident, false);
    emitEvent(result.merged ? 'incident:updated' : 'incident:new', { incident, assignments: { volunteer: result.volunteer, ambulance: result.ambulance, police: result.police }, merged: result.merged }, incident.incidentId);
    res.status(result.merged ? 200 : 201).json({ ...incident, merged: result.merged, flagged: result.flagged });
  } catch (error) { next(error); }
});

router.get('/incidents', async (req, res, next) => {
  try {
    const role = req.query.role || 'public';
    const query = {};
    if (role === 'police') query.$or = [{ category: 'Police Assistance' }, { status: { $in: ['critical', 'traffic_blocked'] } }, { policeId: { $exists: true, $ne: null } }];
    if (role === 'volunteer') {
      const responder = req.query.resourceId ? await Resource.findOne({ _id: req.query.resourceId, kind: 'volunteer' }) : null;
      if (!responder) return res.json([]);
      query.volunteerId = responder._id;
    }
    if (role === 'ambulance') {
      const responder = req.query.resourceId ? await Resource.findOne({ _id: req.query.resourceId, kind: 'ambulance' }) : null;
      if (!responder) return res.json([]);
      query.ambulanceId = responder._id;
    }
    const rows = await Incident.find(query).sort({ createdAt: -1 }).limit(100);
    res.json(rows.map((row) => cleanIncident(row, role !== 'public')));
  } catch (error) { next(error); }
});

router.patch('/incidents/:id/accept', async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ $or: [{ _id: req.params.id }, { incidentId: req.params.id }] });
    if (!incident) return res.status(404).json({ error: 'Incident not found.' });
    incident.status = 'accepted'; incident.progress.push({ label: `${req.body.name || 'Volunteer'} accepted the request`, at: new Date() }); await incident.save();
    emitEvent('incident:updated', { incident: cleanIncident(incident, true) }, incident.incidentId);
    res.json(cleanIncident(incident, true));
  } catch (error) { next(error); }
});

router.patch('/incidents/:id/assessment', async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ $or: [{ _id: req.params.id }, { incidentId: req.params.id }] });
    if (!incident) return res.status(404).json({ error: 'Incident not found.' });
    incident.assessment = req.body.assessment;
    incident.status = req.body.assessment === 'CRITICAL' ? 'critical' : req.body.assessment === 'Urgent' ? 'urgent' : 'accepted';
    if (req.body.assessment === 'CRITICAL') await escalateIncident(incident);
    else { incident.progress.push({ label: `Assessment recorded · ${req.body.assessment}`, at: new Date() }); await incident.save(); }
    emitEvent('incident:updated', { incident: cleanIncident(incident, true) }, incident.incidentId);
    emitEvent('dispatch:update', { incident: cleanIncident(incident, true), escalation: req.body.assessment === 'CRITICAL' }, incident.incidentId);
    res.json(cleanIncident(incident, true));
  } catch (error) { next(error); }
});

router.patch('/incidents/:id/destination', async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ $or: [{ _id: req.params.id }, { incidentId: req.params.id }] });
    if (!incident) return res.status(404).json({ error: 'Incident not found.' });
    const facility = await Resource.findById(req.body.destinationFacilityId);
    if (!facility || !['hospital', 'camp'].includes(facility.kind)) return res.status(404).json({ error: 'Receiving facility not found.' });
    const needsHospital = ['critical', 'urgent'].includes(String(incident.status).toLowerCase())
      || ['critical', 'urgent'].includes(String(incident.assessment || '').toLowerCase())
      || ['severe', 'critical emergency'].includes(String(incident.category).toLowerCase());
    if (needsHospital && facility.kind !== 'hospital') return res.status(409).json({ error: 'Critical cases must be routed to a hospital.' });
    if (facility.kind === 'hospital' && Number(facility.bedsAvailable) === 0) return res.status(409).json({ error: 'The selected hospital has no reported available beds.' });
    incident.destinationFacilityId = facility._id;
    incident.destinationFacilitySource = req.body.destinationFacilitySource === 'operator' ? 'operator' : 'recommended';
    incident.progress.push({ label: 'Receiving destination selected · ' + facility.name + ' · ' + incident.destinationFacilitySource, at: new Date() });
    await incident.save();
    emitEvent('incident:updated', { incident: cleanIncident(incident, true) }, incident.incidentId);
    res.json(cleanIncident(incident, true));
  } catch (error) { next(error); }
});

router.patch('/incidents/:id/status', async (req, res, next) => {
  try {
    const incident = await Incident.findOne({ $or: [{ _id: req.params.id }, { incidentId: req.params.id }] });
    if (!incident) return res.status(404).json({ error: 'Incident not found.' });
    incident.status = req.body.status;
    const labels = { en_route: 'Ambulance en route to patient', onboard: 'Patient onboard', hospital: 'Arrived at hospital', resolved: 'Incident resolved', police_en_route: 'Police acknowledged & en route', corridor: 'Green corridor activated', secured: 'Ghat zone secured', traffic_blocked: 'Traffic blocked · Control Room notified' };
    incident.progress.push({ label: labels[req.body.status] || `Status updated · ${req.body.status}`, at: new Date() });
    if (req.body.status === 'resolved') {
      await Resource.updateMany({ assignedIncident: incident._id }, { $set: { status: 'available', assignedIncident: null } });
    }
    await incident.save();
    emitEvent('incident:updated', { incident: cleanIncident(incident, true) }, incident.incidentId);
    if (req.body.status === 'traffic_blocked') emitEvent('traffic:blocked', { incident: cleanIncident(incident, true) }, incident.incidentId);
    res.json(cleanIncident(incident, true));
  } catch (error) { next(error); }
});

router.patch('/resources/:id/duty', async (req, res, next) => {
  try {
    const update = { onDuty: Boolean(req.body.onDuty), status: req.body.onDuty ? 'available' : 'offline', updatedAt: new Date() };
    if (Array.isArray(req.body.coordinates)) update.location = { type: 'Point', coordinates: req.body.coordinates.map(Number) };
    const resource = await Resource.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!resource) return res.status(404).json({ error: 'Resource not found.' });
    emitEvent('resource:location', resource);
    res.json(resource);
  } catch (error) { next(error); }
});

router.patch('/resources/:id/beds', async (req, res, next) => {
  try {
    const bedsAvailable = Number(req.body.bedsAvailable);
    if (!Number.isInteger(bedsAvailable) || bedsAvailable < 0 || bedsAvailable > 500) return res.status(400).json({ error: 'bedsAvailable must be an integer from 0 to 500.' });
    const resource = await Resource.findOneAndUpdate({ _id: req.params.id, kind: 'hospital' }, { bedsAvailable, updatedAt: new Date() }, { new: true });
    if (!resource) return res.status(404).json({ error: 'Hospital resource not found.' });
    const update = { resourceId: String(resource._id), name: resource.name, bedsAvailable: resource.bedsAvailable, status: resource.status };
    emitEvent('hospital:beds', update);
    res.json(update);
  } catch (error) { next(error); }
});

router.post('/profiles', async (req, res, next) => {
  try {
    const profile = await User.findOneAndUpdate({ phone: req.body.phone || 'local-anonymous' }, { ...req.body, updatedAt: new Date() }, { upsert: true, new: true, runValidators: true });
    res.json(profile);
  } catch (error) { next(error); }
});

const responseShoreline = [[17.0221, 81.7687], [17.0006, 81.7681], [16.9898, 81.7753]];
function isTownSide(lat, lon) {
  for (let i = 0; i < responseShoreline.length - 1; i += 1) {
    const [latA, lonA] = responseShoreline[i]; const [latB, lonB] = responseShoreline[i + 1];
    if (lat < Math.min(latA, latB) || lat > Math.max(latA, latB)) continue;
    const shorelineLon = lonA + ((lat - latA) / (latB - latA)) * (lonB - lonA);
    return lon >= shorelineLon + 0.00055;
  }
  return false;
}
function randomPointInZone(zone) {
  const ring = zone?.boundary?.coordinates?.[0] || [];
  if (ring.length < 3) return [81.7867, 17.0012];
  const lons = ring.map(([lon]) => lon); const lats = ring.map(([, lat]) => lat);
  const minLon = Math.min(...lons); const maxLon = Math.max(...lons); const minLat = Math.min(...lats); const maxLat = Math.max(...lats);
  const inside = (lon, lat) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi) hit = !hit;
    }
    return hit;
  };
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const lon = minLon + Math.random() * (maxLon - minLon); const lat = minLat + Math.random() * (maxLat - minLat);
    if (inside(lon, lat) && isTownSide(lat, lon)) return [lon, lat];
  }
  return ring.reduce((sum, [lon, lat]) => [sum[0] + lon / ring.length, sum[1] + lat / ring.length], [0, 0]);
}
router.post('/simulate', async (req, res, next) => {
  try {
    const zones = await CrowdZone.find({}).lean();
    const zone = zones[Math.floor(Math.random() * zones.length)];
    const [longitude, latitude] = randomPointInZone(zone);
    const result = await processSos({ category: req.body.category || 'Severe', latitude, longitude, ghatZone: zone?.name || 'Pushkar Ghat', deviceFingerprint: `demo-${Date.now()}`, profile: { fullName: 'Demo Pilgrim' } }, { ip: 'simulation' });
    emitEvent('incident:new', { incident: cleanIncident(result.incident, true), assignments: { volunteer: result.volunteer, ambulance: result.ambulance, police: result.police } }, result.incident.incidentId);
    res.status(201).json(cleanIncident(result.incident, false));
  } catch (error) { next(error); }
});

router.get('/crowd', async (_req, res, next) => { try { res.json(await CrowdZone.find({}).lean()); } catch (error) { next(error); } });
export default router;
