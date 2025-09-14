'use strict';

import { Router } from 'express';
const router = Router();
import { registerPatient, grantAccess, revokeAccess, getAllRecordsByPatientId, getRecordById, queryHistoryOfAsset } from '../controllers/patientController.js';

router.post('/register', registerPatient);
router.post('/grantAccess', grantAccess);
router.post('/revokeAccess', revokeAccess);
router.post('/getAllRecords', getAllRecordsByPatientId);
router.post('/getRecordById', getRecordById);
router.post('/queryHistory', queryHistoryOfAsset);

export default router;
