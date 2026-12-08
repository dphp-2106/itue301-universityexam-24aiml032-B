require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const seedDoctors = [
  {
    name: 'Dr. Ananya Sharma',
    email: 'ananya@medislot.com',
    phone: '9876543211',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Mehta',
    email: 'rohan@medislot.com',
    phone: '9876543212',
    specialization: 'Dermatology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    email: 'priya@medislot.com',
    phone: '9876543213',
    specialization: 'Orthopedics',
    consultationFee: 700,
    isAvailable: true,
  },
  {
    name: 'Dr. Vikram Desai',
    email: 'vikram@medislot.com',
    phone: '9876543214',
    specialization: 'Pediatrics',
    consultationFee: 600,
    isAvailable: false,
  },
];

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    const hashedDoctorPassword = await bcrypt.hash('doctor123', 10);

    for (const item of seedDoctors) {
      let doctorUser = await User.findOne({ email: item.email });
      if (!doctorUser) {
        doctorUser = await User.create({
          name: item.name,
          email: item.email,
          password: hashedDoctorPassword,
          phone: item.phone,
          role: 'doctor',
          isActive: true,
        });
        console.log(`Seeded doctor account: ${item.email} / doctor123`);
      }

      const existingDoctor = await Doctor.findOne({ userId: doctorUser._id });
      if (!existingDoctor) {
        const byName = await Doctor.findOne({ name: item.name });
        if (byName) {
          byName.userId = doctorUser._id;
          await byName.save();
          console.log(`Linked existing doctor ${item.name} -> ${item.email}`);
        } else {
          await Doctor.create({
            userId: doctorUser._id,
            name: item.name,
            specialization: item.specialization,
            consultationFee: item.consultationFee,
            isAvailable: item.isAvailable,
          });
          console.log(`Seeded doctor profile: ${item.name}`);
        }
      }
    }

    const adminEmail = 'admin@medislot.com';
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const adminPassword = await bcrypt.hash('admin123', 10);
      await User.create({
        name: 'Clinic Admin',
        email: adminEmail,
        password: adminPassword,
        phone: '9876543299',
        role: 'admin',
        isActive: true,
      });
      console.log('Seeded admin account: admin@medislot.com / admin123');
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
