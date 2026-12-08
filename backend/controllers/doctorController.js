const Doctor = require('../models/Doctor');
const cache = require('../utils/cache');

const DOCTORS_CACHE_KEY = 'doctors:all';

const getDoctors = async (req, res, next) => {
  try {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        doctors: cachedDoctors,
      });
    }

    const doctors = await Doctor.find({ isActive: { $ne: false } }).sort({ name: 1 }).lean();
    cache.set(DOCTORS_CACHE_KEY, doctors);
    res.set('X-Cache', 'MISS');

    return res.status(200).json({
      success: true,
      doctors,
    });
  } catch (err) {
    next(err);
  }
};

const toggleDoctorAvailability = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const ownDoctor = await Doctor.findOne({ userId: req.user.id });
      if (!ownDoctor || ownDoctor._id.toString() !== doctor._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only manage your own availability.',
        });
      }
    }

    doctor.isAvailable = !doctor.isAvailable;
    await doctor.save();

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      doctor,
    });
  } catch (err) {
    next(err);
  }
};

const createDoctor = async (req, res, next) => {
  try {
    const { name, specialization, consultationFee, isAvailable = true } = req.body || {};

    const doctor = await Doctor.create({
      name,
      specialization,
      consultationFee,
      isAvailable,
    });

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(201).json({
      success: true,
      doctor,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDoctors, toggleDoctorAvailability, createDoctor };
