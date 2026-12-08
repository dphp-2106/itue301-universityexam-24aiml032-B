const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const appointmentEvents = require('../events/appointmentEvents');

const STATUS_TRANSITIONS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const normalizeUtcDate = (dateInput) => {
  const parsed = new Date(dateInput);
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

const generateAppointmentNo = () => {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
};

const bookAppointment = async (req, res, next) => {
  try {
    const { doctorId, date, timeSlot, visitType = 'in-person' } = req.body;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable || doctor.onLeave || doctor.isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is currently unavailable.',
      });
    }

    if (
      Array.isArray(doctor.availableSlots) &&
      doctor.availableSlots.length > 0 &&
      !doctor.availableSlots.includes(timeSlot)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Selected time slot is not available for this doctor.',
      });
    }

    const normalizedDate = normalizeUtcDate(date);

    const existingClash = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingClash) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointmentNo = generateAppointmentNo();

    const appointment = await Appointment.create({
      appointmentNo,
      patientId: req.user.id,
      doctorId,
      date: normalizedDate,
      timeSlot,
      visitType,
      fee,
      status: 'booked',
    });

    const populatedAppointment = await Appointment.findById(appointment._id).populate(
      'doctorId',
      'name specialization'
    );

    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: normalizedDate,
      timeSlot: appointment.timeSlot,
    });

    return res.status(201).json({
      success: true,
      appointment: populatedAppointment,
    });
  } catch (err) {
    next(err);
  }
};

const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    next(err);
  }
};

const getDoctorAppointments = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user.id });
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: 'No doctor profile is linked to this account.',
      });
    }

    const appointments = await Appointment.find({ doctorId: doctor._id })
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization')
      .sort({ date: -1, timeSlot: 1 });

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    next(err);
  }
};

const getAllAppointments = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'doctor') {
      const ownDoctor = await Doctor.findOne({ userId: req.user.id });
      if (!ownDoctor) {
        return res.status(403).json({
          success: false,
          message: 'No doctor profile is linked to this account.',
        });
      }
      filter.doctorId = ownDoctor._id;
    }

    const appointments = await Appointment.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone');

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    next(err);
  }
};

const cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate(
      'doctorId',
      'name specialization'
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const ownDoctor = await Doctor.findOne({ userId: req.user.id });
      if (!ownDoctor || appointment.doctorId?._id.toString() !== ownDoctor._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only update your own assigned appointments.',
        });
      }
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only appointments with status "booked" can be cancelled.',
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (err) {
    next(err);
  }
};

const updateAppointmentStatus = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id).populate(
      'doctorId',
      'name specialization'
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const ownDoctor = await Doctor.findOne({ userId: req.user.id });
      if (!ownDoctor || appointment.doctorId?._id.toString() !== ownDoctor._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only update your own assigned appointments.',
        });
      }
    }

    const expectedNextStatus = STATUS_TRANSITIONS[appointment.status];
    if (!expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance status from "${appointment.status}".`,
      });
    }

    const { status } = req.body || {};
    if (status && status !== expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition. Expected next status: "${expectedNextStatus}".`,
      });
    }

    appointment.status = expectedNextStatus;
    await appointment.save();

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  getAllAppointments,
  cancelAppointment,
  updateAppointmentStatus,
};
