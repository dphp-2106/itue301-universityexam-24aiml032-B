const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const {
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
} = require('../controllers/adminController');

const router = express.Router();

// All /api/v1/admin/* endpoints strictly require admin role
router.use(authGuard, authorize('admin'));

router.get('/dashboard', getDashboard);

router.get('/patients', getPatients);
router.get('/patients/:id/appointments', getPatientAppointments);
router.patch('/patients/:id', updatePatient);
router.delete('/patients/:id', deletePatient);

router.get('/doctors', getAdminDoctors);
router.post('/doctors', createAdminDoctor);
router.patch('/doctors/:id', updateAdminDoctor);
router.patch('/doctors/:id/reset-password', resetDoctorPassword);
router.get('/doctors/:id/appointments', getDoctorAppointments);
router.delete('/doctors/:id', deleteAdminDoctor);

router.get('/appointments', getAdminAppointments);
router.patch('/appointments/:id/cancel', cancelAdminAppointment);

router.get('/reports', getReports);

router.get('/settings', getSettings);
router.patch('/settings', updateSettings);
router.patch('/profile', updateAdminProfile);
router.patch('/change-password', changeAdminPassword);

module.exports = router;
