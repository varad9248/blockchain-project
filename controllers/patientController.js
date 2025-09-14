'use strict';

import registerUser from '../services/registerUser.js';
import invokeTransaction from '../services/invokeTransaction.js';
import queryTransaction from '../services/queryTransaction.js';

export async function registerPatient(req, res, next) {
    const { adminId, userId, name, dob, city } = req.body;
    try {
        const result = await registerUser(adminId, null, userId, 'patient', { name, dob, city });
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function grantAccess(req, res, next) {
    const { userId, patientId, doctorIdToGrant } = req.body;
    try {
        const result = await invokeTransaction('grantAccess', { patientId, doctorIdToGrant }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function revokeAccess(req, res, next) {
    const { userId, patientId, doctorIdToRevoke } = req.body;
    try {
        const result = await invokeTransaction('revokeAccess', { patientId, doctorIdToRevoke }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function getAllRecordsByPatientId(req, res, next) {
    const { userId, patientId } = req.body;
    try {
        const result = await queryTransaction('getAllRecordsByPatientId', { patientId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function getRecordById(req, res, next) {
    const { userId, patientId, recordId } = req.body;
    try {
        const result = await queryTransaction('getRecordById', { patientId, recordId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function queryHistoryOfAsset(req, res, next) {
    const { userId, recordId } = req.body;
    try {
        const result = await queryTransaction('queryHistoryOfAsset', { recordId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}
