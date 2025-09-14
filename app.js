'use strict';

import express from 'express';
import cors from 'cors';

// Import Route Handlers
import patientRoutes from './routes/patientRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import insuranceRoutes from './routes/insuranceRoutes.js';
import researcherRoutes from './routes/researcherRoutes.js';
import rewardRoutes from './routes/rewardRoutes.js';

// Error Handler Middleware
import errorHandler from './middlewares/errorHandler.js';

const app = express();
app.use(cors());
app.use(express.json());

// Health Check
app.get('/status', (req, res) => {
    res.status(200).json({ message: 'Server is up and running.' });
});

// Routes
app.use('/api/patient', patientRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/insurance', insuranceRoutes);
app.use('/api/researcher', researcherRoutes);
app.use('/api/reward', rewardRoutes);

// Global Error Handler
app.use(errorHandler);

const PORT = 5000;
app.listen(PORT, () => {
    console.log(`Node SDK server is running on port ${PORT} 🚀`);
});
