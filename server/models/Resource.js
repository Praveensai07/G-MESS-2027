import mongoose from 'mongoose';

const ResourceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  kind: { type: String, enum: ['ambulance', 'camp', 'hospital', 'volunteer', 'police'], required: true, index: true },
  location: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } },
  zone: { type: String, default: 'Rajahmundry' },
  status: { type: String, default: 'available' },
  onDuty: { type: Boolean, default: true },
  bedsAvailable: { type: Number, default: 0 },
  phone: { type: String },
  crowdScore: { type: Number, min: 1, max: 10, default: 3 },
  assignedIncident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident' },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });
ResourceSchema.index({ location: '2dsphere' });

export default mongoose.model('Resource', ResourceSchema);
