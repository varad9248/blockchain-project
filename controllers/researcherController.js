'use strict';

import registerUser from '../services/registerUser.js';
import invokeTransaction from '../services/invokeTransaction.js';
import queryTransaction from '../services/queryTransaction.js';

export async function registerResearcher(req, res, next) {
    const { adminId, userId, name, organization } = req.body;
    try {
        const result = await registerUser(adminId, null, userId, 'researcher', { name, organization });
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function sendConsentRequest(req, res, next) {
    const { userId, patientId, purpose } = req.body;
    try {
        const result = await invokeTransaction('sendConsentRequest', { patientId, purpose }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function getPatientDataForResearch(req, res, next) {
    const { userId, patientId } = req.body;
    try {
        const result = await queryTransaction('getPatientDataForResearch', { patientId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}
