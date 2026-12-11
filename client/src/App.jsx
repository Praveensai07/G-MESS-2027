import React, { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { renderToStaticMarkup } from 'react-dom/server';
import { io } from 'socket.io-client';
import {
  MIN_CAMP_HOSPITAL_DISTANCE_KM, PILGRIM_AMBULANCES, PILGRIM_CAMPS, PILGRIM_HOSPITALS,
  PILGRIM_SHORELINE, SHORELINE_LAND_BUFFER_DEGREES
} from './data/pilgrimMapLocations.js';
import {
  Activity, Ambulance, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Bell, Check, CheckCircle2,
  ChevronDown, CircleHelp, Clock3, Cross, ExternalLink, Filter, HeartPulse, Hospital, LocateFixed,
  Map as MapIcon, MapPin, Menu, Navigation, Phone, PhoneCall, Plus, Radio, RefreshCw, Route, Search,
  Shield, ShieldAlert, ShieldCheck, Siren, SlidersHorizontal, Sparkles, Tent, UserRound, UserRoundCheck,
  Users, X, Zap
} from 'lucide-react';

setWorkerUrl(maplibreWorkerUrl);
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SOCKET = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';
function apiFetch(path, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(`${API}${path}`, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}
const CENTER = [17.0005, 81.7850];
const ROLE_LABELS = { public: 'Public view', pilgrim: 'Pilgrim', volunteer: 'Volunteer', admin: 'Control room', ambulance: 'Ambulance', police: 'Police' };
const ROLE_TAB = { pilgrim: 'Emergency SOS', volunteer: 'Active Cases', admin: 'Command Center', ambulance: 'Active Dispatch', police: 'Police Cases' };
const CATEGORIES = ['First-Aid', 'Severe', 'Critical Emergency', 'Police Assistance'];
const KIND_ICON = { ambulance: Ambulance, camp: Tent, hospital: Hospital, volunteer: UserRoundCheck, police: Shield };
const KIND_LABEL = { ambulance: 'Ambulances', camp: 'Medical camps', hospital: 'Hospitals', volunteer: 'Volunteers', police: 'Police units' };
const FILTERS = [
  { kind: 'ambulance', label: 'Ambulances', Icon: Ambulance },
  { kind: 'camp', label: 'Medical camps', Icon: Tent },
  { kind: 'hospital', label: 'Hospitals', Icon: Hospital },
  { kind: 'volunteer', label: 'Nearby volunteers', Icon: Users }
];

const seedResources = [
  { _id: 'a1', name: 'Ambulance 01 · GGH', kind: 'ambulance', coordinates: [81.7837, 17.0056], zone: 'Government General Hospital', status: 'available', crowdScore: 2 },
  { _id: 'a2', name: 'Ambulance 02 · Pushkar', kind: 'ambulance', coordinates: [81.7901, 17.0001], zone: 'Pushkar Ghat', status: 'standby', crowdScore: 7 },
  { _id: 'a3', name: 'Ambulance 03 · Dowleswaram', kind: 'ambulance', coordinates: [81.7892, 16.9587], zone: 'Dowleswaram', status: 'available', crowdScore: 3 },
  { _id: 'a4', name: 'Ambulance 04 · Bommuru', kind: 'ambulance', coordinates: [81.8018, 17.0124], zone: 'Bommuru', status: 'available', crowdScore: 4 },
  { _id: 'c1', name: 'First Aid · Pushkar Ghat', kind: 'camp', coordinates: [81.7864, 17.0007], zone: 'Pushkar Ghat', status: 'open' },
  { _id: 'c2', name: 'Medical Camp · Kotilingala', kind: 'camp', coordinates: [81.7839, 17.0069], zone: 'Kotilingala Ghat', status: 'open' },
  { _id: 'c3', name: 'Saraswati Ghat Aid Post', kind: 'camp', coordinates: [81.7893, 16.9957], zone: 'Saraswati Ghat', status: 'open' },
  { _id: 'c4', name: 'River View Aid Camp', kind: 'camp', coordinates: [81.7768, 17.0107], zone: 'Vemagiri', status: 'open' },
  { _id: 'c5', name: 'Bommuru First Aid Post', kind: 'camp', coordinates: [81.8056, 17.0218], zone: 'Bommuru', status: 'open' },
  { _id: 'c6', name: 'Dhavaleswaram Medical Camp', kind: 'camp', coordinates: [81.7972, 16.9776], zone: 'Dhavaleswaram', status: 'open' },
  { _id: 'h1', name: 'Government General Hospital', kind: 'hospital', coordinates: [81.7837, 17.0056], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { _id: 'h2', name: 'Area Hospital · Dowleswaram', kind: 'hospital', coordinates: [81.7883, 16.9601], zone: 'Dowleswaram', bedsAvailable: 7, status: 'connected' },
  { _id: 'h3', name: 'Bommuru Community Hospital', kind: 'hospital', coordinates: [81.8074, 17.0186], zone: 'Bommuru', bedsAvailable: 14, status: 'connected' },
  { _id: 'h5', name: 'Kadiyapulanka Care Hospital', kind: 'hospital', coordinates: [81.7978, 16.9862], zone: 'Kadiyapulanka', bedsAvailable: 12, status: 'connected' },
  { _id: 'h6', name: 'KIMS Hospital', kind: 'hospital', coordinates: [81.7895, 17.0067], zone: 'Rajahmundry', status: 'listed' },
  { _id: 'h8', name: 'Smart Emergency Hospitals', kind: 'hospital', coordinates: [81.7851, 17.0002], zone: 'Rajahmundry', status: 'listed' },
  { _id: 'h9', name: 'Sri Ganga Emergency & Multispeciality Hospital', kind: 'hospital', coordinates: [81.7892, 17.0015], zone: 'Rajahmundry', status: 'listed' },
  { _id: 'h10', name: "Gangina Mother and Children's Hospital", kind: 'hospital', coordinates: [81.7715, 17.0005], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { _id: 'h11', name: 'SAI HOSPITALS', kind: 'hospital', coordinates: [81.7758, 17.0005], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { _id: 'h12', name: 'Royal Hospital', kind: 'hospital', coordinates: [81.7745, 17.0005], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { _id: 'h13', name: 'Vaddadi Hospital', kind: 'hospital', coordinates: [81.7782, 17.0041], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { _id: 'p1', name: 'Police Post · Pushkar', kind: 'police', coordinates: [81.7871, 16.9987], zone: 'Pushkar Ghat', status: 'on duty' },
  { _id: 'p2', name: 'Police Post · Dowleswaram', kind: 'police', coordinates: [81.7914, 16.9612], zone: 'Dowleswaram', status: 'on duty' }
];
function makeCrowdZone(_id, name, neighborhood, latitude, longitude, level, densityScore, latHalfSpan, lonHalfSpan) {
  return {
    _id, name, neighborhood, level, densityScore,
    points: [
      [latitude - latHalfSpan, longitude - lonHalfSpan],
      [latitude - latHalfSpan, longitude + lonHalfSpan],
      [latitude + latHalfSpan, longitude + lonHalfSpan],
      [latitude + latHalfSpan, longitude - lonHalfSpan]
    ]
  };
}
// Point locations use approximate hotspot extents; the Kotilingala/Gautami corridor preserves the supplied latitude range.
const seedZones = [
  makeCrowdZone('z1', 'Shyamala Centre (Main Road)', 'Innespeta, Rajamahendravaram', 17.0016, 81.7797, 'high', 8, 0.0030, 0.0031),
  makeCrowdZone('z2', 'Kota Gummam (Main Road)', 'Mangalavaripeta, Rajamahendravaram', 16.9944, 81.7761, 'high', 8, 0.0030, 0.0031),
  makeCrowdZone('z3', 'Town Hall Road Market', 'Old Rajahmundry Area, Rajamahendravaram', 16.9959, 81.7725, 'high', 8, 0.0030, 0.0031),
  makeCrowdZone('z4', 'Lingampeta Fish Market', 'Aryapuram, Rajamahendravaram', 17.0145, 81.7738, 'moderate', 7, 0.0023, 0.0024),
  makeCrowdZone('z5', 'Pushkar Ghat', 'Mangalavaripeta sector, Rajamahendravaram', 17.0006, 81.7681, 'critical', 10, 0.0037, 0.0038),
  // makeCrowdZone('z6', 'Saraswati Ghat', 'Tyagaraja Nagar sector, Rajamahendravaram', 16.9918, 81.7687, 'high', 9, 0.0032, 0.0034),
  makeCrowdZone('z7', 'Kotilingala & Gautami Ghats', 'Riverfront Temple Corridor, Rajamahendravaram', 17.0075, 81.7680, 'high', 9, 0.0025, 0.0008)
];
const seedIncidents = [
  { _id: 'i1', incidentId: 'GD-27A4F1', category: 'Severe', status: 'dispatched', ghatZone: seedZones[4].name, location: { coordinates: randomPointInZone(seedZones[4]).slice().reverse() }, createdAt: new Date(Date.now() - 4 * 60000).toISOString(), dispatchCost: { roadDistanceKm: 1.42, crowdDensityScore: 3, crowdPenalty: 7.5, total: 8.92 } },
  { _id: 'i2', incidentId: 'GD-27A4D8', category: 'First-Aid', status: 'volunteer_assigned', ghatZone: seedZones[5].name, location: { coordinates: randomPointInZone(seedZones[5]).slice().reverse() }, createdAt: new Date(Date.now() - 9 * 60000).toISOString() },
  { _id: 'i3', incidentId: 'GD-27A4B2', category: 'Police Assistance', status: 'en_route', ghatZone: seedZones[1].name, location: { coordinates: randomPointInZone(seedZones[1]).slice().reverse() }, createdAt: new Date(Date.now() - 13 * 60000).toISOString() }
];

function normalizeResource(resource) {
  const coords = resource.coordinates || resource.location?.coordinates || [81.785, 17.0005];
  return { ...resource, coordinates: coords };
}
function normalizeIncident(incident) {
  const coords = incident.location?.coordinates || incident.coordinates || [81.7867, 17.0012];
  return { ...incident, location: { type: 'Point', coordinates: coords } };
}
function getSavedProfile() {
  try { return JSON.parse(localStorage.getItem('godavari-profile') || '{}'); } catch { return {}; }
}
function getFingerprint() {
  try {
    let value = localStorage.getItem('godavari-device-id');
    if (!value) { value = globalThis.crypto?.randomUUID?.() || `gd-${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem('godavari-device-id', value); }
    return value;
  } catch { return globalThis.crypto?.randomUUID?.() || `gd-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
}
function playDispatchAlert() {
  try {
    navigator.vibrate?.([140, 80, 180]);
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const gain = context.createGain(); gain.gain.setValueAtTime(.035, context.currentTime); gain.connect(context.destination);
    [740, 960].forEach((frequency, index) => {
      const oscillator = context.createOscillator(); oscillator.type = 'sine'; oscillator.frequency.value = frequency; oscillator.connect(gain);
      const start = context.currentTime + index * .19; oscillator.start(start); oscillator.stop(start + .12);
    });
    setTimeout(() => context.close(), 650);
  } catch { /* The visual priority banner remains available if audio is blocked. */ }
}
function ageText(iso) {
  const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m ago` : `${Math.floor(mins / 60)}h ago`;
}
function coordsOf(item) { const c = item.location?.coordinates || item.coordinates || [81.785, 17.0005]; return [c[1], c[0]]; }
function distanceKmBetween(a, b) {
  const rad = (v) => v * Math.PI / 180;
  const dLat = rad(b[0] - a[0]); const dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
function requiresHospitalResponse(incident) {
  const status = String(incident?.status || '').toLowerCase();
  const assessment = String(incident?.assessment || '').toLowerCase();
  const category = String(incident?.category || '').toLowerCase();
  return ['critical', 'urgent'].includes(status) || ['critical', 'urgent'].includes(assessment) || ['severe', 'critical emergency'].includes(category);
}
function zonePolygon(zone) {
  return zone.points || zone.boundary?.coordinates?.[0]?.map(([lon, lat]) => [lat, lon]) || [];
}
function randomPointInZone(zone) {
  const polygon = zonePolygon(zone);
  if (polygon.length < 3) return polygon[0] || CENTER;
  const minLat = Math.min(...polygon.map(([lat]) => lat)); const maxLat = Math.max(...polygon.map(([lat]) => lat));
  const minLon = Math.min(...polygon.map(([, lon]) => lon)); const maxLon = Math.max(...polygon.map(([, lon]) => lon));
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const point = [minLat + Math.random() * (maxLat - minLat), minLon + Math.random() * (maxLon - minLon)];
    if (insidePolygon(point, polygon) && isOnTownSideOfShoreline({ lat: point[0], lng: point[1] })) return point;
  }
  const center = polygon.reduce((sum, point) => [sum[0] + point[0] / polygon.length, sum[1] + point[1] / polygon.length], [0, 0]);
  return isOnTownSideOfShoreline({ lat: center[0], lng: center[1] }) ? center : [17.0006, 81.7690];
}function zoneCircle(zone) {
  const polygon = zonePolygon(zone);
  if (!polygon.length) return null;
  const center = polygon.reduce((sum, point) => [sum[0] + point[0] / polygon.length, sum[1] + point[1] / polygon.length], [0, 0]);
  const score = Number(zone.densityScore) || 3;
  const baseRadius = zone.level === 'critical' ? 320 : zone.level === 'high' ? 280 : zone.level === 'moderate' ? 220 : 170;
  return { center, radius: Math.round(baseRadius + Math.max(0, score - 5) * 18) };
}
function insidePolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i]; const [yj, xj] = polygon[j];
    const crosses = (xi > point[1]) !== (xj > point[1]) && point[0] < ((yj - yi) * (point[1] - xi)) / ((xj - xi) || 1e-10) + yi;
    if (crosses) inside = !inside;
  }
  return inside;
}
function routeDetours(start, end, zones) {
  const detours = []; let cursor = start;
  for (const zone of zones.filter((z) => ['high', 'critical'].includes(z.level))) {
    const polygon = zonePolygon(zone);
    if (polygon.length < 3) continue;
    const crosses = Array.from({ length: 11 }, (_, i) => i / 10).some((t) => insidePolygon([cursor[0] + (end[0] - cursor[0]) * t, cursor[1] + (end[1] - cursor[1]) * t], polygon));
    if (!crosses) continue;
    const lats = polygon.map((p) => p[0]); const lons = polygon.map((p) => p[1]);
    const minLat = Math.min(...lats) - .00045; const maxLat = Math.max(...lats) + .00045;
    const minLon = Math.min(...lons) - .00045; const maxLon = Math.max(...lons) + .00045;
    const candidates = [[minLat, minLon], [minLat, maxLon], [maxLat, minLon], [maxLat, maxLon]];
    candidates.sort((a, b) => distanceKmBetween(cursor, a) + distanceKmBetween(a, end) - distanceKmBetween(cursor, b) - distanceKmBetween(b, end));
    const detour = candidates[0]; detours.push(detour); cursor = detour;
  }
  return detours;
}
function useCrowdAwareRoute(start, end, zones, waypoints = []) {
  const [routePlan, setRoutePlan] = useState({ points: start && end ? [start, end] : [], loading: false, distanceKm: null, durationMinutes: null, legDistancesKm: [], instruction: '' });
  const waypointsKey = JSON.stringify(waypoints);
  useEffect(() => {
    if (!start || !end) { setRoutePlan({ points: [], loading: false, distanceKm: null, durationMinutes: null, legDistancesKm: [], instruction: '' }); return undefined; }
    let cancelled = false;
    const via = routeDetours(start, end, zones);
    const stops = waypoints.length ? [start, ...JSON.parse(waypointsKey), end] : [start, ...via, end];
    const fallbackDistance = stops.slice(1).reduce((total, stop, i) => total + distanceKmBetween(stops[i], stop), 0);
    setRoutePlan({ points: stops, loading: true, distanceKm: fallbackDistance, durationMinutes: Math.max(1, Math.round(fallbackDistance / 24 * 60)), legDistancesKm: stops.slice(1).map((stop, index) => distanceKmBetween(stops[index], stop)), instruction: via.length ? 'Follow the clear approach around the high-footfall zone.' : 'Follow the marked riverfront route.' });
    const coordinates = stops.map(([lat, lon]) => `${lon},${lat}`).join(';');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=true`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Routing unavailable')))
      .then((data) => {
        const route = data.routes?.[0];
        if (!route || cancelled) return;
        const step = route.legs?.flatMap((leg) => leg.steps || []).find((item) => item.name && item.maneuver?.type !== 'depart');
        const modifier = step?.maneuver?.modifier;
        const instruction = step ? `${modifier ? `Turn ${modifier}` : 'Continue'}${step.name ? ` onto ${step.name}` : ''}` : 'Continue along the clear response corridor.';
        setRoutePlan({ points: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]), loading: false, distanceKm: route.distance / 1000, durationMinutes: Math.max(1, Math.round(route.duration / 60)), legDistancesKm: route.legs?.map((leg) => leg.distance / 1000) || [], instruction });
      })
      .catch(() => { if (!cancelled) setRoutePlan((current) => ({ ...current, loading: false })); })
      .finally(() => clearTimeout(timeout));
    return () => { cancelled = true; controller.abort(); clearTimeout(timeout); };
  }, [start?.[0], start?.[1], end?.[0], end?.[1], zones, waypointsKey]);
  return routePlan;
}
function iconMarkup(kind, active = false) {
  if (kind === 'hospital') {
    return L.divIcon({ className: 'map-pin-wrap hospital', html: '<span class="map-pin"><b>H</b></span>', iconSize: [34, 40], iconAnchor: [17, 35], popupAnchor: [0, -31] });
  }
  const Icon = KIND_ICON[kind] || MapPin;
  const svg = renderToStaticMarkup(createElement(Icon, { size: 17, strokeWidth: 2.1 }));
  return L.divIcon({ className: `map-pin-wrap ${kind}${active ? ' incident-pin' : ''}`, html: `<span class="map-pin">${svg}</span>`, iconSize: [34, 40], iconAnchor: [17, 35], popupAnchor: [0, -31] });
}
function incidentIcon() {
  const svg = renderToStaticMarkup(createElement(HeartPulse, { size: 18, strokeWidth: 2.4 }));
  return L.divIcon({ className: 'map-pin-wrap incident-pin', html: `<span class="map-pin">${svg}</span>`, iconSize: [36, 42], iconAnchor: [18, 38], popupAnchor: [0, -34] });
}

function shorelineLongitudeAt(latitude) {
  for (let index = 0; index < PILGRIM_SHORELINE.length - 1; index += 1) {
    const start = PILGRIM_SHORELINE[index]; const end = PILGRIM_SHORELINE[index + 1];
    if (latitude < Math.min(start.lat, end.lat) || latitude > Math.max(start.lat, end.lat)) continue;
    const ratio = (latitude - start.lat) / (end.lat - start.lat);
    return start.lng + ratio * (end.lng - start.lng);
  }
  return null;
}
function isOnTownSideOfShoreline(point) {
  const shorelineLng = shorelineLongitudeAt(point.lat);
  return shorelineLng !== null && point.lng >= shorelineLng + SHORELINE_LAND_BUFFER_DEGREES;
}
function distanceBetweenCoordinates(a, b) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(b.lat - a.lat); const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
function pilgrimMapIcon(kind) {
  const Icon = kind === 'ambulance' ? Ambulance : Tent;
  const glyph = kind === 'hospital' ? '<b>H</b>' : renderToStaticMarkup(createElement(Icon, { size: 17, strokeWidth: 2.2 }));
  return L.divIcon({ className: `pilgrim-map-icon ${kind}`, html: `<span class="pilgrim-map-pin ${kind}">${glyph}</span>`, iconSize: [36, 42], iconAnchor: [18, 37], popupAnchor: [0, -34] });
}

const safePilgrimHospitals = PILGRIM_HOSPITALS.filter(isOnTownSideOfShoreline);
const safePilgrimCamps = PILGRIM_CAMPS.filter((camp) => isOnTownSideOfShoreline(camp)
  && safePilgrimHospitals.every((hospital) => distanceBetweenCoordinates(camp, hospital) >= MIN_CAMP_HOSPITAL_DISTANCE_KM));
const safePilgrimAmbulances = PILGRIM_AMBULANCES.filter(isOnTownSideOfShoreline);
const pilgrimMapBounds = [
  ...PILGRIM_SHORELINE.map(({ lat, lng }) => [lat, lng]),
  ...safePilgrimHospitals.map(({ lat, lng }) => [lat, lng]),
  ...safePilgrimCamps.map(({ lat, lng }) => [lat, lng]),
  ...safePilgrimAmbulances.map(({ lat, lng }) => [lat, lng])
];
function PilgrimMapViewport() {
  const map = useMap();
  useEffect(() => {
    const fit = () => map.fitBounds(L.latLngBounds(pilgrimMapBounds), { padding: [28, 28], maxZoom: 14, animate: false });
    fit();
    map.on('resize', fit);
    return () => map.off('resize', fit);
  }, [map]);
  return null;
}

function PilgrimBasemap() {
  const map = useMap();
  useEffect(() => {
    const basemap = maplibreGL({ style: '/maps/positron-no-poi.json', attributionControl: false });
    basemap.addTo(map);
    return () => { if (map.hasLayer(basemap)) map.removeLayer(basemap); };
  }, [map]);
  return null;
}
function PilgrimResourceMap() {
  const [layers, setLayers] = useState({ hospital: true, camp: true, ambulance: true });
  const layerOptions = [
    { kind: 'hospital', label: 'Hospitals', Icon: Hospital },
    { kind: 'camp', label: 'Medical camps', Icon: Tent },
    { kind: 'ambulance', label: 'Ambulances', Icon: Ambulance }
  ];
  const toggleLayer = (kind) => setLayers((current) => ({ ...current, [kind]: !current[kind] }));

  return <section className="pilgrim-resource-map" aria-labelledby="pilgrim-map-title">
    <div className="pilgrim-map-heading">
      <div><div className="eyebrow">RAJAMAHENDRAVARAM Â· GODAVARI RIVERFRONT</div><h2 id="pilgrim-map-title">Hospitals & response locations</h2><p>Choose what appears on the fixed map. River is west of the marked shoreline.</p></div>
      <span className="pilgrim-map-status"><i /> LAND-SIDE LOCATIONS</span>
    </div>
    <div className="pilgrim-map-filters" role="group" aria-label="Map filters">
      {layerOptions.map(({ kind, label, Icon }) => <button key={kind} type="button" className={`pilgrim-map-filter ${layers[kind] ? 'active' : ''}`} aria-pressed={layers[kind]} onClick={() => toggleLayer(kind)}><Icon size={15} />{label}<span>{kind === 'hospital' ? safePilgrimHospitals.length : kind === 'camp' ? safePilgrimCamps.length : safePilgrimAmbulances.length}</span></button>)}
    </div>
    <div className="pilgrim-map-canvas">
      <MapContainer center={[17.001, 81.777]} zoom={13} zoomControl={false} scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false} boxZoom={false} keyboard={false} dragging={false} preferCanvas>
        <PilgrimBasemap />
        <PilgrimMapViewport />
        <Polyline positions={PILGRIM_SHORELINE.map(({ lat, lng }) => [lat, lng])} pathOptions={{ color: '#0284C7', weight: 3, opacity: 0.95 }} />
        {layers.hospital && safePilgrimHospitals.map((hospital) => <Marker key={hospital.id} position={[hospital.lat, hospital.lng]} icon={pilgrimMapIcon('hospital')}><Popup><div className="map-popup-title">{hospital.name}</div><div>{hospital.address}</div><div className="pilgrim-popup-coords">{hospital.lat.toFixed(6)}, {hospital.lng.toFixed(6)}</div></Popup></Marker>)}
        {layers.camp && safePilgrimCamps.map((camp) => <Marker key={camp.id} position={[camp.lat, camp.lng]} icon={pilgrimMapIcon('camp')}><Popup><div className="map-popup-title">{camp.name}</div><div>{camp.zone} Â· land-side candidate</div><div className="pilgrim-popup-coords">{camp.lat.toFixed(4)}, {camp.lng.toFixed(4)}</div></Popup></Marker>)}
        {layers.ambulance && safePilgrimAmbulances.map((ambulance) => <Marker key={ambulance.id} position={[ambulance.lat, ambulance.lng]} icon={pilgrimMapIcon('ambulance')}><Popup><div className="map-popup-title">{ambulance.name}</div><div>{ambulance.zone} Â· land-side staging candidate</div><div className="pilgrim-popup-coords">{ambulance.lat.toFixed(4)}, {ambulance.lng.toFixed(4)}</div></Popup></Marker>)}
      </MapContainer>
      <div className="pilgrim-map-edge-note"><span className="shoreline-key" /> Shoreline Â· river to west</div>
      <div className="pilgrim-map-credit"><a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> · Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></div>
    </div>
  </section>;
}

function MapContents({ resources, zones, incidents, theme, showIncidents, route, secondaryRoute, recenterKey }) {
  const map = useMap();
  const [tileSource, setTileSource] = useState('osm');
  const [osmTileErrors, setOsmTileErrors] = useState(0);
  useEffect(() => {
    if (osmTileErrors >= 3 && tileSource === 'osm') {
      setTileSource('carto');
      setOsmTileErrors(0);
    }
  }, [osmTileErrors, tileSource]);
  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container);
    requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => { map.invalidateSize({ pan: false }); }, [map, resources.length, theme]);
  useEffect(() => { if (recenterKey) map.setView(CENTER, map.getZoom()); }, [map, recenterKey]);
  useEffect(() => {
    const routePoints = [...(route || []), ...(secondaryRoute || [])];
    if (routePoints.length > 1) map.fitBounds(routePoints, { padding: [36, 36], maxZoom: 15 });
  }, [map, route, secondaryRoute]);
  const useOsmTiles = tileSource === 'osm';
  const tileUrl = useOsmTiles
    ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    : `https://{s}.basemaps.cartocdn.com/${theme === 'dark' ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png`;
  const tileAttribution = useOsmTiles
    ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    : '&copy; <a href="https://carto.com/attributions">CARTO</a> &copy; OpenStreetMap contributors';
  return <>
    <TileLayer key={tileSource} attribution={tileAttribution} url={tileUrl} maxZoom={19} eventHandlers={useOsmTiles ? { tileerror: () => setOsmTileErrors((count) => count + 1) } : undefined} />
    <ZoomControl position="bottomright" />
    {zones.map((zone) => {
      const crowdCircle = zoneCircle(zone);
      if (!crowdCircle) return null;
      const crowded = zone.level === 'high' || zone.level === 'critical';
      const pathOptions = crowded
        ? { color: zone.level === 'critical' ? '#DC2626' : '#D97706', fillColor: zone.level === 'critical' ? '#EF4444' : '#F59E0B', fillOpacity: .24, weight: 3, opacity: .9, dashArray: '8 7' }
        : zone.level === 'moderate'
          ? { color: '#E7A42B', fillColor: '#FBBF24', fillOpacity: .18, weight: 2, opacity: .82, dashArray: '6 5' }
          : { color: '#0D9488', fillColor: '#14B8A6', fillOpacity: .1, weight: 2, opacity: .8 };
      return <Circle key={zone._id || zone.name} center={crowdCircle.center} radius={crowdCircle.radius} pathOptions={pathOptions}>
        {crowded && <Tooltip permanent direction="center" className="crowd-circle-label">{zone.densityScore}/10<br /><b>CROWD</b></Tooltip>}
        <Popup><b>{zone.name}</b>{zone.neighborhood && <><br />{zone.neighborhood}</>}<br />Crowd rating {zone.densityScore}/10</Popup>
      </Circle>;
    })}
    {resources.map((resource) => <Marker key={resource._id || resource.name} position={coordsOf(resource)} icon={iconMarkup(resource.kind)}><Popup><div className="map-popup-title">{resource.name}</div><div>{resource.zone} · {resource.status}</div>{resource.kind === 'hospital' && <div className="popup-beds">{resource.bedsAvailable > 0 ? `${resource.bedsAvailable} emergency beds available` : 'Bed availability not reported'}</div>}</Popup></Marker>)}
    {showIncidents && incidents.filter((i) => i.status !== 'resolved').map((incident) => <Marker key={incident._id || incident.incidentId} position={coordsOf(incident)} icon={incidentIcon()}><Popup><div className="map-popup-title">{incident.incidentId}</div><div>{incident.category} · {incident.ghatZone}</div><div>Exact responder location</div></Popup></Marker>)}
    {route?.length > 1 && <Polyline positions={route} pathOptions={{ color: '#0D9488', weight: 6, opacity: .95 }} />}
    {secondaryRoute?.length > 1 && <Polyline positions={secondaryRoute} pathOptions={{ color: '#2563EB', weight: 5, opacity: .92, dashArray: '8 6' }} />}
  </>;
}
function LiveMap({ resources, zones = seedZones, incidents = [], theme = 'light', showIncidents = false, route, secondaryRoute, recenterKey, className = '', zoom = 13 }) {
  return <div className={`map-frame ${className}`}><MapContainer center={CENTER} zoom={zoom} scrollWheelZoom zoomControl={false} preferCanvas><MapContents resources={resources} zones={zones} incidents={incidents} theme={theme} showIncidents={showIncidents} route={route} secondaryRoute={secondaryRoute} recenterKey={recenterKey} /></MapContainer><div className="map-credit">RAJAHMUNDRY RIVERFRONT · LIVE MAP <span>17.0005° N&nbsp; 81.7850° E</span></div></div>;
}

function ClockDisplay() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  return <div className="clock-readout"><Clock3 size={14} /><span>{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</span><small>IST</small></div>;
}
function SectionTitle({ eyebrow, title, subtitle, actions }) {
  return <div className="section-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="title-actions">{actions}</div>}</div>;
}
function Kpi({ icon: Icon, label, value, note, tone = 'blue' }) {
  return <div className="kpi-card"><div className={`kpi-icon ${tone}`}><Icon size={17} /></div><div className="kpi-copy"><div className="kpi-label">{label}</div><strong>{value}</strong><span>{note}</span></div><ArrowUpRight className="kpi-arrow" size={15} /></div>;
}
function StatusPill({ children, tone = 'neutral', dot = false }) { return <span className={`status-pill ${tone}`}>{dot && <i />}{children}</span>; }
function EmptyNote({ icon: Icon = CircleHelp, title, detail }) { return <div className="empty-note"><Icon size={21} /><strong>{title}</strong><span>{detail}</span></div>; }

function SOSModal({ category, setCategory, busy, onClose, onSubmit, incident, profile }) {
  const volunteerUpdate = incident?.progress?.find((entry) => /volunteer alerted/i.test(entry.label || ''))?.label;
  const dispatchUpdate = incident?.progress?.find((entry) => /ambulance.*police.*dispatched/i.test(entry.label || ''))?.label;
  const volunteerAssigned = Boolean(incident?.volunteerId || incident?.volunteerName || volunteerUpdate);
  const emergencyDispatched = Boolean(incident?.ambulanceId || incident?.policeId || dispatchUpdate || incident?.status === 'critical');
  const stages = [
    { text: `Request sent to Control Room${incident ? ` · ${incident.incidentId}` : ''} (${incident?.gpsSource === 'riverfront-area fallback' ? 'location estimate submitted' : 'GPS locked'})`, done: Boolean(incident) },
    { text: volunteerUpdate || (volunteerAssigned ? `Nearby volunteer alerted${incident?.volunteerName ? ` · ${incident.volunteerName} (${incident.distance || '350 m'})` : ''}` : 'Waiting for a nearby volunteer assignment'), done: volunteerAssigned },
    { text: category === 'First-Aid' && incident?.status !== 'critical' ? 'Ambulance & Police dispatch if volunteer escalates' : dispatchUpdate || (emergencyDispatched ? 'Ambulance & Police dispatched' : 'Control Room is locating response units'), done: emergencyDispatched }
  ];
  return <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="sos-modal" role="dialog" aria-modal="true" aria-labelledby="sos-title">
    <div className="modal-head"><div className="modal-siren"><Siren size={22} /></div><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
    {incident ? <><div className="eyebrow">RESPONSE IN PROGRESS</div><h2 id="sos-title">Help is on the way</h2><p className="modal-intro">Your request reached the Rajahmundry Control Room.</p><div className="incident-ticket"><span>INCIDENT ID</span><strong>{incident.incidentId}</strong><span className="ticket-zone"><MapPin size={13} /> {incident.ghatZone || 'Pushkar Ghat'}</span></div><div className="progress-list">{stages.map((step, i) => <div className={`progress-step ${step.done ? 'done' : ''}`} key={step.text}><div className="progress-node">{step.done ? <Check size={13} /> : i + 1}</div><div>{step.text}<small>{step.done ? 'Confirmed just now' : 'Awaiting dispatch update'}</small></div></div>)}</div><div className="modal-footnote"><ShieldCheck size={14} /> Your location is shared only with assigned responders and Control Room.</div><button className="btn btn-primary btn-full" onClick={onClose}>Close update</button></> : <><div className="eyebrow">PUSHKARALU RESPONSE NETWORK</div><h2 id="sos-title">Request emergency help</h2><p className="modal-intro">No sign-in needed. We’ll share your location with the response team.</p><label className="field-label" htmlFor="sos-category">What kind of help do you need?</label><div className="category-options" id="sos-category">{CATEGORIES.map((item) => <button key={item} className={`category-choice ${category === item ? 'selected' : ''}`} onClick={() => setCategory(item)}>{item === 'Police Assistance' ? <ShieldAlert size={16} /> : <HeartPulse size={16} />}{item}{category === item && <Check size={14} />}</button>)}</div><div className="sos-location"><LocateFixed size={16} /><div><strong>Current location</strong><span>Rajahmundry riverfront · GPS will be requested</span></div><StatusPill tone="green">Ready</StatusPill></div>{profile?.fullName && <div className="profile-attached"><CheckCircle2 size={15} /> Profile attached · {profile.fullName}</div>}<button className="btn btn-danger btn-full sos-submit" disabled={busy} onClick={onSubmit}><Siren size={19} />{busy ? 'Sending request…' : 'SEND EMERGENCY SOS'}</button><div className="modal-footnote"><ShieldCheck size={14} /> For immediate danger, call <b>112</b>. Exact location is restricted to assigned responders.</div></>}
  </div></div>;
}

function HomePage({ resources, zones, incidents, theme, onSOS, onRole, online }) {
  const [selected, setSelected] = useState([]);
  const [recenterKey, setRecenterKey] = useState(0);
  const publicResources = resources.filter((r) => r.kind !== 'volunteer' || (r.onDuty !== false && r.status !== 'offline'));
  const shown = selected.length ? publicResources.filter((r) => selected.includes(r.kind)) : publicResources.filter((r) => FILTERS.some((f) => f.kind === r.kind));
  const toggle = (kind) => setSelected((current) => current.includes(kind) ? current.filter((x) => x !== kind) : [...current, kind]);
  return <div className="page home-page">
    <SectionTitle eyebrow="GODAVARI PUSHKARALU · RAJAHMUNDRY" title="Response, in real time." subtitle="A safer riverfront starts with a clearer picture." actions={<div className="live-indicator"><span className="live-dot" />{online ? 'LIVE NETWORK' : 'DEMO NETWORK'}<span className="live-divider" /><ClockDisplay /></div>} />
    <div className="home-quick-row"><div className="home-quick-copy"><div className="eyebrow">RAJAHMUNDRY RESPONSE GRID</div><strong>Riverfront operations overview</strong><span>Medical support, responder availability and crowd movement.</span></div><div className="quick-emergency"><div className="quick-emergency-icon"><HeartPulse size={18} /></div><div><b>Need urgent assistance?</b><span>Send a location-linked request in one tap.</span></div><button className="btn btn-danger btn-small" onClick={() => onSOS('First-Aid')}><Siren size={15} /> Emergency SOS</button></div></div>
    <div className="filter-toolbar"><div className="filter-heading"><SlidersHorizontal size={16} /><b>Map layers</b><span>Choose what appears</span></div><div className="filter-pills">{FILTERS.map(({ kind, label, Icon }) => <button key={kind} className={`filter-pill ${selected.includes(kind) ? 'selected' : ''}`} onClick={() => toggle(kind)} aria-pressed={selected.includes(kind)}><Icon size={15} />{label}<span className="pill-count">{resources.filter((r) => r.kind === kind).length}</span></button>)}{selected.length > 0 && <button className="reset-filter" onClick={() => setSelected([])}>Show all <X size={12} /></button>}</div></div>
    <div className="home-grid"><section className="map-card"><div className="map-card-head"><div><div className="eyebrow">UNIFIED OPERATIONS MAP</div><h2>Godavari riverfront</h2></div><div className="map-head-right"><StatusPill tone="soft"><span className="map-legend-dot crowd" /> Crowd zones</StatusPill><button className="icon-btn map-control" title="Recenter map" onClick={() => setRecenterKey((n) => n + 1)}><LocateFixed size={16} /></button></div></div><div className="map-shell"><LiveMap resources={shown} zones={zones} incidents={[]} theme={theme} recenterKey={recenterKey} /><div className="map-summary"><div><span>SHOWING</span><strong>{shown.length} resources</strong></div><div><span>CROWD ZONES</span><strong>{zones.length} monitored</strong></div><div><span>MAP STATUS</span><strong><i className="tiny-green-dot" /> Updating live</strong></div></div><div className="map-legend"><span><i className="legend-dot blue" /> Medical</span><span><i className="legend-dot red" /> Ambulance</span><span><i className="legend-dot teal" /> Volunteer</span><span><i className="legend-circle" /> Crowd circle</span></div></div><div className="map-card-foot"><span><MapPin size={13} /> {shown.filter((r) => r.kind === 'hospital').reduce((n, h) => n + (h.bedsAvailable || 0), 0)} emergency beds reported available</span><button className="text-btn" onClick={() => onRole('admin')}>Open control room <ArrowRight size={14} /></button></div></section>
      <aside className="home-rail"><div className="rail-card rail-incidents"><div className="rail-head"><div><div className="eyebrow">FIELD SIGNALS</div><h3>Live response feed</h3></div><span className="feed-live"><i /> LIVE</span></div><div className="incident-list">{incidents.slice(0, 3).map((incident) => <div className="incident-row" key={incident._id || incident.incidentId}><div className={`incident-kind-icon ${incident.category === 'Police Assistance' ? 'indigo' : incident.category === 'Severe' ? 'amber' : 'blue'}`}>{incident.category === 'Police Assistance' ? <Shield size={16} /> : <HeartPulse size={16} />}</div><div className="incident-info"><div><strong>{incident.category}</strong><time>{ageText(incident.createdAt)}</time></div><span>{incident.ghatZone}</span><div className="incident-meta"><span>{incident.incidentId}</span><StatusPill tone={incident.status === 'dispatched' || incident.status === 'en_route' ? 'green' : 'amber'} dot>{incident.status.replace('_', ' ')}</StatusPill></div></div></div>)}</div><button className="rail-link" onClick={() => onRole('admin')}>View response dashboard <ArrowRight size={14} /></button></div><div className="rail-card camp-card"><div className="camp-card-top"><span className="camp-round"><Tent size={18} /></span><StatusPill tone="green" dot>5 posts open</StatusPill></div><h3>Medical support nearby</h3><p>Rajahmundry hospitals and ghat first-aid posts are shown on the live map.</p><div className="camp-stats"><div><strong>18</strong><span>GGH beds</span></div><div><strong>07</strong><span>Dowleswaram</span></div><div><strong>03</strong><span>Field camps</span></div></div></div><button className="contact-strip" onClick={() => window.location.href = 'tel:112'}><div><PhoneCall size={16} /></div><span><b>Emergency services</b><small>Call 112 for immediate danger</small></span><ArrowRight size={15} /></button></aside>
    </div>
    <div className="home-lower"><div className="lower-note"><div className="lower-icon"><ShieldCheck size={17} /></div><div><strong>Location privacy is built in</strong><span>Public maps show response resources only. Patient pins are restricted to assigned teams and the Control Room.</span></div><button className="text-btn" onClick={() => onRole('admin')}>Learn how response works <ArrowRight size={14} /></button></div><button className="event-note" onClick={() => onRole('volunteer')}><div className="event-calendar"><span>JUN</span><strong>27</strong></div><div><span className="eyebrow">FIELD OPERATIONS</span><b>Join the response network</b><small>Volunteer teams · Rajahmundry riverfront</small></div><ArrowRight size={15} /></button></div>
  </div>;
}

function AccountPage({ profile, onSave }) {
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState(false);
  useEffect(() => setForm(profile), [profile]);
  const change = (key) => (e) => { setSaved(false); setForm((current) => ({ ...current, [key]: e.target.value })); };
  const submit = async (e) => { e.preventDefault(); await onSave(form); setSaved(true); };
  return <div className="page account-page"><SectionTitle eyebrow="YOUR DETAILS" title="My account" subtitle="Keep essential information ready for a faster response." /><div className="account-layout"><aside className="account-aside"><div className="account-avatar"><UserRound size={25} /></div><h3>Emergency profile</h3><p>Your saved profile is attached to an SOS from this device. No account or sign-in is required.</p><div className="privacy-card"><ShieldCheck size={17} /><span><b>Private by default</b><small>Only assigned responders can see profile details.</small></span></div><div className="profile-status"><span className={form.fullName ? 'complete-check' : 'incomplete-dot'}>{form.fullName ? <Check size={12} /> : ''}</span>{form.fullName ? 'Profile ready for SOS' : 'Add details to complete profile'}</div></aside><form className="account-form" onSubmit={submit}><div className="form-head"><div><div className="eyebrow">PROFILE INFORMATION</div><h2>Emergency contact details</h2></div><StatusPill tone={form.fullName ? 'green' : 'neutral'}>{form.fullName ? 'Saved on this device' : 'Optional'}</StatusPill></div><div className="form-grid"><label className="form-field full"><span>Full name</span><input value={form.fullName || ''} onChange={change('fullName')} placeholder="Name as you’d like responders to know it" /></label><label className="form-field"><span>Phone number</span><input type="tel" value={form.phone || ''} onChange={change('phone')} placeholder="+91 98765 43210" /></label><label className="form-field"><span>Age</span><input type="number" min="0" max="120" value={form.age || ''} onChange={change('age')} placeholder="Age" /></label><label className="form-field"><span>Blood group</span><select value={form.bloodGroup || ''} onChange={change('bloodGroup')}><option value="">Select blood group</option>{['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'].map((x) => <option key={x}>{x}</option>)}</select></label><label className="form-field"><span>Emergency contact</span><input value={form.emergencyContact || ''} onChange={change('emergencyContact')} placeholder="Name and phone number" /></label><label className="form-field full"><span>Pre-existing medical conditions <small>Optional</small></span><textarea rows="3" value={form.conditions || ''} onChange={change('conditions')} placeholder="Allergies, medication or other information responders should know" /></label></div><div className="form-footer"><span><Shield size={14} /> Stored on this device and securely sent with your SOS.</span><button className="btn btn-primary" type="submit">{saved ? <><Check size={15} /> Saved</> : 'Save profile'}</button></div></form></div></div>;
}

const PILGRIM_GUIDANCE = [
  { title: 'Follow marked routes', text: 'Use signed routes and listen to police and volunteer directions. Avoid pushing or moving against the crowd.', Icon: Navigation },
  { title: 'Use designated ghats', text: 'Enter or bathe only where local officials allow. Stay behind barricades and away from slippery or steep edges.', Icon: ShieldCheck },
  { title: 'Drink safe water and rest', text: 'Take regular breaks in shaded areas. If someone feels unwell, alert a volunteer or visit a medical camp.', Icon: HeartPulse },
  { title: 'Keep your group together', text: 'Choose a meeting point with your companions. Keep children and older pilgrims close, especially in dense crowds.', Icon: Users },
  { title: 'Keep emergency access open', text: 'Do not block ambulance lanes, stairs, gates, or bridges. Call 112 for immediate danger.', Icon: PhoneCall },
  { title: 'Keep essentials secure', text: 'Carry identification and only what you need. Keep your phone charged and share a clear ghat or landmark when asking for help.', Icon: MapPin }
];

function PilgrimGuidance() {
  return <section className="pilgrim-guidance" aria-labelledby="pilgrim-guidance-title">
    <div className="pilgrim-guidance-heading">
      <span className="pilgrim-guidance-mark"><ShieldCheck size={19} /></span>
      <div><div className="eyebrow">A FEW SIMPLE REMINDERS</div><h2 id="pilgrim-guidance-title">General instructions for pilgrims</h2><p>Help keep yourself and others safe during Pushkaralu.</p></div>
    </div>
    <div className="pilgrim-guidance-grid">
      {PILGRIM_GUIDANCE.map(({ title, text, Icon }) => <article className="pilgrim-guidance-card" key={title}>
        <Icon size={17} aria-hidden="true" />
        <div><h3>{title}</h3><p>{text}</p></div>
      </article>)}
    </div>
    <p className="pilgrim-guidance-note">Follow current instructions from event officials, police, and emergency teams; conditions and access routes can change.</p>
  </section>;
}
function PilgrimPage({ onSOS, profile, incidents }) {
  return <div className="page role-page pilgrim-page"><SectionTitle eyebrow="PILGRIM SUPPORT" title="Get help, without delay." subtitle="Request assistance and stay updated as the response team moves." /><PilgrimResourceMap /><div className="pilgrim-feature"><div className="pilgrim-copy"><div className="emergency-badge"><span /> 24/7 PUSHKARALU RESPONSE</div><h2>One request connects you to the right help.</h2><p>Your location goes to the Control Room, who can coordinate nearby volunteers, ambulances and police.</p><div className="pilgrim-points"><span><CheckCircle2 size={15} /> No login required</span><span><CheckCircle2 size={15} /> GPS-linked request</span><span><CheckCircle2 size={15} /> Live response updates</span></div><button className="btn btn-danger sos-main-btn" onClick={() => onSOS('First-Aid')}><Siren size={20} /> Request emergency help <ArrowRight size={17} /></button><small className="hotline-note">Immediate danger? Call <a href="tel:112">112</a></small></div><div className="help-options"><div className="eyebrow">REQUEST TYPE</div><div className="help-option"><span className="help-option-icon teal"><Cross size={17} /></span><div><b>First aid</b><small>Volunteer support at the ghat</small></div><ArrowRight size={14} /></div><div className="help-option"><span className="help-option-icon amber"><Activity size={17} /></span><div><b>Medical emergency</b><small>Ambulance and medical response</small></div><ArrowRight size={14} /></div><div className="help-option"><span className="help-option-icon indigo"><ShieldAlert size={17} /></span><div><b>Police assistance</b><small>Safety or crowd support</small></div><ArrowRight size={14} /></div><div className="profile-hint"><UserRound size={15} /><span>{profile.fullName ? `SOS will include ${profile.fullName}’s saved profile.` : 'Add your details in My Account for a faster handoff.'}</span></div></div></div><section className="recent-section"><div className="recent-head"><div><div className="eyebrow">RESPONSE NETWORK</div><h2>Latest activity</h2></div><StatusPill tone="green" dot>Network online</StatusPill></div><div className="recent-grid">{incidents.slice(0, 3).map((i) => <div className="recent-card" key={i._id}><div className="recent-card-top"><span className="incident-mini"><HeartPulse size={14} /></span><time>{ageText(i.createdAt)}</time></div><b>{i.category}</b><span>{i.ghatZone}</span><div className="recent-card-foot"><span>{i.incidentId}</span><StatusPill tone="green">Responder alerted</StatusPill></div></div>)}</div></section><PilgrimGuidance /></div>;
}

function VolunteerPage({ incidents, resources, zones, theme, responderId, onAccept, onAssessment, onDuty, online }) {
  const [active, setActive] = useState(incidents.find((i) => i.status === 'accepted' || i.status === 'urgent' || i.status === 'critical') || null);
  const myVolunteer = resources.find((r) => String(r._id) === String(responderId)) || resources.find((r) => r.kind === 'volunteer');
  const [duty, setDuty] = useState(myVolunteer?.status !== 'offline');
  useEffect(() => {
    if (!duty || !myVolunteer?._id || !navigator.geolocation) return undefined;
    let lastSent = null;
    const watcher = navigator.geolocation.watchPosition((position) => {
      const coordinates = [position.coords.longitude, position.coords.latitude];
      if (lastSent && Math.abs(lastSent[0] - coordinates[0]) < 0.00015 && Math.abs(lastSent[1] - coordinates[1]) < 0.00015) return;
      lastSent = coordinates;
      onDuty(true, myVolunteer._id, coordinates);
    }, () => {}, { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 });
    return () => navigator.geolocation.clearWatch(watcher);
  }, [duty, myVolunteer?._id, onDuty]);
  const incoming = incidents.filter((i) => !['resolved', 'hospital'].includes(i.status));
  const accept = async (incident) => { const updated = await onAccept(incident); setActive(updated || { ...incident, status: 'accepted' }); };
  const assess = async (incident, value) => { const updated = await onAssessment(incident, value); setActive(updated || { ...incident, assessment: value, status: value === 'CRITICAL' ? 'critical' : 'accepted' }); };
  return <div className="page role-page"><SectionTitle eyebrow="FIELD RESPONSE · VOLUNTEER" title="Active cases" subtitle="Stay connected to requests near your assigned ghat." actions={<button className={`duty-toggle ${duty ? 'on' : ''}`} onClick={async () => { const next = !duty; setDuty(next); await onDuty(next, myVolunteer?._id); }}><span className="toggle-track"><i /></span><span><b>{duty ? 'On duty' : 'Off duty'}</b><small>{duty ? 'Sharing field status' : 'Not receiving alerts'}</small></span><ChevronDown size={15} /></button>} />
    <div className="volunteer-grid"><section className="volunteer-main"><div className="case-summary"><div><span className="eyebrow">NEARBY REQUESTS</span><strong>{incoming.length.toString().padStart(2, '0')}</strong><span>active across your area</span></div><div className="case-summary-icon"><Radio size={20} /></div><div className="case-summary-foot"><span><i className="live-dot" /> {online ? 'Connected to live dispatch' : 'Demo dispatch feed'}</span><span>GPS · Pushkar Ghat</span></div></div>
      {active ? <div className="assessment-card"><div className="assessment-card-head"><div><div className="eyebrow">SITUATION ASSESSMENT</div><h2>{active.incidentId}</h2></div><StatusPill tone="amber" dot>{active.category}</StatusPill></div><div className="active-case-strip"><div className="incident-kind-icon amber"><HeartPulse size={17} /></div><div><b>{active.ghatZone}</b><span>Approx. 350 metres away · GPS location secured</span></div><StatusPill tone="green">Accepted</StatusPill></div><p className="assessment-intro">Select the patient’s current condition. A critical assessment immediately dispatches an ambulance and police unit.</p><div className="triage-grid"><button className="triage-card noncritical" onClick={() => assess(active, 'Non-critical')}><span className="triage-icon"><CheckCircle2 size={19} /></span><b>Non-critical</b><small>Conscious, stable, routine first aid</small><span className="triage-label">ROUTINE CARE</span></button><button className="triage-card urgent" onClick={() => assess(active, 'Urgent')}><span className="triage-icon"><Activity size={19} /></span><b>Urgent</b><small>Needs prompt medical assessment</small><span className="triage-label">PROMPT REVIEW</span></button></div><button className="critical-escalate" onClick={() => assess(active, 'CRITICAL')}><span><ShieldAlert size={19} /><b>ESCALATE CRITICAL EMERGENCY</b></span><small>Dispatch ambulance + police now</small><ArrowRight size={18} /></button></div> : <div className="incoming-card"><div className="incoming-head"><div className="incoming-alert"><Radio size={18} /></div><div><div className="eyebrow">INCOMING SOS ALERT</div><h2>Respond to a nearby pilgrim</h2></div><StatusPill tone="amber" dot>Action needed</StatusPill></div>{incoming.slice(0, 1).map((incident) => <div className="incoming-detail" key={incident._id}><div className="incoming-detail-grid"><div><span>INCIDENT ID</span><b>{incident.incidentId}</b></div><div><span>DISTANCE</span><b>350 metres away</b></div><div><span>GHAT ZONE</span><b>{incident.ghatZone}</b></div><div><span>REPORTED CATEGORY</span><b>{incident.category}</b></div></div><div className="incoming-map"><LiveMap resources={resources.filter((r) => ['volunteer', 'camp'].includes(r.kind)).slice(0, 4)} zones={zones.slice(0, 3)} incidents={[incident]} theme={theme} showIncidents zoom={14} /><div className="map-route-tag"><Navigation size={13} /> Approx. 4 min walk</div></div><button className="btn btn-accept" onClick={() => accept(incident)}><CheckCircle2 size={18} /> Accept emergency request <ArrowRight size={16} /></button></div>)}</div>}
      <div className="case-list-card"><div className="panel-header"><div><div className="eyebrow">ALL NEARBY CASES</div><h3>Response queue</h3></div><button className="icon-btn"><RefreshCw size={15} /></button></div>{incoming.map((i) => <div className="queue-row" key={i._id}><span className="queue-pin"><MapPin size={15} /></span><div><b>{i.category}</b><span>{i.incidentId} · {i.ghatZone}</span></div><StatusPill tone={i.status === 'critical' ? 'red' : 'amber'} dot>{i.status.replace('_', ' ')}</StatusPill><button className="btn btn-outline btn-xs" onClick={() => accept(i)}>Open</button></div>)}</div>
    </section><aside className="volunteer-side"><div className="rail-card"><div className="panel-header"><div><div className="eyebrow">YOUR COVERAGE</div><h3>Pushkar Ghat sector</h3></div><MapIcon size={17} className="muted-icon" /></div><div className="mini-map"><LiveMap resources={resources.filter((r) => r.kind === 'volunteer')} zones={zones.slice(0, 3)} theme={theme} zoom={13} /></div><div className="coverage-foot"><span><i className="live-dot" /> GPS status: {duty ? 'Active' : 'Paused'}</span><button className="text-btn">Update location <Navigation size={13} /></button></div></div><div className="volunteer-tip"><span><Sparkles size={16} /></span><div><b>On-scene checklist</b><p>Check awareness, breathing and immediate hazards. Don’t move a patient with a suspected spinal injury.</p><button className="text-btn">View first-aid guidance <ArrowRight size={13} /></button></div></div><div className="volunteer-profile"><div className="volunteer-avatar">AR</div><div><b>{myVolunteer?.name || 'Anjali R.'}</b><span>Field responder · Zone 03</span></div><StatusPill tone="green" dot>{duty ? 'Available' : 'Offline'}</StatusPill></div></aside></div>
  </div>;
}

function ControlRoomRouting({ incident, cases, onSelectCase, onSelectDestination, resources, zones, theme }) {
  const [chosenByCase, setChosenByCase] = useState({});
  const caseKey = incident?._id || incident?.incidentId || '';
  const patient = incident ? coordsOf(incident) : null;
  const candidates = useMemo(() => {
    if (!patient) return [];
    const needsHospital = requiresHospitalResponse(incident);
    return resources.filter((resource) => (needsHospital ? resource.kind === 'hospital' : ['hospital', 'camp'].includes(resource.kind)) && !(resource.kind === 'hospital' && Number(resource.bedsAvailable) === 0))
      .map((resource) => {
        const location = coordsOf(resource);
        const straightKm = distanceKmBetween(patient, location);
        const nearestZone = zones.slice().sort((a, b) => distanceKmBetween(location, zoneCircle(a)?.center || location) - distanceKmBetween(location, zoneCircle(b)?.center || location))[0];
        const crowdScore = Math.max(1, Math.min(10, Number(resource.crowdScore ?? nearestZone?.densityScore ?? 3)));
        const roadKmEstimate = straightKm * 1.22;
        return { resource, location, crowdScore, roadKmEstimate, totalCost: roadKmEstimate + crowdScore * 0.25 };
      })
      .filter((item) => item.roadKmEstimate <= 15)
      .sort((a, b) => a.totalCost - b.totalCost);
  }, [caseKey, patient?.[0], patient?.[1], incident?.category, incident?.status, incident?.assessment, resources, zones]);
  const preferredId = chosenByCase[caseKey];
  const savedDestination = candidates.find((item) => String(item.resource._id) === String(incident?.destinationFacilityId));
  const localOperatorChoice = candidates.find((item) => String(item.resource._id) === String(preferredId));
  const serverOperatorChoice = incident?.destinationFacilitySource === 'operator' ? savedDestination : null;
  const selected = localOperatorChoice || serverOperatorChoice || candidates[0];
  const selectedId = selected ? String(selected.resource._id) : '';
  const selectionSource = localOperatorChoice || serverOperatorChoice ? 'operator' : 'recommended';
  useEffect(() => {
    if (incident && selected && (String(incident.destinationFacilityId) !== String(selected.resource._id) || (incident.destinationFacilitySource || 'recommended') !== selectionSource)) {
      onSelectDestination(incident, selected.resource, selectionSource);
    }
  }, [caseKey, incident?.destinationFacilityId, incident?.destinationFacilitySource, selected?.resource._id, selectionSource]);
  const assigned = incident?.ambulanceId && resources.find((resource) => resource.kind === 'ambulance' && String(resource._id) === String(incident.ambulanceId));
  const ambulance = assigned || resources.filter((resource) => resource.kind === 'ambulance').slice().sort((a, b) => distanceKmBetween(patient || CENTER, coordsOf(a)) - distanceKmBetween(patient || CENTER, coordsOf(b)))[0];
  const route = useCrowdAwareRoute(ambulance ? coordsOf(ambulance) : null, selected?.location || null, zones, patient ? [patient] : []);
  if (!incident) return null;
  return <section className="dispatch-recommendations">
    <div className="dispatch-recommendations-head"><div><div className="eyebrow">CASE {incident.incidentId} · {incident.category} · {incident.ghatZone} · {incident.status.replace("_", " ").toUpperCase()}</div><h2>{requiresHospitalResponse(incident) ? "Receiving hospitals for urgent or critical case" : "Nearby hospitals and medical camps"}</h2><p>Comparison is for this case. The lowest cost score is preselected; road distance is estimated for ranking and the selected route uses OSRM road geometry.</p></div>{selected && <StatusPill tone="green" dot>{selectionSource === 'recommended' ? 'LOWEST COST SELECTED' : 'OPERATOR SELECTION'}</StatusPill>}</div>
    <div className="case-comparison-switcher"><b>Compare costs by case</b>{cases.map((item) => <button type="button" key={item._id || item.incidentId} className={String(item._id || item.incidentId) === String(incident._id || incident.incidentId) ? 'selected' : ''} aria-pressed={String(item._id || item.incidentId) === String(incident._id || incident.incidentId)} onClick={() => onSelectCase(item)}>{item.incidentId} · {item.category} · {item.ghatZone}</button>)}</div>    <div className="dispatch-recommendation-layout">
      <div className="facility-candidate-list">{candidates.map((item, index) => <button key={item.resource._id} type="button" aria-pressed={String(item.resource._id) === String(selectedId)} className={`facility-candidate ${String(item.resource._id) === String(selectedId) ? 'selected' : ''}`} onClick={() => { setChosenByCase((current) => ({ ...current, [caseKey]: String(item.resource._id) })); onSelectDestination(incident, item.resource, 'operator'); }}>
        <span className={`facility-kind ${item.resource.kind}`}>{item.resource.kind === 'hospital' ? <Hospital size={17} /> : <Tent size={17} />}</span>
        <span className="facility-main"><b>{item.resource.name}</b><small>{item.resource.kind === 'hospital' ? `${item.resource.bedsAvailable ?? '—'} beds reported` : 'Medical camp'} · crowd ${item.crowdScore}/10</small></span>
        <span className="facility-metrics"><b>{item.roadKmEstimate.toFixed(2)} km</b><small>est. road</small></span>
        <span className="facility-cost"><b>{item.totalCost.toFixed(2)}</b><small>cost score</small></span>
        {index === 0 && <span className="facility-best">BEST</span>}
      </button>)}{!candidates.length && <EmptyNote icon={Hospital} title="No receiving facility found" detail={requiresHospitalResponse(incident) ? 'No hospital with reported available beds was found within 15 km.' : 'No hospital or camp is available within 15 km of this case.'} />}</div>
      <div className="dispatch-route-panel"><div className="dispatch-route-title"><Route size={17} /><div><b>Ambulance → patient → destination</b><small>{route.loading ? 'Calculating street route…' : route.distanceKm ? `${route.distanceKm.toFixed(2)} km · approx. ${route.durationMinutes} min` : 'Road route unavailable; showing fallback line'}</small></div></div>
        {selected && ambulance && <><div className="dispatch-route-map"><LiveMap resources={[ambulance, selected.resource]} zones={zones} incidents={[incident]} theme={theme} showIncidents route={route.points} zoom={15} /></div><div className="dispatch-route-legs"><span><Ambulance size={14} /> {ambulance.name}</span><b>{route.legDistancesKm[0] ? `${route.legDistancesKm[0].toFixed(2)} km` : 'Leg 1'}</b><span><HeartPulse size={14} /> {incident.incidentId}</span><b>{route.legDistancesKm[1] ? `${route.legDistancesKm[1].toFixed(2)} km` : 'Leg 2'}</b><span>{selected.resource.kind === 'hospital' ? <Hospital size={14} /> : <Tent size={14} />} {selected.resource.name}</span></div></>}
      </div>
    </div>
    <div className="dispatch-cost-formula">Score = estimated road km × 1.0 + destination crowd score × 0.25 · Use this as a demo recommendation; confirm availability before dispatch.</div>
  </section>;
}
function AdminPage({ resources, zones, incidents, theme, onIncident, onSelectDestination, online, onSimulate }) {
  const [query, setQuery] = useState('');
  const [showSpam, setShowSpam] = useState(false);
  const [layerPanelOpen, setLayerPanelOpen] = useState(false);
  const [layers, setLayers] = useState({ resources: true, incidents: true, crowd: true });
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const toggleLayer = (key) => setLayers((current) => ({ ...current, [key]: !current[key] }));
  const active = incidents.filter((i) => i.status !== 'resolved');
  const selectedIncident = active.find((i) => String(i._id || i.incidentId) === String(selectedCaseId)) || active[0] || null;
  const filtered = incidents.filter((i) => `${i.incidentId} ${i.category} ${i.ghatZone}`.toLowerCase().includes(query.toLowerCase()));
  const activeAmbulances = resources.filter((r) => r.kind === 'ambulance' && ['available', 'standby', 'online'].includes(r.status)).length;
  const hospitalsConnected = resources.filter((r) => r.kind === 'hospital' && r.status === 'connected').length;
  const volunteersOnDuty = resources.filter((r) => r.kind === 'volunteer' && r.onDuty !== false).length;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const resolvedToday = incidents.filter((i) => i.status === 'resolved' && new Date(i.updatedAt || i.createdAt) >= today).length;
  return <div className="page admin-page"><SectionTitle eyebrow="OPERATIONS · GODAVARI PUSHKARALU 2027" title="Command center" subtitle="Riverfront response overview · Rajahmundry, Andhra Pradesh" actions={<div className="admin-controls"><span className="admin-live"><i className="live-dot" />{online ? 'LIVE SYSTEM' : 'DEMO MODE'}</span><button className="btn btn-outline btn-small" onClick={onSimulate}><Zap size={14} /> Simulate Pilgrim SOS</button><button className="btn btn-ghost btn-small" onClick={() => setLayerPanelOpen((v) => !v)}><SlidersHorizontal size={14} /> Map layers</button></div>} />
    <div className="admin-kpis"><Kpi icon={HeartPulse} label="ACTIVE CASES" value={active.length.toString().padStart(2, '0')} note="Across all ghat zones" tone="red" /><Kpi icon={CheckCircle2} label="RESOLVED TODAY" value={resolvedToday.toString().padStart(2, '0')} note="Since 00:00 IST" tone="green" /><Kpi icon={Ambulance} label="AVAILABLE AMBULANCES" value={`${activeAmbulances.toString().padStart(2, '0')} / ${resources.filter((r) => r.kind === 'ambulance').length.toString().padStart(2, '0')}`} note="On-duty fleet" tone="blue" /><Kpi icon={Hospital} label="CONNECTED HOSPITALS" value={hospitalsConnected.toString().padStart(2, '0')} note={`${resources.filter((r) => r.kind === 'hospital').reduce((n, h) => n + (h.bedsAvailable || 0), 0)} emergency beds open`} tone="sky" /><button className={`kpi-card spam-kpi ${showSpam ? 'selected' : ''}`} onClick={() => setShowSpam((v) => !v)}><div className="kpi-icon amber"><ShieldAlert size={17} /></div><div className="kpi-copy"><div className="kpi-label">FLAGGED DUPLICATES</div><strong>{incidents.filter((i) => i.spamFlagged).length.toString().padStart(2, '0')}</strong><span>Review before closing</span></div><ArrowUpRight className="kpi-arrow" size={15} /></button></div>
    <div className="admin-workspace"><section className="command-map-card"><div className="command-map-head"><div><div className="eyebrow">LIVE GIS · ALL RESPONSE ASSETS</div><h2>Riverfront operations map</h2></div><div className="map-head-right"><StatusPill tone="soft"><i className="tiny-green-dot" /> {active.length} open incidents</StatusPill><button className="icon-btn" title="Map layers" onClick={() => setLayerPanelOpen((v) => !v)}><SlidersHorizontal size={15} /></button></div></div><div className="command-map"><LiveMap resources={layers.resources ? resources : []} zones={layers.crowd ? zones : []} incidents={layers.incidents ? incidents : []} theme={theme} showIncidents={layers.incidents} zoom={13} />{layerPanelOpen && <div className="floating-layers"><span className="eyebrow">MAP LAYERS</span>{[['resources', 'Response resources'], ['incidents', 'Active SOS cases'], ['crowd', 'Crowd density zones']].map(([key, label]) => <button key={key} className={`layer-toggle ${layers[key] ? 'on' : ''}`} aria-pressed={layers[key]} onClick={() => toggleLayer(key)}><span className="layer-switch"><i /></span>{label}</button>)}</div>}
<div className="map-overlay-card"><span className="eyebrow">CROWD CONDITIONS</span>{zones.slice().sort((a, b) => Number(b.densityScore || 0) - Number(a.densityScore || 0)).slice(0, 3).map((zone) => <div key={zone._id || zone.name}><i className={`crowd-color ${zone.level}`} /><span title={zone.name}>{zone.name}</span><b>{zone.densityScore}/10</b></div>)}<button className="text-btn">Route conditions <ArrowRight size={13} /></button></div><div className="map-overlay-coordinate"><LocateFixed size={13} /> 17.0005° N · 81.7850° E</div></div><div className="command-map-legend"><span><i className="legend-dot red" /> Ambulance / SOS</span><span><i className="legend-dot blue" /> Camp / hospital</span><span><i className="legend-dot indigo" /> Police post</span><span><i className="legend-dot teal" /> Volunteer</span><span><i className="legend-circle" /> Crowd circle</span></div><div className="map-bottom-stats"><div><span>MEDICAL CAMPS</span><b>{resources.filter((r) => r.kind === 'camp').length} <small>operational</small></b></div><div><span>AMBULANCES</span><b>{resources.filter((r) => r.kind === 'ambulance').length.toString().padStart(2, '0')} <small>on network</small></b></div><div><span>VOLUNTEERS</span><b>{volunteersOnDuty.toString().padStart(2, '0')} <small>on-ground</small></b></div><div><span>LAST DATA SYNC</span><b>{online ? 'LIVE' : 'DEMO'} <small>event stream</small></b></div></div></section>
      <aside className="dispatch-panel"><div className="dispatch-panel-head"><div><div className="eyebrow">CONTROL ROOM</div><h2>Live dispatch feed</h2></div><span className="feed-live"><i /> LIVE</span></div><div className="dispatch-toolbar"><label className="search-input"><Search size={14} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search incidents" /></label><button className="filter-square" title="Filter by flagged"><Filter size={15} onClick={() => setShowSpam((v) => !v)} /></button></div>{showSpam && <div className="spam-filter-note"><ShieldAlert size={14} /> Showing flagged duplicate / IP review logs</div>}<div className="dispatch-list">{filtered.filter((i) => !showSpam || i.spamFlagged).map((i) => <button className={`dispatch-item ${i.status === 'critical' ? 'critical' : ''}`} key={i._id || i.incidentId} onClick={() => { setSelectedCaseId(String(i._id || i.incidentId)); onIncident(i); }}><div className="dispatch-item-top"><span className={`dispatch-signal ${i.category === 'Police Assistance' ? 'indigo' : i.status === 'critical' ? 'red' : 'amber'}`}>{i.category === 'Police Assistance' ? <Shield size={15} /> : <HeartPulse size={15} />}</span><div><b>{i.incidentId}</b><span>{i.category}</span></div><time>{ageText(i.createdAt)}</time></div><div className="dispatch-item-zone"><MapPin size={13} /> {i.ghatZone} <StatusPill tone={i.status === 'critical' ? 'red' : i.status === 'dispatched' || i.status === 'en_route' ? 'green' : 'amber'} dot>{i.status.replace('_', ' ')}</StatusPill></div>{i.dispatchCost && <div className="dispatch-cost"><Route size={12} /><span>Route cost</span><b>{i.dispatchCost.roadDistanceKm ?? '1.42'} km × 1 + {i.dispatchCost.crowdDensityScore ?? 3} crowd × 2.5</b><strong>{i.dispatchCost.total ?? '8.92'}</strong></div>}{i.spamFlagged && <div className="flagged-note"><ShieldAlert size={12} /> Flagged for operator review · {i.duplicateCount || 1} repeat</div>}</button>)}{filtered.length === 0 && <EmptyNote icon={Search} title="No incidents found" detail="Try another incident ID, category or zone." />}</div><button className="dispatch-footer" onClick={() => setQuery('')}>View all incident logs <ArrowRight size={14} /></button></aside>
    </div>
    <ControlRoomRouting incident={selectedIncident} cases={active} onSelectCase={(item) => setSelectedCaseId(String(item._id || item.incidentId))} onSelectDestination={onSelectDestination} resources={resources} zones={zones} theme={theme} />
    <div className="admin-bottom"><div className="bottom-panel"><div className="panel-header"><div><div className="eyebrow">RESOURCE STATUS</div><h3>Response readiness</h3></div><button className="text-btn">All resources <ArrowRight size={13} /></button></div><div className="resource-readiness">{resources.filter((r) => ['ambulance', 'hospital', 'camp'].includes(r.kind)).slice(0, 5).map((r) => <div className="readiness-item" key={r._id}><span className={`readiness-symbol ${r.kind}`}>{createElement(KIND_ICON[r.kind], { size: 14 })}</span><div><b>{r.name}</b><span>{r.zone}</span></div><StatusPill tone={r.status === 'available' || r.status === 'open' || r.status === 'connected' ? 'green' : 'amber'} dot>{r.kind === 'hospital' ? `${r.bedsAvailable || 12} beds` : r.status}</StatusPill></div>)}</div></div><div className="bottom-panel dispatch-logic"><div className="dispatch-logic-icon"><Route size={17} /></div><div><div className="eyebrow">ROUTE SELECTION LOGIC</div><b>Distance + crowd pressure</b><p>Ambulance selection weighs road distance against ghat crowd density. A clear corridor can outrank a closer unit in heavy footfall.</p><span>Road km × 1.0 + crowd score × 2.5</span></div></div></div>
  </div>;
}

function AmbulancePage({ resources, incidents, zones, theme, onStatus, online }) {
  const incident = incidents.find((i) => ['dispatched', 'critical', 'en_route', 'onboard', 'urgent'].includes(i.status)) || incidents[0];
  const [status, setStatus] = useState(incident?.status || 'dispatched');
  const [alerted, setAlerted] = useState(false);
  useEffect(() => setStatus(incident?.status || 'dispatched'), [incident?._id, incident?.status]);
  const patient = incident ? coordsOf(incident) : [17.0012, 81.7867];
  const ambulance = resources.find((r) => r.kind === 'ambulance' && String(r._id) === String(incident?.ambulanceId)) || resources.find((r) => r.kind === 'ambulance');
  const needsHospital = requiresHospitalResponse(incident);
  const hospitals = resources.filter((r) => r.kind === 'hospital' && Number(r.bedsAvailable) !== 0).sort((a, b) => distanceKmBetween(patient, coordsOf(a)) - distanceKmBetween(patient, coordsOf(b)));
  const camps = resources.filter((r) => r.kind === 'camp').sort((a, b) => distanceKmBetween(patient, coordsOf(a)) - distanceKmBetween(patient, coordsOf(b)));
  const assignedDestination = resources.find((r) => ['hospital', 'camp'].includes(r.kind) && String(r._id) === String(incident?.destinationFacilityId));
  const eligibleSavedDestination = assignedDestination && (!needsHospital || assignedDestination.kind === 'hospital') ? assignedDestination : null;
  const destination = eligibleSavedDestination || (needsHospital ? hospitals[0] : camps[0] || hospitals[0]);
  const hospital = destination?.kind === 'hospital' ? destination : hospitals[0];
  const destinationCoords = destination ? coordsOf(destination) : [17.0056, 81.7837];
  const routeStatus = incident?.status === 'critical' ? 'critical' : status;
  const transporting = ['onboard', 'hospital'].includes(routeStatus);
  const pickupRoute = useCrowdAwareRoute(ambulance ? coordsOf(ambulance) : [17.0056, 81.7837], patient, zones);
  const hospitalRoute = useCrowdAwareRoute(patient, destinationCoords, zones);
  const routePlan = transporting ? hospitalRoute : pickupRoute;
  const nextStatus = { dispatched: ['En route to patient', 'en_route'], en_route: ['Patient onboard', 'onboard'], onboard: ['Arrived at hospital', 'hospital'], hospital: ['Resolve incident', 'resolved'], critical: ['En route to patient', 'en_route'], urgent: ['En route to patient', 'en_route'] }[status] || ['En route to patient', 'en_route'];
  return <div className="page role-page ambulance-page"><SectionTitle eyebrow="MOBILE RESPONSE · AMBULANCE UNIT 01" title="Active dispatch" subtitle="Live patient approach and receiving hospital details." actions={<span className="driver-connection"><i className="live-dot" />{online ? 'DISPATCH LINK ACTIVE' : 'DEMO DISPATCH LINK'}</span>} />{incident && <div className="driver-alert" role="alert"><div className="driver-alert-icon"><Siren size={19} /></div><div><div className="eyebrow">NEW PRIORITY DISPATCH</div><b>{incident.category} · {incident.incidentId}</b><span>{incident.ghatZone} · Assigned 00:42 ago</span></div><button className="btn btn-danger btn-small" onClick={async () => { setStatus('en_route'); await onStatus(incident, 'en_route'); }}>Acknowledge <ArrowRight size={14} /></button><button className="icon-btn" title="Dismiss"><X size={16} /></button></div>}
    <div className="driver-grid"><section className="driver-map-panel"><div className="driver-map-head"><div><div className="eyebrow">NAVIGATION · CROWD-AWARE ROUTE</div><h2>{transporting ? 'Patient →' : 'Unit → Patient'} {transporting ? (destination?.name || 'Receiving facility') : incident?.incidentId}</h2></div><StatusPill tone={routePlan.loading ? 'amber' : 'green'} dot>{routePlan.loading ? 'Routing' : 'Route ready'}</StatusPill></div><div className="driver-map"><LiveMap resources={resources.filter((r) => r.kind === 'ambulance' || r.kind === 'hospital' || String(r._id) === String(destination?._id))} zones={zones} incidents={incident ? [incident] : []} theme={theme} showIncidents route={routePlan.points} secondaryRoute={transporting ? pickupRoute.points : hospitalRoute.points} zoom={13} /><div className="route-guidance"><span className="route-guidance-icon"><Navigation size={16} /></span><div><small>{routePlan.loading ? 'CALCULATING CROWD-AWARE ROUTE' : transporting ? (destination?.kind === 'camp' ? 'TO MEDICAL CAMP' : 'TO RECEIVING HOSPITAL') : 'TO PATIENT'}</small><b>{routePlan.instruction || 'Follow the marked response route.'}</b></div><span className="route-time">{routePlan.durationMinutes || 4} min</span></div></div><div className="navigation-summary"><div><span>{transporting ? (destination?.kind === 'camp' ? 'TO MEDICAL CAMP' : 'TO HOSPITAL') : 'TO PATIENT'}</span><b>{routePlan.distanceKm?.toFixed(1) || '0.8'} km <small>· approx. {routePlan.durationMinutes || 4} min</small></b></div><ArrowRight size={17} /><div><span>{destination?.kind === 'camp' ? 'DESTINATION' : 'HOSPITAL BEDS'}</span><b>{destination?.kind === 'camp' ? destination.name : (hospital?.bedsAvailable ?? '—') + ' available'}</b></div><div><span>ROUTE CONDITION</span><b><i className="tiny-green-dot" /> {routePlan.loading ? 'Checking corridor' : 'Crowd-aware'}</b></div></div></section><aside className="driver-side"><div className="driver-case-card"><div className="eyebrow">ASSIGNED INCIDENT</div><div className="driver-id">{incident?.incidentId || 'No active dispatch'}</div><StatusPill tone={status === 'critical' ? 'red' : 'amber'} dot>{(status || 'standby').replace('_', ' ')}</StatusPill><div className="driver-patient"><div className="patient-avatar"><HeartPulse size={17} /></div><div><b>{incident?.patient?.fullName || 'Pilgrim · Identity withheld'}</b><span>{incident?.category || 'Awaiting dispatch'}</span></div></div><div className="driver-location"><MapPin size={15} /><div><b>{incident?.ghatZone || 'Riverfront sector'}</b><span>Patient location shared with assigned unit</span></div></div><div className="hospital-target">{destination?.kind === 'camp' ? <Tent size={16} /> : <Hospital size={16} />}<div><b>{destination?.name || 'Receiving hospital'}</b><span>{destination?.kind === 'camp' ? 'Medical camp destination' : (destination?.bedsAvailable ?? '—') + ' emergency beds reported'}</span></div></div></div><div className="dispatch-steps"><div className="eyebrow">RESPONSE PROGRESSION</div>{[['Dispatched', 'Control Room assigned unit'], ['En route', 'Navigate to patient'], ['Patient onboard', 'Transport to hospital'], ['At hospital', 'Hand over and close case']].map(([name, note], i) => { const order = ['dispatched', 'en_route', 'onboard', 'hospital'].indexOf(status); return <div className={`driver-step ${i <= order ? 'complete' : ''}`} key={name}><span>{i < order ? <Check size={12} /> : i + 1}</span><div><b>{name}</b><small>{note}</small></div></div>; })}</div><button className="btn btn-primary btn-full driver-next" onClick={async () => { setStatus(nextStatus[1]); if (incident) await onStatus(incident, nextStatus[1]); }}>{nextStatus[0]} <ArrowRight size={16} /></button><button className={`traffic-blocked ${alerted ? 'sent' : ''}`} onClick={async () => { setAlerted(true); if (incident) await onStatus(incident, 'traffic_blocked'); }}><Siren size={15} />{alerted ? 'Control Room notified' : 'Traffic blocked · alert Control Room'}</button></aside></div>
  </div>;
}

function PolicePage({ incidents, zones, resources, theme, onStatus }) {
  const relevant = incidents.filter((i) => i.category === 'Police Assistance' || ['critical', 'corridor', 'police_en_route', 'traffic_blocked'].includes(i.status));
  const [selected, setSelected] = useState(relevant[0] || incidents[0]);
  useEffect(() => { if (!selected && relevant[0]) setSelected(relevant[0]); }, [relevant, selected]);
  const update = async (value) => { if (!selected) return; const result = await onStatus(selected, value); setSelected(result || { ...selected, status: value }); };
  const crowd = zones.find((z) => z.name.toLowerCase().includes((selected?.ghatZone || 'pushkar').split(' ')[0].toLowerCase())) || zones[0];
  const nearestHospital = resources.filter((r) => r.kind === 'hospital' && r.bedsAvailable > 0).sort((a, b) => distanceKmBetween(coordsOf(selected || { coordinates: [81.7867, 17.0012] }), coordsOf(a)) - distanceKmBetween(coordsOf(selected || { coordinates: [81.7867, 17.0012] }), coordsOf(b)))[0];
  const policeRoute = useCrowdAwareRoute(coordsOf(selected || { coordinates: [81.7867, 17.0012] }), coordsOf(nearestHospital || { coordinates: [81.7837, 17.0056] }), zones);
  return <div className="page role-page police-page"><SectionTitle eyebrow="FIELD SECURITY · POLICE NETWORK" title="Police cases" subtitle="Coordinate crowd safety and green corridor clearance." actions={<StatusPill tone="green" dot>2 units on duty</StatusPill>} /><div className="police-layout"><section className="police-queue"><div className="panel-header"><div><div className="eyebrow">PRIORITY RESPONSE</div><h3>Cases requiring police</h3></div><StatusPill tone="red">{relevant.length} active</StatusPill></div>{relevant.map((i) => <button key={i._id} className={`police-case ${selected?._id === i._id ? 'selected' : ''}`} onClick={() => setSelected(i)}><span className="police-case-icon"><ShieldAlert size={17} /></span><div><b>{i.category === 'Police Assistance' ? 'Police Assistance' : i.status === 'critical' ? 'Critical medical escalation' : 'Green corridor clearance'}</b><span>{i.incidentId} · {i.ghatZone}</span><small>{ageText(i.createdAt)} · {i.status.replace('_', ' ')}</small></div><ArrowRight size={15} /></button>)}{!relevant.length && <EmptyNote icon={ShieldCheck} title="No active police cases" detail="New safety incidents will appear here." />}<div className="police-callout"><ShieldCheck size={17} /><span><b>Green corridor protocol</b><small>Keep the route open from the assigned ghat to the nearest receiving hospital.</small></span></div></section><section className="police-map-panel"><div className="command-map-head"><div><div className="eyebrow">INCIDENT DETAIL</div><h2>{selected?.incidentId || 'Awaiting case assignment'}</h2></div><StatusPill tone={crowd?.level === 'high' ? 'amber' : 'green'} dot>{crowd?.level || 'Clear'} crowd</StatusPill></div><div className="police-map"><LiveMap resources={resources.filter((r) => ['police', 'ambulance', 'hospital'].includes(r.kind)).slice(0, 7)} zones={zones} incidents={selected ? [selected] : []} theme={theme} showIncidents route={policeRoute.points} zoom={13} /></div><div className="police-case-data"><div><span>GHAT ZONE</span><b>{selected?.ghatZone || '—'}</b></div><div><span>DISTANCE TO INCIDENT</span><b>350 m</b></div><div><span>CROWD CONGESTION</span><b className={crowd?.level === 'high' ? 'text-amber' : ''}>{crowd?.level || 'Clear'} · score {crowd?.densityScore || 2}/10</b></div><div><span>ROUTE STATUS</span><b>Route clearance requested</b></div></div><div className="police-actions"><button className="btn btn-outline" onClick={() => update('police_en_route')}><Navigation size={16} /> Acknowledge &amp; en route</button><button className="btn btn-primary" onClick={() => update('corridor')}><Route size={16} /> Activate green corridor</button><button className="btn btn-success" onClick={() => update('secured')}><CheckCircle2 size={16} /> Spot secured</button></div></section></div></div>;
}

function App() {
  const [role, setRole] = useState('public');
  const [tab, setTab] = useState('Home');
  const theme = role === 'admin' || role === 'ambulance' ? 'dark' : 'light';
  const [profile, setProfile] = useState(getSavedProfile);
  // Start empty so visible resources must come from MongoDB through /api/state.
  const [resources, setResources] = useState([]);
  // Start empty so crowd zones must come from MongoDB through /api/state.
  const [zones, setZones] = useState([]);
  // Start empty so incidents must come from MongoDB through /api/state.
  const [incidents, setIncidents] = useState([]);
  const [responderId, setResponderId] = useState(null);
  const [connected, setConnected] = useState(false);
  const [mongoDataStatus, setMongoDataStatus] = useState({ state: 'checking', counts: null });
  const [sosOpen, setSosOpen] = useState(false);
  const [sosCategory, setSosCategory] = useState('First-Aid');
  const [sosBusy, setSosBusy] = useState(false);
  const [sosIncident, setSosIncident] = useState(null);
  const [toast, setToast] = useState('');
  const roleTab = ROLE_TAB[role];

  useEffect(() => {
    let alive = true;
    let responderRoom = null;
    apiFetch(`/state?role=${role}`).then((r) => r.ok ? r.json() : Promise.reject()).then((data) => {
      if (!alive) return;
      setMongoDataStatus({ state: 'connected', counts: { resources: data.resources?.length || 0, zones: data.zones?.length || 0, incidents: data.incidents?.length || 0 } });
      if (Array.isArray(data.resources)) setResources(data.resources.map(normalizeResource));
      if (Array.isArray(data.zones)) setZones(data.zones.map((z) => ({ ...z, points: z.boundary?.coordinates?.[0]?.map(([lon, lat]) => [lat, lon]) })));
      if (Array.isArray(data.incidents)) setIncidents(data.incidents.map(normalizeIncident));
      setResponderId(data.responderId ? String(data.responderId) : null);
      if (data.responderId && ['volunteer', 'ambulance'].includes(role)) {
        responderRoom = data.responderId;
        if (socket.connected) socket.emit('join:resource', String(responderRoom));
      }
    }).catch((error) => { console.error("MongoDB-backed /api/state request failed:", error); if (alive) { setMongoDataStatus({ state: "unavailable", counts: null }); setResources([]); setZones([]); setIncidents([]); } });
    const socket = io(SOCKET, { reconnectionAttempts: 2, timeout: 2500, autoConnect: true });
    socket.on('connect', () => { setConnected(true); if (['admin', 'police'].includes(role)) socket.emit('join:role', role); if (responderRoom) socket.emit('join:resource', String(responderRoom)); }); socket.on('disconnect', () => setConnected(false));
    const upsert = (payload) => {
      const incoming = normalizeIncident(payload?.incident || payload);
      setIncidents((current) => [incoming, ...current.filter((x) => x._id !== incoming._id && x.incidentId !== incoming.incidentId)]);
      setSosIncident((current) => current && (current._id === incoming._id || current.incidentId === incoming.incidentId)
        ? { ...current, ...incoming, location: incoming.location?.coordinates ? incoming.location : current.location }
        : current);
    };
    socket.on('incident:new', (payload) => { const incident = payload?.incident || payload; if (role === 'ambulance' && incident?.ambulanceId) playDispatchAlert(); upsert(payload); });
    socket.on('incident:updated', upsert);
    socket.on('dispatch:update', (payload) => { if (role === 'ambulance' && payload?.escalation) playDispatchAlert(); upsert(payload); });
    socket.on('resource:location', (resource) => setResources((current) => current.map((x) => x._id === resource._id ? normalizeResource(resource) : x)));
    socket.on('hospital:beds', (update) => setResources((current) => current.map((resource) => resource._id === update.resourceId ? { ...resource, bedsAvailable: update.bedsAvailable, status: update.status } : resource)));
    return () => { alive = false; socket.disconnect(); };
  }, [role]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);

  const navigateRole = (next) => { setRole(next); setTab(next === 'public' ? 'Home' : ROLE_TAB[next]); };
  const showSOS = (category = 'First-Aid') => { setSosCategory(category); setSosIncident(null); setSosOpen(true); };
  const createSOS = useCallback(async () => {
    setSosBusy(true);
    let position = { latitude: CENTER[0], longitude: CENTER[1], source: 'riverfront-area fallback' };
    if (navigator.geolocation) {
      try { const p = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 2600, maximumAge: 15000 })); position = { latitude: p.coords.latitude, longitude: p.coords.longitude, source: 'device GPS' }; } catch { /* Submit immediately with the event-area fallback. */ }
    }
    const payload = { category: sosCategory, latitude: position.latitude, longitude: position.longitude, deviceFingerprint: getFingerprint(), profile, gpsSource: position.source };
    let incident;
    try { const res = await apiFetch('/incidents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 4500); if (!res.ok) throw new Error(); incident = normalizeIncident(await res.json()); }
    catch { const zone = seedZones[Math.floor(Math.random() * seedZones.length)]; const [lat, lon] = randomPointInZone(zone); incident = normalizeIncident({ _id: `sim-${Date.now()}`, incidentId: `GD-${Date.now().toString(36).slice(-6).toUpperCase()}`, category: 'Severe', status: 'dispatched', ghatZone: zone.name, location: { type: 'Point', coordinates: [lon, lat] }, createdAt: new Date().toISOString(), dispatchCost: { roadDistanceKm: 1.42, crowdDensityScore: zone.densityScore, crowdPenalty: zone.densityScore * 2.5, total: 1.42 + zone.densityScore * 2.5 } }); }
    setIncidents((current) => [incident, ...current.filter((i) => i.incidentId !== incident.incidentId)]); setSosIncident(incident); setSosBusy(false);
  }, [profile, sosCategory]);
  const saveProfile = async (next) => {
    try { localStorage.setItem('godavari-profile', JSON.stringify(next)); } catch { setToast('This browser could not cache your profile; SOS will still work.'); }
    setProfile(next);
    try { await apiFetch('/profiles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) }, 3500); } catch { /* Local profile remains usable without API connectivity. */ }
  };
  const simulate = async () => {
    let incident;
    try { const r = await apiFetch('/simulate', { method: 'POST' }, 4500); if (!r.ok) throw new Error(); incident = normalizeIncident(await r.json()); }
    catch { incident = normalizeIncident({ _id: `sim-${Date.now()}`, incidentId: `GD-${Date.now().toString(36).slice(-6).toUpperCase()}`, category: 'Severe', status: 'dispatched', ghatZone: 'Pushkar Ghat', location: { type: 'Point', coordinates: [81.7867, 17.0012] }, createdAt: new Date().toISOString(), dispatchCost: { roadDistanceKm: 1.42, crowdDensityScore: 3, crowdPenalty: 7.5, total: 8.92 } }); }
    setIncidents((current) => [incident, ...current.filter((i) => i.incidentId !== incident.incidentId)]); setToast(`Test incident ${incident.incidentId} sent to the response feed.`);
  };
  const patchIncident = async (incident, endpoint, body) => {
    try { const res = await apiFetch(`/incidents/${incident._id || incident.incidentId}/${endpoint}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (res.ok) { const updated = normalizeIncident(await res.json()); setIncidents((current) => current.map((i) => i._id === incident._id || i.incidentId === incident.incidentId ? updated : i)); return updated; } } catch { /* keep the role demo interactive without the server */ }
    const escalationAmbulance = body.assessment === 'CRITICAL' && !incident.ambulanceId ? resources.filter((r) => r.kind === 'ambulance' && ['available', 'standby', 'online'].includes(r.status)).slice().sort((a, b) => distanceKmBetween(coordsOf(incident), coordsOf(a)) - distanceKmBetween(coordsOf(incident), coordsOf(b)))[0] : null;
const updated = normalizeIncident({ ...incident, ...body, status: body.assessment === 'CRITICAL' ? 'critical' : body.status || incident.status, assessment: body.assessment || incident.assessment, ...(escalationAmbulance ? { ambulanceId: escalationAmbulance._id } : {}) });
if (escalationAmbulance) setResources((current) => current.map((r) => r._id === escalationAmbulance._id ? { ...r, status: 'dispatched', assignedIncident: incident._id } : r));
    setIncidents((current) => current.map((i) => i._id === incident._id || i.incidentId === incident.incidentId ? updated : i)); return updated;
  };
  const accept = (incident) => patchIncident(incident, 'accept', { name: resources.find((r) => r.kind === 'volunteer')?.name || 'Volunteer' });
  const assessment = async (incident, value) => { const updated = await patchIncident(incident, 'assessment', { assessment: value }); if (value === 'CRITICAL') setToast('Critical escalation sent · ambulance and police dispatch requested.'); return updated; };
  const updateStatus = async (incident, status) => { const updated = await patchIncident(incident, 'status', { status }); if (status === 'traffic_blocked') setToast('Traffic block reported to Control Room and nearby Police.'); else if (status === 'corridor') setToast('Green corridor activated for the assigned ambulance route.'); return updated; };
  const updateDuty = useCallback(async (onDuty, id, coordinates) => {
    if (!id) return;
    let currentCoordinates = coordinates;
    if (onDuty && !currentCoordinates && navigator.geolocation) {
      try {
        const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 2500, maximumAge: 15000 }));
        currentCoordinates = [position.coords.longitude, position.coords.latitude];
      } catch { /* Keep the last known responder location when GPS is unavailable. */ }
    }
    const body = { onDuty, ...(currentCoordinates ? { coordinates: currentCoordinates } : {}) };
    try { await apiFetch(`/resources/${id}/duty`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch {}
    setResources((current) => current.map((r) => r._id === id ? { ...r, status: onDuty ? 'available' : 'offline', ...(currentCoordinates ? { coordinates: currentCoordinates, location: { type: 'Point', coordinates: currentCoordinates } } : {}) } : r));
  }, []);

  return <div className="app-shell" data-theme={theme}>
    <header className="topbar"><button className="brand" onClick={() => { setRole('public'); setTab('Home'); }}><span className="brand-mark"><Cross size={18} strokeWidth={2.5} /></span><span className="brand-text"><b>godavari<span>.</span></b><small>RESPONSE NETWORK</small></span></button><div className="event-label"><span className="event-line" /><div><b>GODAVARI PUSHKARALU</b><small>RAJAHMUNDRY · 2027</small></div><span className="event-line" /></div><div className="topbar-right"><div className="network-state"><i className={mongoDataStatus.state === 'connected' ? 'live-dot' : 'demo-dot'} />{mongoDataStatus.state === 'connected' ? `MongoDB · ${mongoDataStatus.counts.resources} resources / ${mongoDataStatus.counts.zones} zones / ${mongoDataStatus.counts.incidents} cases` : mongoDataStatus.state === 'unavailable' ? 'MongoDB unavailable' : 'Checking MongoDB…'}</div><ClockDisplay /><button className="top-icon"><Bell size={16} /><i /></button><div className="role-select-wrap"><span className="role-select-label">ROLE DEMO</span><select className="role-select" value={role} onChange={(e) => navigateRole(e.target.value)} aria-label="Switch role"><option value="public">Public view</option><option value="pilgrim">Pilgrim</option><option value="volunteer">Volunteer</option><option value="admin">Control room</option><option value="ambulance">Ambulance</option><option value="police">Police</option></select><ChevronDown size={14} className="role-chevron" /></div><button className="user-chip" onClick={() => setTab('My Account')}><span><UserRound size={15} /></span><b>{profile.fullName ? profile.fullName.split(' ')[0] : 'Account'}</b></button></div></header>
    <nav className="main-nav"><div className="nav-links"><button className={`nav-link ${tab === 'Home' ? 'active' : ''}`} onClick={() => { setRole('public'); setTab('Home'); }}><MapIcon size={15} />Home</button><button className={`nav-link ${tab === 'My Account' ? 'active' : ''}`} onClick={() => setTab('My Account')}><UserRound size={15} />My Account</button>{roleTab && <button className={`nav-link role-nav ${tab === roleTab ? 'active' : ''}`} onClick={() => setTab(roleTab)}><Activity size={15} />{roleTab}<span className="role-nav-badge">{ROLE_LABELS[role]}</span></button>}</div><div className="nav-context"><span className="context-marker"><MapPin size={13} /></span><span>Rajahmundry, Andhra Pradesh</span><span className="context-sep">/</span><span>East Godavari</span><button className="nav-help"><CircleHelp size={14} /> Help &amp; safety</button></div></nav>
    <main>{tab === 'Home' && <HomePage resources={resources} zones={zones} incidents={incidents} theme={theme} onSOS={showSOS} onRole={navigateRole} online={connected} />}{tab === 'My Account' && <AccountPage profile={profile} onSave={saveProfile} />}{tab === ROLE_TAB.pilgrim && role === 'pilgrim' && <PilgrimPage onSOS={showSOS} profile={profile} incidents={incidents} />}{tab === ROLE_TAB.volunteer && role === 'volunteer' && <VolunteerPage incidents={incidents} resources={resources} zones={zones} theme={theme} responderId={responderId} onAccept={accept} onAssessment={assessment} onDuty={updateDuty} online={connected} />}{tab === ROLE_TAB.admin && role === 'admin' && <AdminPage resources={resources} zones={zones} incidents={incidents} theme={theme} onSelectDestination={(incident, facility, source) => patchIncident(incident, 'destination', { destinationFacilityId: facility._id, destinationFacilitySource: source })} onIncident={(i) => setToast(`${i.incidentId} · ${i.category} · ${i.ghatZone}`)} online={connected} onSimulate={simulate} />}{tab === ROLE_TAB.ambulance && role === 'ambulance' && <AmbulancePage resources={resources} incidents={incidents} zones={zones} theme={theme} onStatus={updateStatus} online={connected} />}{tab === ROLE_TAB.police && role === 'police' && <PolicePage incidents={incidents} zones={zones} resources={resources} theme={theme} onStatus={updateStatus} />}</main>
    <footer className="app-footer"><span><span className="footer-brand-mark"><Cross size={13} /></span> Godavari Response Network</span><span>Built for safer pilgrim movement · Rajahmundry 2027</span><span>Emergency services <b>112</b></span></footer>
    <div className="dev-toolbar"><span className="dev-spark"><Sparkles size={13} /></span><span>DEMO TOOLS</span><button onClick={simulate}><Zap size={13} /> Simulate Pilgrim SOS</button><button className="dev-hide" onClick={(e) => e.currentTarget.parentElement.classList.toggle('minimized')}><ChevronDown size={13} /></button></div>
    {toast && <div className="toast"><CheckCircle2 size={16} />{toast}<button onClick={() => setToast('')}><X size={14} /></button></div>}
    {sosOpen && <SOSModal category={sosCategory} setCategory={setSosCategory} busy={sosBusy} onClose={() => setSosOpen(false)} onSubmit={createSOS} incident={sosIncident} profile={profile} />}
  </div>;
}

export default App;








