'use strict';

import registerUser from '../services/registerUser.js';
import invokeTransaction from '../services/invokeTransaction.js';

export async function registerResearchAdmin(req, res, next) {
    const { adminId, userId, name } = req.body;
    try {
        const result = await registerUser(adminId, null, userId, 'researchAdmin', { name });
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function issueReward(req, res, next) {
    const { userId, researcherId, amount } = req.body;
    try {
        const result = await invokeTransaction('issueReward', { researcherId, amount }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}
