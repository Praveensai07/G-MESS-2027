import 'dotenv/config';
import mongoose from 'mongoose';
import Resource from '../models/Resource.js';
import CrowdZone from '../models/CrowdZone.js';

const resources = [
  { name: 'Ambulance 01 · GGH', kind: 'ambulance', location: [81.7837, 17.0056], zone: 'Government General Hospital', status: 'available', crowdScore: 2 },
  { name: 'Ambulance 02 · Pushkar', kind: 'ambulance', location: [81.7901, 17.0001], zone: 'Pushkar Ghat', status: 'standby', crowdScore: 7 },
  { name: 'Ambulance 03 · Dowleswaram', kind: 'ambulance', location: [81.7892, 16.9587], zone: 'Dowleswaram', status: 'available', crowdScore: 3 },
  { name: 'First Aid · Pushkar Ghat', kind: 'camp', location: [81.7864, 17.0007], zone: 'Pushkar Ghat', status: 'open' },
  { name: 'Medical Camp · Kotilingala', kind: 'camp', location: [81.7839, 17.0069], zone: 'Kotilingala Ghat', status: 'open' },
  { name: 'Saraswati Ghat Aid Post', kind: 'camp', location: [81.7893, 16.9957], zone: 'Saraswati Ghat', status: 'open' },
  { name: 'Government General Hospital', kind: 'hospital', location: [81.7837, 17.0056], zone: 'Rajahmundry', bedsAvailable: 18, status: 'connected' },
  { name: 'Area Hospital · Dowleswaram', kind: 'hospital', location: [81.7883, 16.9601], zone: 'Dowleswaram', bedsAvailable: 7, status: 'connected' },
  { name: 'Volunteer · Anjali R.', kind: 'volunteer', location: [81.7854, 17.002], zone: 'Pushkar Ghat', status: 'available' },
  { name: 'Volunteer · Ravi K.', kind: 'volunteer', location: [81.7922, 16.9984], zone: 'Gowthami Ghat', status: 'available' },
  { name: 'Volunteer · Meena S.', kind: 'volunteer', location: [81.7815, 17.0061], zone: 'Kotilingala Ghat', status: 'available' },
  { name: 'Police Post · Pushkar', kind: 'police', location: [81.7871, 16.9987], zone: 'Pushkar Ghat', status: 'on duty' },
  { name: 'Police Post · Dowleswaram', kind: 'police', location: [81.7914, 16.9612], zone: 'Dowleswaram', status: 'on duty' }
].map((r) => ({ ...r, location: { type: 'Point', coordinates: r.location }, onDuty: true }));

const zone = (name, level, score, center, dx = 0.0011, dy = 0.0005) => ({
  name, level, densityScore: score, boundary: { type: 'Polygon', coordinates: [[
    [center[0] - dx, center[1] - dy], [center[0] + dx, center[1] - dy],
    [center[0] + dx, center[1] + dy], [center[0] - dx, center[1] + dy], [center[0] - dx, center[1] - dy]
  ]] }
});
const zones = [
  zone('Pushkar Ghat · high footfall', 'high', 8, [81.7861, 17.0002]),
  zone('Kotilingala Ghat · moderate', 'moderate', 5, [81.784, 17.0065]),
  zone('Gowthami Ghat · dense approach', 'high', 7, [81.7916, 16.9973]),
  zone('Saraswati Ghat · open corridor', 'clear', 2, [81.7892, 16.9949]),
  zone('Dowleswaram · clear route', 'clear', 2, [81.7892, 16.9602], 0.0017, 0.0008)
];

try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/godavari_response');
  await Resource.deleteMany({}); await CrowdZone.deleteMany({});
  await Resource.insertMany(resources); await CrowdZone.insertMany(zones);
  console.log(`Seeded ${resources.length} response resources and ${zones.length} crowd zones for Rajahmundry.`);
} finally { await mongoose.disconnect(); }
