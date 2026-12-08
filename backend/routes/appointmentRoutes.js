const express = require('express');
const {
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  getAllAppointments,
  cancelAppointment,
  updateAppointmentStatus,
} = require('../controllers/appointmentController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');

const router = express.Router();

router.get('/', authGuard, authorize('doctor', 'admin'), getAllAppointments);
router.get('/doctor', authGuard, authorize('doctor'), getDoctorAppointments);
router.post('/', authGuard, authorize('patient'), validateAppointment, bookAppointment);
router.get('/my', authGuard, authorize('patient'), getMyAppointments);
router.patch('/:id/cancel', authGuard, cancelAppointment);
router.patch('/:id/status', authGuard, authorize('doctor'), updateAppointmentStatus);

module.exports = router;
