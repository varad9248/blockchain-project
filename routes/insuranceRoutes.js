'use strict';

import { Router } from 'express';
const router = Router();
import { registerInsuranceAgent, issueInsurance, approveClaim, getInsuranceDetails } from '../controllers/insruranceController.js';

router.post('/registerAgent', registerInsuranceAgent);
router.post('/issueInsurance', issueInsurance);
router.post('/approveClaim', approveClaim);
router.post('/getInsuranceDetails', getInsuranceDetails);

export default router;
