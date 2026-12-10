import crypto from 'node:crypto';
import Incident from '../models/Incident.js';
import Resource from '../models/Resource.js';
import CrowdZone from '../models/CrowdZone.js';

const point = (coords) => ({ type: 'Point', coordinates: coords });
const distanceKm = (a, b) => {
  const rad = (v) => v * Math.PI / 180;
  const [lon1, lat1] = a; const [lon2, lat2] = b;
  const dLat = rad(lat2 - lat1); const dLon = rad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

async function findNearbyDuplicate(coords, fingerprint) {
  const since = new Date(Date.now() - 60_000);
  const withinRadius = { location: { $nearSphere: { $geometry: point(coords), $maxDistance: 25 } }, createdAt: { $gte: since }, status: { $nin: ['resolved'] } };
  // MongoDB geospatial query applies the 25 m radius and 60 s window.
  if (fingerprint) {
    const sameDevice = await Incident.findOne({ ...withinRadius, deviceFingerprint: fingerprint });
    if (sameDevice) return { incident: sameDevice, merge: true, reason: 'Repeated device within 25 m / 60 s', suspectedSpam: true };
  }
  // A nearby case from another device is a separate person; retain both SOS cases.
  const nearby = await Incident.findOne(withinRadius);
  return nearby ? { incident: nearby, merge: false, suspectedSpam: false } : null;
}

async function nearest(kind, coords) {
  try {
    return await Resource.findOne({ kind, onDuty: true, status: { $in: ['available', 'standby', 'online', 'on duty'] }, location: { $near: { $geometry: point(coords) } } });
  } catch { return null; }
}

async function resolveGhatZone(coords) {
  try {
    const pointGeometry = point(coords);
    const containingZone = await CrowdZone.findOne({ boundary: { $geoIntersects: { $geometry: pointGeometry } } });
    if (containingZone) return containingZone.name.split('·')[0].trim();
    const closestCamp = await Resource.findOne({ kind: 'camp', location: { $near: { $geometry: pointGeometry } } });
    return closestCamp?.zone || 'Godavari riverfront';
  } catch { return 'Godavari riverfront'; }
}

async function assignAmbulance(incident, crowdScore = 3) {
  const candidates = await Resource.find({ kind: 'ambulance', onDuty: true, status: { $in: ['available', 'standby'] } });
  if (!candidates.length) return null;
  const scored = candidates.map((resource) => {
    const roadKm = distanceKm(incident.location.coordinates, resource.location.coordinates) * 1.22;
    const density = Math.max(1, Math.min(10, Number(resource.crowdScore || crowdScore)));
    return { resource, roadKm, density, cost: roadKm + density * 2.5 };
  }).sort((a, b) => a.cost - b.cost);
  const chosen = scored[0];
  incident.dispatchCost = { roadDistanceKm: Number(chosen.roadKm.toFixed(2)), crowdDensityScore: chosen.density, crowdPenalty: Number((chosen.density * 2.5).toFixed(2)), total: Number(chosen.cost.toFixed(2)), formula: '(road km × 1.0) + (crowd score × 2.5)' };
  incident.ambulanceId = chosen.resource._id;
  chosen.resource.status = 'dispatched'; chosen.resource.assignedIncident = incident._id;
  await chosen.resource.save();
  return chosen.resource;
}

export async function processSos(payload, context = {}) {
  const coords = [Number(payload.longitude), Number(payload.latitude)];
  if (!coords.every(Number.isFinite) || Math.abs(coords[1]) > 90 || Math.abs(coords[0]) > 180) throw new Error('A valid GPS location is required.');
  const duplicate = await findNearbyDuplicate(coords, payload.deviceFingerprint);
  if (duplicate?.incident && duplicate.merge) {
    const incident = duplicate.incident;
    incident.duplicateCount += 1;
    incident.spamFlagged = incident.spamFlagged || duplicate.suspectedSpam;
    if (duplicate.suspectedSpam) incident.spamReason = duplicate.reason;
    incident.progress.push({ label: 'Repeat SOS merged into existing incident', at: new Date() });
    await incident.save();
    return { incident, merged: true, flagged: true };
  }

  const ipDigest = context.ip ? crypto.createHash('sha256').update(context.ip).digest('hex') : undefined;
  const recentIp = ipDigest ? await Incident.findOne({ clientIpHash: ipDigest, createdAt: { $gte: new Date(Date.now() - 60_000) } }).sort({ createdAt: -1 }) : null;
  const ghatZone = payload.ghatZone || await resolveGhatZone(coords);
  const incident = await Incident.create({
    incidentId: `GD-${Date.now().toString(36).toUpperCase()}`,
    category: payload.category || 'First-Aid', location: point(coords), ghatZone,
    patient: payload.profile || {}, gpsSource: payload.gpsSource || 'device GPS', deviceFingerprint: payload.deviceFingerprint, clientIpHash: ipDigest,
    spamFlagged: Boolean(recentIp), spamReason: recentIp ? 'IP cooldown review: another SOS in 60 seconds' : undefined,
    progress: [
      { label: payload.gpsSource === 'riverfront-area fallback' ? 'Request sent to Control Room · riverfront location estimate' : 'Request sent to Control Room · GPS locked', at: new Date() },
      ...(duplicate?.incident ? [{ label: `Separate nearby SOS retained · ${duplicate.incident.incidentId}`, at: new Date() }] : [])
    ]
  });
  const volunteer = await nearest('volunteer', coords);
  if (volunteer) {
    incident.volunteerId = volunteer._id; volunteer.status = 'alerted'; volunteer.assignedIncident = incident._id; await volunteer.save();
    const metres = Math.round(distanceKm(coords, volunteer.location.coordinates) * 1000);
    incident.progress.push({ label: `Nearby volunteer alerted · ${volunteer.name} · ${metres} m away`, at: new Date() });
  }
  const immediate = incident.category !== 'First-Aid';
  let ambulance = null; let police = null;
  if (immediate) {
    ambulance = await assignAmbulance(incident);
    police = await nearest('police', coords);
    if (police) { incident.policeId = police._id; police.status = 'dispatched'; police.assignedIncident = incident._id; await police.save(); }
    incident.status = 'dispatched';
    const dispatchLabel = ambulance && police ? 'Ambulance & Police dispatched' : `Emergency dispatch requested · ambulance ${ambulance ? 'assigned' : 'pending'} · police ${police ? 'assigned' : 'pending'}`;
    incident.progress.push({ label: dispatchLabel, at: new Date() });
  } else incident.status = volunteer ? 'volunteer_assigned' : 'new';
  await incident.save();
  return { incident, volunteer, ambulance, police, merged: false, flagged: incident.spamFlagged };
}

export async function escalateIncident(incident) {
  const ambulance = incident.ambulanceId ? await Resource.findById(incident.ambulanceId) : await assignAmbulance(incident);
  let police = incident.policeId ? await Resource.findById(incident.policeId) : await nearest('police', incident.location.coordinates);
  if (police && !incident.policeId) { incident.policeId = police._id; police.status = 'dispatched'; police.assignedIncident = incident._id; await police.save(); }
  incident.status = 'critical'; incident.assessment = 'CRITICAL';
  const escalationLabel = ambulance && police ? 'CRITICAL escalation · Ambulance & Police dispatched' : `CRITICAL escalation · ambulance ${ambulance ? 'assigned' : 'pending'} · police ${police ? 'assigned' : 'pending'}`;
  incident.progress.push({ label: escalationLabel, at: new Date() });
  await incident.save();
  return { ambulance, police };
}

export { distanceKm, point };
