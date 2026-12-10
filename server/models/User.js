import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
  fullName: { type: String, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 30 },
  age: { type: Number, min: 0, max: 120 },
  bloodGroup: { type: String, trim: true },
  emergencyContact: { type: String, trim: true, maxlength: 120 },
  conditions: { type: String, trim: true, maxlength: 1000 },
  role: { type: String, enum: ['pilgrim', 'volunteer', 'admin', 'ambulance', 'police'], default: 'pilgrim' },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model('User', UserSchema);
