'use strict';

import { Router } from 'express';
const router = Router();
import { registerResearchAdmin, issueReward } from '../controllers/rewardController.js';

router.post('/registerAdmin', registerResearchAdmin);
router.post('/issueReward', issueReward);

export default router;
