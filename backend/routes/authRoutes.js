const express = require('express');
const {
  register,
  login,
  getMe,
  updateMyProfile,
  getAllUsers,
} = require('../controllers/authController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authGuard, getMe);
router.patch('/profile', authGuard, updateMyProfile);
router.get('/users', authGuard, authorize('admin'), getAllUsers);

module.exports = router;
