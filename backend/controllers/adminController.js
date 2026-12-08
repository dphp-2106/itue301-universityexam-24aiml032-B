const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const ClinicSettings = require('../models/ClinicSettings');
const cache = require('../utils/cache');

const DOCTORS_CACHE_KEY = 'doctors:all';

// 1. GET /api/v1/admin/dashboard
const getDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const todayEnd = new Date(todayStart);
    todayEnd.setUTCDate(todayEnd.getUTCDate() + 1);

    const [
      totalPatients,
      doctors,
      totalAppointments,
      todaysAppointments,
      bookedAppointments,
      checkedInAppointments,
      inConsultationAppointments,
      completedAppointments,
      cancelledAppointments,
      inPersonCount,
      videoCount,
    ] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      Doctor.find({ isActive: { $ne: false } }).lean(),
      Appointment.countDocuments(),
      Appointment.countDocuments({ date: { $gte: todayStart, $lt: todayEnd } }),
      Appointment.countDocuments({ status: 'booked' }),
      Appointment.countDocuments({ status: 'checked-in' }),
      Appointment.countDocuments({ status: 'in-consultation' }),
      Appointment.countDocuments({ status: 'completed' }),
      Appointment.countDocuments({ status: 'cancelled' }),
      Appointment.countDocuments({ visitType: 'in-person' }),
      Appointment.countDocuments({ visitType: 'video' }),
    ]);

    const totalDoctors = doctors.length;
    const availableDoctors = doctors.filter((d) => d.isAvailable && !d.onLeave).length;
    const unavailableDoctors = totalDoctors - availableDoctors;

    return res.status(200).json({
      success: true,
      stats: {
        totalPatients,
        totalDoctors,
        availableDoctors,
        unavailableDoctors,
        totalAppointments,
        todaysAppointments,
        bookedAppointments,
        checkedInAppointments,
        inConsultationAppointments,
        completedAppointments,
        cancelledAppointments,
        inPersonCount,
        videoCount,
      },
    });
  } catch (err) {
    next(err);
  }
};

// 2. GET /api/v1/admin/patients
const getPatients = async (req, res, next) => {
  try {
    const { search } = req.query;
    const query = { role: 'patient' };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const patients = await User.find(query).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, patients });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/patients/:id/appointments
const getPatientAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.params.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization')
      .lean();
    return res.status(200).json({ success: true, appointments });
  } catch (err) {
    next(err);
  }
};

