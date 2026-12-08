const mongoose = require('mongoose');

const clinicSettingsSchema = new mongoose.Schema(
  {
    clinicName: {
      type: String,
      default: 'MediSlot Multi-Speciality Clinic',
      trim: true,
    },
    contactPhone: {
      type: String,
      default: '9876543200',
      trim: true,
    },
    contactEmail: {
      type: String,
      default: 'contact@medislot.com',
      trim: true,
    },
    address: {
      type: String,
      default: 'CSPIT Campus, CHARUSAT',
      trim: true,
    },
    allowVideoConsultations: {
      type: Boolean,
      default: true,
    },
    videoDiscountPercent: {
      type: Number,
      default: 20,
      min: 0,
      max: 50,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ClinicSettings', clinicSettingsSchema);
