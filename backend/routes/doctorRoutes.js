const express = require('express');
const { getDoctors, toggleDoctorAvailability, createDoctor } = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.get('/', getDoctors);
router.post('/', authGuard, authorize('admin'), createDoctor);
router.patch('/:id', authGuard, authorize('doctor', 'admin'), toggleDoctorAvailability);

module.exports = router;