// 3. PATCH /api/v1/admin/patients/:id
const updatePatient = async (req, res, next) => {
  try {
    const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const { isActive, name, phone } = req.body || {};
    if (typeof isActive === 'boolean') patient.isActive = isActive;
    if (typeof name === 'string' && name.trim()) patient.name = name.trim();
    if (typeof phone === 'string' && phone.trim()) patient.phone = phone.trim();

    await patient.save();
    return res.status(200).json({ success: true, patient });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/admin/patients/:id
const deletePatient = async (req, res, next) => {
  try {
    const patient = await User.findOneAndDelete({ _id: req.params.id, role: 'patient' });
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }
    return res.status(200).json({ success: true, message: 'Patient account deleted.' });
  } catch (err) {
    next(err);
  }
};

// 4. POST /api/v1/admin/doctors (creates individual User + linked Doctor profile)
const createAdminDoctor = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone = '9876543210',
      specialization,
      consultationFee,
      isAvailable = true,
      onLeave = false,
      workingDays,
      consultationStart,
      consultationEnd,
      availableSlots,
    } = req.body || {};

    if (!email || !password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Doctor email and an initial password (min 6 characters) are required.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const doctorUser = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: 'doctor',
      isActive: true,
    });

    try {
      const doctor = await Doctor.create({
        userId: doctorUser._id,
        name,
        specialization,
        consultationFee,
        isAvailable,
        isActive: true,
        onLeave,
        ...(workingDays ? { workingDays } : {}),
        ...(consultationStart ? { consultationStart } : {}),
        ...(consultationEnd ? { consultationEnd } : {}),
        ...(availableSlots ? { availableSlots } : {}),
      });

      const populatedDoctor = await Doctor.findById(doctor._id)
        .populate('userId', 'email phone isActive')
        .lean();

      cache.del(DOCTORS_CACHE_KEY);
      return res.status(201).json({ success: true, doctor: populatedDoctor });
    } catch (docErr) {
      await User.findByIdAndDelete(doctorUser._id);
      throw docErr;
    }
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/doctors (includes linked User email/status)
const getAdminDoctors = async (req, res, next) => {
  try {
    const doctors = await Doctor.find()
      .populate('userId', 'email phone isActive')
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, doctors });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/doctors/:id
const updateAdminDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    const {
      name,
      specialization,
      consultationFee,
      isAvailable,
      isActive,
      onLeave,
      workingDays,
      consultationStart,
      consultationEnd,
      availableSlots,
    } = req.body || {};

    if (typeof name === 'string' && name.trim()) doctor.name = name.trim();
    if (typeof specialization === 'string' && specialization.trim()) {
      doctor.specialization = specialization.trim();
    }
    if (consultationFee !== undefined) doctor.consultationFee = Number(consultationFee);
    if (typeof isAvailable === 'boolean') doctor.isAvailable = isAvailable;
    if (typeof isActive === 'boolean') doctor.isActive = isActive;
    if (typeof onLeave === 'boolean') {
      doctor.onLeave = onLeave;
      if (onLeave) doctor.isAvailable = false;
    }
    if (Array.isArray(workingDays)) doctor.workingDays = workingDays;
    if (typeof consultationStart === 'string') doctor.consultationStart = consultationStart;
    if (typeof consultationEnd === 'string') doctor.consultationEnd = consultationEnd;
    if (Array.isArray(availableSlots)) doctor.availableSlots = availableSlots;

    await doctor.save();

    if (doctor.userId) {
      const userUpdate = {};
      if (typeof name === 'string' && name.trim()) userUpdate.name = name.trim();
      if (typeof isActive === 'boolean') userUpdate.isActive = isActive;
      if (Object.keys(userUpdate).length > 0) {
        await User.findByIdAndUpdate(doctor.userId, userUpdate);
      }
    }

    const populatedDoctor = await Doctor.findById(doctor._id)
      .populate('userId', 'email phone isActive')
      .lean();

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({ success: true, doctor: populatedDoctor });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/doctors/:id/reset-password
const resetDoctorPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body || {};
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
      });
    }

    const doctor = await Doctor.findById(req.params.id);
    if (!doctor || !doctor.userId) {
      return res.status(404).json({ success: false, message: 'Doctor user account not found.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.findByIdAndUpdate(doctor.userId, { password: hashedPassword });

    return res.status(200).json({
      success: true,
      message: `Password reset successfully for ${doctor.name}.`,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/doctors/:id/appointments
const getDoctorAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ doctorId: req.params.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('patientId', 'name email phone')
      .lean();
    return res.status(200).json({ success: true, appointments });
  } catch (err) {
    next(err);
  }
};

// 5. DELETE /api/v1/admin/doctors/:id
const deleteAdminDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    // Soft-remove from active list so historical appointments remain intact
    doctor.isActive = false;
    doctor.isAvailable = false;
    await doctor.save();

    if (doctor.userId) {
      await User.findByIdAndUpdate(doctor.userId, { isActive: false });
    }

    const populatedDoctor = await Doctor.findById(doctor._id)
      .populate('userId', 'email phone isActive')
      .lean();

    cache.del(DOCTORS_CACHE_KEY);
    return res.status(200).json({
      success: true,
      message: 'Doctor removed from active clinic list.',
      doctor: populatedDoctor,
    });
  } catch (err) {
    next(err);
  }
};

// 6. GET /api/v1/admin/appointments
const getAdminAppointments = async (req, res, next) => {
  try {
    const { appointmentNo, patientId, doctorId, date, status } = req.query;
    const query = {};

    if (appointmentNo && appointmentNo.trim()) {
      query.appointmentNo = new RegExp(appointmentNo.trim(), 'i');
    }
    if (patientId) query.patientId = patientId;
    if (doctorId) query.doctorId = doctorId;
    if (status && status !== 'All') query.status = status;
    if (date) {
      const parsed = new Date(date);
      if (!Number.isNaN(parsed.getTime())) {
        const dayStart = new Date(
          Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
        );
        const dayEnd = new Date(dayStart);
        dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
        query.date = { $gte: dayStart, $lt: dayEnd };
      }
    }

    const appointments = await Appointment.find(query)
      .sort({ date: -1, createdAt: -1 })
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization')
      .lean();

    return res.status(200).json({ success: true, appointments });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/appointments/:id/cancel
const cancelAdminAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email phone')
      .populate('doctorId', 'name specialization');

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    if (appointment.status === 'completed' || appointment.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment that is already "${appointment.status}".`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    return res.status(200).json({ success: true, appointment });
  } catch (err) {
    next(err);
  }
};

// 7. GET /api/v1/admin/reports
const getReports = async (req, res, next) => {
  try {
    const [appointments, doctors, patients] = await Promise.all([
      Appointment.find().populate('doctorId', 'name specialization').lean(),
      Doctor.find({ isActive: { $ne: false } }).lean(),
      User.find({ role: 'patient' }).sort({ createdAt: -1 }).lean(),
    ]);

    const dailyMap = {};
    const monthlyMap = {};
    const doctorMap = {};
    let inPersonCount = 0;
    let videoCount = 0;
    let cancelledCount = 0;

    for (const appt of appointments) {
      const dateStr = new Date(appt.date).toISOString().slice(0, 10);
      const monthStr = dateStr.slice(0, 7);

      dailyMap[dateStr] = (dailyMap[dateStr] || 0) + 1;
      monthlyMap[monthStr] = (monthlyMap[monthStr] || 0) + 1;

      const docName = appt.doctorId?.name || 'Unknown';
      if (!doctorMap[docName]) {
        doctorMap[docName] = {
          doctorName: docName,
          specialization: appt.doctorId?.specialization || '',
          total: 0,
          completed: 0,
          cancelled: 0,
          revenue: 0,
        };
      }
      doctorMap[docName].total += 1;
      if (appt.status === 'completed') doctorMap[docName].completed += 1;
      if (appt.status === 'cancelled') {
        doctorMap[docName].cancelled += 1;
        cancelledCount += 1;
      } else {
        doctorMap[docName].revenue += appt.fee || 0;
      }

      if (appt.visitType === 'video') videoCount += 1;
      else inPersonCount += 1;
    }

    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setUTCDate(now.getUTCDate() - 7);
    const weeklyAppointments = appointments.filter(
      (a) => new Date(a.date) >= sevenDaysAgo
    ).length;

    const daily = Object.entries(dailyMap)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const monthly = Object.entries(monthlyMap)
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => b.month.localeCompare(a.month));

    const doctorWise = Object.values(doctorMap).sort((a, b) => b.total - a.total);

    const totalAppointments = appointments.length;
    const cancellationRate =
      totalAppointments > 0 ? Math.round((cancelledCount / totalAppointments) * 100) : 0;

    return res.status(200).json({
      success: true,
      reports: {
        daily,
        weekly: { last7DaysCount: weeklyAppointments },
        monthly,
        doctorWise,
        mostBookedDoctors: doctorWise.slice(0, 3),
        patientRegistrations: {
          totalPatients: patients.length,
          recentPatients: patients.slice(0, 5),
        },
        visitTypeStats: {
          inPerson: inPersonCount,
          video: videoCount,
        },
        cancellationStats: {
          totalCancelled: cancelledCount,
          totalAppointments,
          cancellationRate,
        },
        activeDoctorsCount: doctors.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// 8. Settings & Admin Profile
const getSettings = async (req, res, next) => {
  try {
    let settings = await ClinicSettings.findOne();
    if (!settings) {
      settings = await ClinicSettings.create({});
    }
    return res.status(200).json({ success: true, settings });
  } catch (err) {
    next(err);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    let settings = await ClinicSettings.findOne();
    if (!settings) {
      settings = await ClinicSettings.create({});
    }

    const {
      clinicName,
      contactPhone,
      contactEmail,
      address,
      allowVideoConsultations,
      videoDiscountPercent,
    } = req.body || {};

    if (typeof clinicName === 'string' && clinicName.trim()) settings.clinicName = clinicName.trim();
    if (typeof contactPhone === 'string' && contactPhone.trim()) settings.contactPhone = contactPhone.trim();
    if (typeof contactEmail === 'string' && contactEmail.trim()) settings.contactEmail = contactEmail.trim();
    if (typeof address === 'string' && address.trim()) settings.address = address.trim();
    if (typeof allowVideoConsultations === 'boolean') {
      settings.allowVideoConsultations = allowVideoConsultations;
    }
    if (videoDiscountPercent !== undefined) {
      settings.videoDiscountPercent = Number(videoDiscountPercent);
    }

    await settings.save();
    return res.status(200).json({ success: true, settings });
  } catch (err) {
    next(err);
  }
};

const updateAdminProfile = async (req, res, next) => {
  try {
    const admin = await User.findById(req.user.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin user not found.' });
    }

    const { name, phone, email } = req.body || {};
    if (typeof name === 'string' && name.trim()) admin.name = name.trim();
    if (typeof phone === 'string' && phone.trim()) admin.phone = phone.trim();
    if (typeof email === 'string' && email.trim()) admin.email = email.trim().toLowerCase();

    await admin.save();
    return res.status(200).json({
      success: true,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        role: admin.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

const changeAdminPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Current password and a new password (min 6 chars) are required.',
      });
    }

    const admin = await User.findById(req.user.id).select('+password');
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin user not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, admin.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    admin.password = await bcrypt.hash(newPassword, 10);
    await admin.save();

    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboard,
  getPatients,
  getPatientAppointments,
  updatePatient,
  deletePatient,
  createAdminDoctor,
  getAdminDoctors,
  updateAdminDoctor,
  resetDoctorPassword,
  getDoctorAppointments,
  deleteAdminDoctor,
  getAdminAppointments,
  cancelAdminAppointment,
  getReports,
  getSettings,
  updateSettings,
  updateAdminProfile,
  changeAdminPassword,
};
