'use strict';

import { Router } from 'express';
const router = Router();
import { addRecord, updateRecord, deleteRecord, getAuthorizedPatients } from '../controllers/doctorController.js';

router.post('/addRecord', addRecord);
router.post('/updateRecord', updateRecord);
router.post('/deleteRecord', deleteRecord);
router.post('/authorizedPatients', getAuthorizedPatients);

export default router;
