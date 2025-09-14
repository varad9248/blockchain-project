'use strict';

import invokeTransaction from '../services/invokeTransaction.js';
import queryTransaction from '../services/queryTransaction.js';

export async function addRecord(req, res, next) {
    const { userId, patientId, diagnosis, prescription } = req.body;
    try {
        const result = await invokeTransaction('addRecord', { patientId, diagnosis, prescription }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function updateRecord(req, res, next) {
    const { userId, patientId, recordId, diagnosis, prescription } = req.body;
    try {
        const result = await invokeTransaction('updateRecord', { patientId, recordId, diagnosis, prescription }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function deleteRecord(req, res, next) {
    const { userId, patientId, recordId } = req.body;
    try {
        const result = await invokeTransaction('deleteRecord', { patientId, recordId }, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

export async function getAuthorizedPatients(req, res, next) {
    const { userId } = req.body;
    try {
        const result = await queryTransaction('getAuthorizedPatients', {}, userId);
        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}
