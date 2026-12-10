import mongoose from 'mongoose';

const CrowdZoneSchema = new mongoose.Schema({
  name: { type: String, required: true },
  neighborhood: { type: String, default: '' },
  level: { type: String, enum: ['clear', 'moderate', 'high', 'critical'], default: 'moderate' },
  densityScore: { type: Number, min: 1, max: 10, default: 3 },
  // Polygon coordinates follow GeoJSON order: [longitude, latitude].
  boundary: { type: { type: String, enum: ['Polygon'], default: 'Polygon' }, coordinates: { type: [[[Number]]], required: true } },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });
CrowdZoneSchema.index({ boundary: '2dsphere' });

export default mongoose.model('CrowdZone', CrowdZoneSchema);
