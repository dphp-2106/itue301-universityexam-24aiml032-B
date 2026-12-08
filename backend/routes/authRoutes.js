const express = require('express');
const { register, login, getAllUsers } = require('../controllers/authController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/users', authGuard, authorize('admin'), getAllUsers);

module.exports = router;
