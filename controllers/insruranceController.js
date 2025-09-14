'use strict';

import registerUser from '../services/registerUser.js';
import invokeTransaction from '../services/invokeTransaction.js';
import queryTransaction from '../services/queryTransaction.js';

export async function registerInsuranceAgent(req, res, next) {
    const { adminId, userId, name } = req.body;
    try {
        const result = await registerUser(adminId, null, userId, 'insuranceAgent', { name });
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function issueInsurance(req, res, next) {
    const { userId, patientId, insuranceDetails } = req.body;
    try {
        const result = await invokeTransaction('issueInsurance', { patientId, insuranceDetails }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function approveClaim(req, res, next) {
    const { userId, claimId } = req.body;
    try {
        const result = await invokeTransaction('approveClaim', { claimId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function getInsuranceDetails(req, res, next) {
    const { userId, patientId } = req.body;
    try {
        const result = await queryTransaction('getInsuranceDetails', { patientId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}
