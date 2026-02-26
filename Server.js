import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';

import authRoutes from './Routes/authRoutes.js';
import userRoutes from './Routes/userRoutes.js';
import permissionRoutes from './Routes/permissionRoutes.js';
import roleRoutes from './Routes/roleRoutes.js';
import categoryRoutes from './Routes/categoryRoutes.js';
// import courseRoutes from './Routes/courseRoutes.js';
// import quizRoutes from './Routes/quizRoutes.js';
import planRoutes from './Routes/planRoutes.js';
import courseController from './Routes/courseRoutes.js';
// import enrollmentRoutes from './Routes/enrollmentRoutes.js';

import dashboardRoutes from './Routes/dashboardRoutes.js'
import contactRoutes from './Routes/contactRoutes.js'

import { seedPermissions } from './utils/seedPermissions.js';

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/permissions', permissionRoutes);
app.use('/api/v1/roles', roleRoutes);
// app.use('/api/v1/courses', courseRoutes);
// app.use('/api/v1/quizzes', quizRoutes);
app.use('/api/v1/plans', planRoutes);
app.use('/api/v1/categories', categoryRoutes);
// app.use('/api/v1/enrollments', enrollmentRoutes);

app.use('/api/v1/dashboard', dashboardRoutes)
app.use('/api/v1/courses', courseController);
app.use('/api/v1/contact', contactRoutes);


app.get('/', (req, res) => {
  res.json({ message: 'LMS API is running' });
});

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('✅ Connected to MongoDB');

    // Seed permissions and roles
    await seedPermissions();

    app.listen(process.env.PORT || 5000, () => {
      console.log(`🚀 Server running on port ${process.env.PORT || 5000}`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });