require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const seedDoctors = [
  {
    name: 'Dr. Ananya Sharma',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Mehta',
    specialization: 'Dermatology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    specialization: 'Orthopedics',
    consultationFee: 700,
    isAvailable: true,
  },
  {
    name: 'Dr. Vikram Desai',
    specialization: 'Pediatrics',
    consultationFee: 600,
    isAvailable: false,
  },
];

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    const existingDoctorsCount = await Doctor.countDocuments();
    if (existingDoctorsCount === 0) {
      await Doctor.insertMany(seedDoctors);
      console.log(`Seeded ${seedDoctors.length} doctors.`);
    } else {
      console.log(`Doctors collection already has ${existingDoctorsCount} records. Skipping.`);
    }

    const doctorEmail = 'doctor@medislot.com';
    const existingDoctorUser = await User.findOne({ email: doctorEmail });
    if (!existingDoctorUser) {
      const hashedPassword = await bcrypt.hash('doctor123', 10);
      await User.create({
        name: 'Dr. Ananya Sharma',
        email: doctorEmail,
        password: hashedPassword,
        phone: '9876543210',
        role: 'doctor',
      });
      console.log('Seeded doctor account: doctor@medislot.com / doctor123');
    } else {
      console.log('Doctor user already exists. Skipping.');
    }

    await mongoose.disconnect();
    console.log('Seeding completed.');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  }
};

seedDatabase();
