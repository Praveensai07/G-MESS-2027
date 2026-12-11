import 'dotenv/config';
import mongoose from 'mongoose';
import Resource from '../models/Resource.js';
import CrowdZone from '../models/CrowdZone.js';

const resources = [
  { name: 'Ambulance 01 · GGH', kind: 'ambulance', location: [81.7837, 17.0056], zone: 'Government General Hospital', status: 'available', crowdScore: 2 },
  { name: 'Ambulance 02 · Pushkar', kind: 'ambulance', location: [81.7901, 17.0001], zone: 'Pushkar Ghat', status: 'standby', crowdScore: 7 },
  { name: 'Ambulance 03 · Dowleswaram', kind: 'ambulance', location: [81.7892, 16.9587], zone: 'Dowleswaram', status: 'available', crowdScore: 3 },
  { name: 'Ambulance 04 · Bommuru', kind: 'ambulance', location: [81.8018, 17.0124], zone: 'Bommuru', status: 'available', crowdScore: 4 },
  { name: 'Ambulance 05 · Vemagiri', kind: 'ambulance', location: [81.7752, 16.9818], zone: 'Vemagiri', status: 'standby', crowdScore: 4 },
  { name: 'First Aid · Pushkar Ghat', kind: 'camp', location: [81.7864, 17.0007], zone: 'Pushkar Ghat', status: 'open' },
  { name: 'Medical Camp · Kotilingala', kind: 'camp', location: [81.7839, 17.0069], zone: 'Kotilingala Ghat', status: 'open' },
  { name: 'Saraswati Ghat Aid Post', kind: 'camp', location: [81.7893, 16.9957], zone: 'Saraswati Ghat', status: 'open' },
  { name: 'River View Aid Camp', kind: 'camp', location: [81.7768, 17.0107], zone: 'Vemagiri', status: 'open' },
  { name: 'Bommuru First Aid Post', kind: 'camp', location: [81.8056, 17.0218], zone: 'Bommuru', status: 'open' },
  { name: 'Dhavaleswaram Medical Camp', kind: 'camp', location: [81.7972, 16.9776], zone: 'Dhavaleswaram', status: 'open' },
  { name: 'Government General Hospital', kind: 'hospital', location: [81.7837, 17.0056], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { name: 'Area Hospital · Dowleswaram', kind: 'hospital', location: [81.7883, 16.9601], zone: 'Dowleswaram', bedsAvailable: 7, status: 'connected' },
  { name: 'Bommuru Community Hospital', kind: 'hospital', location: [81.8074, 17.0186], zone: 'Bommuru', bedsAvailable: 14, status: 'connected' },
  { name: 'Vemagiri Emergency Hospital', kind: 'hospital', location: [81.7718, 16.9894], zone: 'Vemagiri', bedsAvailable: 10, status: 'connected' },
  { name: 'Kadiyapulanka Care Hospital', kind: 'hospital', location: [81.7978, 16.9862], zone: 'Kadiyapulanka', bedsAvailable: 12, status: 'connected' },
  { name: "Gangina Mother and Children's Hospital", kind: 'hospital', location: [81.7715, 17.0005], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { name: 'SAI HOSPITALS', kind: 'hospital', location: [81.7758, 17.0005], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { name: 'Royal Hospital', kind: 'hospital', location: [81.7745, 17.0005], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { name: 'Vaddadi Hospital', kind: 'hospital', location: [81.7782, 17.0041], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { name: 'KIMS Hospital', kind: 'hospital', location: [81.7895, 17.0067], zone: 'Rajahmundry', status: 'listed' },
  { name: 'Smart Emergency Hospitals', kind: 'hospital', location: [81.7851, 17.0002], zone: 'Rajahmundry', status: 'listed' },
  { name: 'Sri Ganga Emergency & Multispeciality Hospital', kind: 'hospital', location: [81.7892, 17.0015], zone: 'Rajahmundry', status: 'listed' },
  { name: 'Volunteer · Anjali R.', kind: 'volunteer', location: [81.7854, 17.002], zone: 'Pushkar Ghat', status: 'available' },
  { name: 'Volunteer · Ravi K.', kind: 'volunteer', location: [81.7922, 16.9984], zone: 'Gowthami Ghat', status: 'available' },
  { name: 'Volunteer · Meena S.', kind: 'volunteer', location: [81.7815, 17.0061], zone: 'Kotilingala Ghat', status: 'available' },
  { name: 'Volunteer · Kiran P.', kind: 'volunteer', location: [81.7762, 16.9924], zone: 'Vemagiri', status: 'available' },
  { name: 'Volunteer · Lakshmi T.', kind: 'volunteer', location: [81.8057, 17.0162], zone: 'Bommuru', status: 'available' },
  { name: 'Police Post · Pushkar', kind: 'police', location: [81.7871, 16.9987], zone: 'Pushkar Ghat', status: 'on duty' },
  { name: 'Police Post · Dowleswaram', kind: 'police', location: [81.7914, 16.9612], zone: 'Dowleswaram', status: 'on duty' }
].map((r) => ({ ...r, location: { type: 'Point', coordinates: r.location }, onDuty: true }));

const zone = (name, neighborhood, level, score, center, dx = 0.0031, dy = 0.0030) => ({
  name, neighborhood, level, densityScore: score, boundary: { type: 'Polygon', coordinates: [[
    [center[0] - dx, center[1] - dy], [center[0] + dx, center[1] - dy],
    [center[0] + dx, center[1] + dy], [center[0] - dx, center[1] + dy], [center[0] - dx, center[1] - dy]
  ]] }
});
const zones = [
  zone('Shyamala Centre (Main Road)', 'Innespeta, Rajamahendravaram', 'high', 8, [81.7797, 17.0016], 0.0031, 0.0030),
  zone('Kota Gummam (Main Road)', 'Mangalavaripeta, Rajamahendravaram', 'high', 8, [81.7761, 16.9944], 0.0031, 0.0030),
  zone('Town Hall Road Market', 'Old Rajahmundry Area, Rajamahendravaram', 'high', 8, [81.7725, 16.9959], 0.0031, 0.0030),
  zone('Lingampeta Fish Market', 'Aryapuram, Rajamahendravaram', 'moderate', 7, [81.7738, 17.0145], 0.0024, 0.0023),
  zone('Pushkar Ghat', 'Mangalavaripeta sector, Rajamahendravaram', 'critical', 10, [81.7681, 17.0006], 0.0038, 0.0037),
  zone('Saraswati Ghat', 'Tyagaraja Nagar sector, Rajamahendravaram', 'high', 9, [81.7687, 16.9918], 0.0034, 0.0032),
  zone('Kotilingala & Gautami Ghats', 'Riverfront Temple Corridor, Rajamahendravaram', 'high', 9, [81.7680, 17.0075], 0.0008, 0.0025)
];

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI is missing. Create server/.env from server/.env.example and set your Atlas connection string.');
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  await Resource.bulkWrite(resources.map((resource) => ({
    updateOne: { filter: { name: resource.name }, update: { $setOnInsert: resource }, upsert: true }
  })));
  await CrowdZone.deleteMany({});
  await CrowdZone.insertMany(zones);
  console.log(`Updated ${zones.length} crowd zones for Rajahmundry; existing resources were preserved.`);
} finally { await mongoose.disconnect(); }
