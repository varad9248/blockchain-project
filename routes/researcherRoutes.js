'use strict';

import { Router } from 'express';
const router = Router();
import { registerResearcher, sendConsentRequest, getPatientDataForResearch } from '../controllers/researcherController.js';

router.post('/register', registerResearcher);
router.post('/sendConsent', sendConsentRequest);
router.post('/getPatientData', getPatientDataForResearch);

export default router;
