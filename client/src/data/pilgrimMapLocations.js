// Editable, pilgrim-facing map data. Keep coordinates as decimal latitude/longitude.
// The shoreline is a curved corridor, so include its supplied center point.
export const PILGRIM_SHORELINE = [
  { name: 'Kotilingala Revu', lat: 17.0221, lng: 81.7687 },
  { name: 'Godavari Bund Road · center', lat: 17.0006, lng: 81.7681 },
  { name: 'Gowthami Ghat', lat: 16.9898, lng: 81.7753 }
];

export const PILGRIM_HOSPITALS = [
  { id: 'hospital-kims', name: 'KIMS Hospital', lat: 17.0067, lng: 81.7895, address: 'Katari Gardens' },
  // Address-based point on Aryapuram Middle Street, near Gokavaram Bus Stand.
  // Coordinate source: https://www.dredge-india.com/files/vidal-hosp-list.pdf#page=5
  { id: 'hospital-sai', name: 'SAI Hospitals', lat: 17.013044, lng: 81.771571, address: 'Aryapuram Middle Street' },
  { id: 'hospital-smart', name: 'Smart Emergency Hospitals', lat: 17.0002, lng: 81.7851, address: 'Katari Gardens' },
  { id: 'hospital-sri-ganga', name: 'Sri Ganga Emergency & Multispeciality Hospital', lat: 17.0015, lng: 81.7892, address: 'Danavaipeta' }
];

// These camp positions use the earlier crowd-area coordinates where possible.
// Ghat-side points are shifted east of the supplied shoreline onto the town side.
export const PILGRIM_CAMPS = [
  { id: 'camp-kotilingala', name: 'Medical Camp · Kotilingala approach', lat: 17.0075, lng: 81.7700, zone: 'Kotilingala & Gautami Ghats' },
  { id: 'camp-shyamala', name: 'Medical Camp · Shyamala Centre', lat: 17.0016, lng: 81.7797, zone: 'Innespeta' },
  { id: 'camp-pushkar', name: 'Medical Camp · Pushkar Ghat approach', lat: 17.0006, lng: 81.7695, zone: 'Mangalavaripeta' },
  { id: 'camp-town-hall', name: 'Medical Camp · Town Hall Road Market', lat: 16.9959, lng: 81.7725, zone: 'Old Rajahmundry Area' },
  { id: 'camp-kota-gummam', name: 'Medical Camp · Kota Gummam', lat: 16.9944, lng: 81.7761, zone: 'Mangalavaripeta' },
  { id: 'camp-saraswati', name: 'Medical Camp · Saraswati Ghat approach', lat: 16.9918, lng: 81.7752, zone: 'Tyagaraja Nagar' }
];

// Editable demo staging locations, placed at the named road/market approaches.
export const PILGRIM_AMBULANCES = [
  { id: 'ambulance-lingampeta', name: 'Ambulance · Aryapuram north approach', lat: 17.0163, lng: 81.7742, zone: 'Lingampeta / Aryapuram' },
  { id: 'ambulance-shyamala', name: 'Ambulance · Innespeta north approach', lat: 17.0055, lng: 81.7790, zone: 'Shyamala Centre' },
  { id: 'ambulance-kota-gummam', name: 'Ambulance · Gowthami Ghat land approach', lat: 16.9918, lng: 81.7795, zone: 'Southern riverfront' }
];

// Keep new camp markers at least this far from a listed hospital.
export const MIN_CAMP_HOSPITAL_DISTANCE_KM = 0.5;
// A small east-side margin keeps markers away from the river edge itself.
export const SHORELINE_LAND_BUFFER_DEGREES = 0.00055;
