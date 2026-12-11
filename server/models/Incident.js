import mongoose from 'mongoose';

const IncidentSchema = new mongoose.Schema({
  incidentId: { type: String, unique: true, index: true },
  category: { type: String, enum: ['First-Aid', 'Severe', 'Critical Emergency', 'Police Assistance'], required: true },
  status: { type: String, enum: ['new', 'volunteer_assigned', 'accepted', 'urgent', 'critical', 'dispatched', 'en_route', 'onboard', 'hospital', 'police_en_route', 'corridor', 'secured', 'traffic_blocked', 'resolved'], default: 'new', index: true },
  location: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } },
  ghatZone: { type: String, default: 'Riverfront zone' },
  patient: { type: mongoose.Schema.Types.Mixed, default: {} },
  gpsSource: { type: String, default: 'device GPS' },
  deviceFingerprint: { type: String, index: true },
  clientIpHash: { type: String },
  duplicateCount: { type: Number, default: 0 },
  spamFlagged: { type: Boolean, default: false },
  spamReason: { type: String },
  volunteerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
  ambulanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
  policeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
  destinationFacilityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', default: null },
  destinationFacilitySource: { type: String, enum: ['recommended', 'operator'], default: 'recommended' },
  dispatchCost: { type: mongoose.Schema.Types.Mixed },
  progress: { type: [mongoose.Schema.Types.Mixed], default: [] },
  assessment: { type: String },
  createdAt: { type: Date, default: Date.now, index: true },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });
IncidentSchema.index({ location: '2dsphere' });

export default mongoose.model('Incident', IncidentSchema);
