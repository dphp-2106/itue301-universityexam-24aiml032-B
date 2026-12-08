require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('./models/User');
const Doctor = require('./models/Doctor');

const INDIVIDUAL_DOCTOR_DEFAULTS = {
  'Dr. Ananya Sharma': { email: 'ananya@medislot.com', phone: '9876543211' },
  'Dr. Rohan Mehta': { email: 'rohan@medislot.com', phone: '9876543212' },
  'Dr. Priya Nair': { email: 'priya@medislot.com', phone: '9876543213' },
  'Dr. Vikram Desai': { email: 'vikram@medislot.com', phone: '9876543214' },
};

const slugifyName = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');

const migrateDoctors = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for doctor migration...');

    const doctors = await Doctor.find();
    console.log(`Found ${doctors.length} doctor profile(s).`);

    let migratedCount = 0;

    for (const doctor of doctors) {
      if (doctor.userId) {
        const linkedUser = await User.findById(doctor.userId);
        if (linkedUser && linkedUser.role === 'doctor') {
          console.log(`[OK] ${doctor.name} already linked to ${linkedUser.email}`);
          continue;
        }
      }

      const preset = INDIVIDUAL_DOCTOR_DEFAULTS[doctor.name];
      const targetEmail = preset
        ? preset.email
        : `${slugifyName(doctor.name)}@medislot.com`;
      const targetPhone = preset ? preset.phone : '9876543219';

      let doctorUser = await User.findOne({ email: targetEmail });
      if (!doctorUser) {
        const tempPassword = crypto.randomBytes(8).toString('hex');
        const hashedPassword = await bcrypt.hash(tempPassword, 10);
        doctorUser = await User.create({
          name: doctor.name,
          email: targetEmail,
          password: hashedPassword,
          phone: targetPhone,
          role: 'doctor',
          isActive: doctor.isActive !== false,
        });
        console.log(
          `[CREATED] User ${targetEmail} for ${doctor.name} (temporary password: ${tempPassword})`
        );
      }

      doctor.userId = doctorUser._id;
      await doctor.save();
      migratedCount += 1;
      console.log(`[LINKED] ${doctor.name} -> ${doctorUser.email}`);
    }

    // Ensure unique indexes exist on Doctor.userId and User.email
    await Doctor.syncIndexes();
    await User.syncIndexes();
    console.log('Synced unique indexes on Doctor (userId) and User (email).');

    // Safely deactivate the legacy common doctor account after verifying all doctors have userId
    const unlinkedCount = await Doctor.countDocuments({ userId: null });
    if (unlinkedCount === 0) {
      const legacyCommon = await User.findOne({ email: 'doctor@medislot.com' });
      if (legacyCommon && legacyCommon.isActive !== false) {
        legacyCommon.isActive = false;
        await legacyCommon.save();
        console.log(
          '[MIGRATED] Deactivated legacy common account doctor@medislot.com (preserved in DB).'
        );
      }
    }

    console.log(`Migration complete. Newly linked doctors: ${migratedCount}`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
};

migrateDoctors();
