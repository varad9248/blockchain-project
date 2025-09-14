'use strict';

const { Contract } = require('fabric-contract-api');
const stringify = require('json-stringify-deterministic');
const sortKeysRecursive = require('sort-keys-recursive');

class EHRChainCode extends Contract {

    // Helper to generate unique record IDs
    recordIdGenerator(ctx) {
        return `record-${ctx.stub.getTxID()}`;
    }

    // Extract role & uuid from caller's certificate
    getCallerAttributes(ctx) {
        const role = ctx.clientIdentity.getAttributeValue('role');
        const uuid = ctx.clientIdentity.getAttributeValue('uuid');

        if (!role || !uuid) {
            throw new Error('Missing role or uuid in client certificate');
        }

        return { role, uuid };
    }

    // ----------------------
    // Onboard Entities
    // ----------------------

    async onboardDoctor(ctx, args) {
        const { doctorId, hospitalName, name, city } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);
        const orgMSP = ctx.clientIdentity.getMSPID();

        if (orgMSP !== 'Org1MSP' || role !== 'hospital') {
            throw new Error('Only hospital can onboard doctor.');
        }

        const existing = await ctx.stub.getState(doctorId);
        if (existing.length > 0) throw new Error(`Doctor ${doctorId} already registered.`);

        const record = {
            recordId: this.recordIdGenerator(ctx),
            doctorId,
            hospitalId: callerId,
            name,
            hospitalName,
            city,
            timestamp: ctx.stub.getTxTimestamp().seconds.low.toString()
        };

        await ctx.stub.putState(doctorId, Buffer.from(stringify(sortKeysRecursive(record))));
        return stringify(record);
    }

    async onboardInsurance(ctx, args) {
        const { agentId, insuranceCompany, name, city } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);
        const orgMSP = ctx.clientIdentity.getMSPID();

        if (orgMSP !== 'Org2MSP' || role !== 'insuranceAdmin') {
            throw new Error('Only insurance org admin can onboard insurance agent.');
        }

        const existing = await ctx.stub.getState(agentId);
        if (existing.length > 0) throw new Error(`Agent ${agentId} already registered.`);

        const record = {
            recordId: this.recordIdGenerator(ctx),
            agentId,
            insuranceId: callerId,
            name,
            insuranceCompany,
            city,
            timestamp: ctx.stub.getTxTimestamp().seconds.low.toString()
        };

        await ctx.stub.putState(agentId, Buffer.from(stringify(sortKeysRecursive(record))));
        return stringify(record);
    }

    async onboardPatient(ctx, args) {
        const { patientId, name, dob, city } = JSON.parse(args);
        const key = `patient-${patientId}`;

        const existing = await ctx.stub.getState(key);
        if (existing.length > 0) throw new Error(`Patient ${patientId} already exists.`);

        const patient = {
            patientId,
            name,
            dob,
            city,
            authorizedDoctors: []
        };

        await ctx.stub.putState(key, Buffer.from(stringify(sortKeysRecursive(patient))));
        return `Patient ${patientId} registered successfully.`;
    }

    async onboardResearcher(ctx, args) {
        const { researcherId, institutionName, name, field } = JSON.parse(args);
        const { role } = this.getCallerAttributes(ctx);

        if (role !== 'researchAdmin') throw new Error('Only research admins can onboard researchers.');

        const key = `researcher-${researcherId}`;
        const existing = await ctx.stub.getState(key);
        if (existing.length > 0) throw new Error(`Researcher ${researcherId} already onboarded.`);

        const researcher = {
            researcherId,
            institutionName,
            name,
            field,
            onboardedOn: new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString()
        };

        await ctx.stub.putState(key, Buffer.from(stringify(sortKeysRecursive(researcher))));
        return stringify(researcher);
    }

    // ----------------------
    // Access Control
    // ----------------------

    async grantAccess(ctx, args) {
        const { patientId, doctorIdToGrant } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'patient') throw new Error('Only patients can grant access.');
        if (callerId !== patientId) throw new Error('Caller not owner of this patient record.');

        const key = `patient-${patientId}`;
        const patientJSON = await ctx.stub.getState(key);

        if (patientJSON.length === 0) throw new Error(`Patient ${patientId} not found.`);

        const patient = JSON.parse(patientJSON.toString());

        if (!patient.authorizedDoctors.includes(doctorIdToGrant)) {
            patient.authorizedDoctors.push(doctorIdToGrant);
            await ctx.stub.putState(key, Buffer.from(stringify(sortKeysRecursive(patient))));
        }

        return `Doctor ${doctorIdToGrant} access granted successfully.`;
    }

    async revokeAccess(ctx, args) {
        const { patientId, doctorIdToRevoke } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'patient') throw new Error('Only patients can revoke access.');
        if (callerId !== patientId) throw new Error('Caller not owner of this patient record.');

        const key = `patient-${patientId}`;
        const patientJSON = await ctx.stub.getState(key);

        if (patientJSON.length === 0) throw new Error(`Patient ${patientId} not found.`);

        const patient = JSON.parse(patientJSON.toString());

        const index = patient.authorizedDoctors.indexOf(doctorIdToRevoke);
        if (index === -1) throw new Error(`Doctor ${doctorIdToRevoke} does not have access.`);

        patient.authorizedDoctors.splice(index, 1);
        await ctx.stub.putState(key, Buffer.from(stringify(sortKeysRecursive(patient))));

        return `Doctor ${doctorIdToRevoke} access revoked successfully.`;
    }

    async getAuthorizedDoctors(ctx, args) {
        const { patientId } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'patient') throw new Error('Only patients can view authorized doctors.');
        if (callerId !== patientId) throw new Error('Caller not owner of this patient record.');

        const key = `patient-${patientId}`;
        const patientJSON = await ctx.stub.getState(key);

        if (patientJSON.length === 0) throw new Error(`Patient ${patientId} not found.`);

        const patient = JSON.parse(patientJSON.toString());
        return stringify(patient.authorizedDoctors);
    }

    // ----------------------
    // Patient Records
    // ----------------------

    async addRecord(ctx, args) {
        const { patientId, diagnosis, prescription } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'doctor') throw new Error('Only doctors can add records.');

        const patientJSON = await ctx.stub.getState(`patient-${patientId}`);
        if (patientJSON.length === 0) throw new Error(`Patient ${patientId} not found.`);

        const patient = JSON.parse(patientJSON.toString());

        if (!patient.authorizedDoctors.includes(callerId)) {
            throw new Error(`Doctor ${callerId} not authorized for patient ${patientId}.`);
        }

        const recordId = this.recordIdGenerator(ctx);
        const timestamp = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();
        const recordKey = ctx.stub.createCompositeKey('record', [patientId, recordId]);

        const record = {
            recordId,
            patientId,
            doctorId: callerId,
            diagnosis,
            prescription,
            timestamp
        };

        await ctx.stub.putState(recordKey, Buffer.from(stringify(sortKeysRecursive(record))));
        return `Record ${recordId} added for patient ${patientId}.`;
    }

    async updateRecord(ctx, args) {
        const { patientId, recordId, diagnosis, prescription } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'doctor') throw new Error('Only doctors can update records.');

        const recordKey = ctx.stub.createCompositeKey('record', [patientId, recordId]);
        const recordJSON = await ctx.stub.getState(recordKey);

        if (recordJSON.length === 0) throw new Error(`Record ${recordId} not found.`);

        const record = JSON.parse(recordJSON.toString());

        if (record.doctorId !== callerId) {
            throw new Error(`Doctor not authorized to update this record.`);
        }

        record.diagnosis = diagnosis;
        record.prescription = prescription;
        record.updatedTimestamp = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();

        await ctx.stub.putState(recordKey, Buffer.from(stringify(sortKeysRecursive(record))));

        return `Record ${recordId} updated successfully.`;
    }

    async deleteRecord(ctx, args) {
        const { patientId, recordId } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'doctor') throw new Error('Only doctors can delete records.');

        const recordKey = ctx.stub.createCompositeKey('record', [patientId, recordId]);
        const recordJSON = await ctx.stub.getState(recordKey);

        if (recordJSON.length === 0) throw new Error(`Record ${recordId} not found.`);

        const record = JSON.parse(recordJSON.toString());

        if (record.doctorId !== callerId) {
            throw new Error(`Doctor not authorized to delete this record.`);
        }

        record.isDeleted = true;
        await ctx.stub.putState(recordKey, Buffer.from(stringify(sortKeysRecursive(record))));

        return `Record ${recordId} marked as deleted.`;
    }

    async getAllRecordsByPatientId(ctx, args) {
        const { patientId } = JSON.parse(args);
        const iterator = await ctx.stub.getStateByPartialCompositeKey('record', [patientId]);

        const records = [];
        for await (const res of iterator) {
            records.push(JSON.parse(res.value.toString('utf8')));
        }

        return stringify(records);
    }

    async getPatientRecordsByDoctor(ctx, args) {
        const { doctorId } = JSON.parse(args);
        const iterator = await ctx.stub.getStateByRange('', '');

        const records = [];
        for await (const res of iterator) {
            const data = JSON.parse(res.value.toString('utf8'));
            if (data.doctorId === doctorId && data.recordId) {
                records.push(data);
            }
        }

        return stringify(records);
    }

    // ----------------------
    // Insurance
    // ----------------------

    async issueInsurance(ctx, args) {
        const { patientId, insuranceCompany, policyNumber, coverageAmount } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'insuranceAdmin') throw new Error('Only insurance admins can issue insurance.');

        const key = `insurance-${patientId}`;
        const existing = await ctx.stub.getState(key);
        if (existing.length > 0) throw new Error(`Insurance already issued for patient ${patientId}.`);

        const insuranceRecord = {
            insuranceId: this.recordIdGenerator(ctx),
            patientId,
            insuranceCompany,
            policyNumber,
            coverageAmount,
            issuedBy: callerId,
            issuedOn: new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString()
        };

        await ctx.stub.putState(key, Buffer.from(stringify(sortKeysRecursive(insuranceRecord))));
        return stringify(insuranceRecord);
    }

    async createClaim(ctx, args) {
        const { patientId, policyNumber, claimAmount, description } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'patient') throw new Error('Only patients can create claims.');

        const claimKey = ctx.stub.createCompositeKey('claim', [patientId, this.recordIdGenerator(ctx)]);
        const timestamp = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();

        const claim = {
            claimId: claimKey,
            patientId,
            policyNumber,
            claimAmount,
            description,
            status: 'PENDING',
            requestedOn: timestamp
        };

        await ctx.stub.putState(claimKey, Buffer.from(stringify(sortKeysRecursive(claim))));
        return stringify(claim);
    }

    async getClaimInfo(ctx, args) {
        const { claimKey } = JSON.parse(args);

        const claimJSON = await ctx.stub.getState(claimKey);
        if (claimJSON.length === 0) throw new Error('Claim not found.');

        return claimJSON.toString();
    }

    async approveClaim(ctx, args) {
        const { claimKey } = JSON.parse(args);
        const { role } = this.getCallerAttributes(ctx);

        if (role !== 'insuranceAdmin') throw new Error('Only insurance admin can approve claims.');

        const claimJSON = await ctx.stub.getState(claimKey);
        if (claimJSON.length === 0) throw new Error('Claim not found.');

        const claim = JSON.parse(claimJSON.toString());
        claim.status = 'APPROVED';
        claim.approvedOn = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();

        await ctx.stub.putState(claimKey, Buffer.from(stringify(sortKeysRecursive(claim))));
        return `Claim ${claimKey} approved successfully.`;
    }

    // ----------------------
    // Researcher & Rewards
    // ----------------------

    async sendConsentRequest(ctx, args) {
        const { patientId, researcherId, purpose } = JSON.parse(args);
        const { role } = this.getCallerAttributes(ctx);

        if (role !== 'researcher') throw new Error('Only researchers can send consent requests.');

        const consentKey = ctx.stub.createCompositeKey('consent', [patientId, researcherId]);

        const consentRequest = {
            consentId: consentKey,
            patientId,
            researcherId,
            purpose,
            status: 'PENDING',
            requestedOn: new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString()
        };

        await ctx.stub.putState(consentKey, Buffer.from(stringify(sortKeysRecursive(consentRequest))));
        return stringify(consentRequest);
    }

    async getPatientDataForResearch(ctx, args) {
        const { patientId, researcherId } = JSON.parse(args);

        const consentKey = ctx.stub.createCompositeKey('consent', [patientId, researcherId]);
        const consentJSON = await ctx.stub.getState(consentKey);

        if (consentJSON.length === 0) throw new Error('Consent not found.');
        const consent = JSON.parse(consentJSON.toString());

        if (consent.status !== 'APPROVED') throw new Error('Consent not approved.');

        const patientJSON = await ctx.stub.getState(`patient-${patientId}`);
        if (patientJSON.length === 0) throw new Error('Patient not found.');

        return patientJSON.toString();
    }

    async issueReward(ctx, args) {
        const { patientId, rewardAmount, reason } = JSON.parse(args);
        const { role } = this.getCallerAttributes(ctx);

        if (role !== 'researchAdmin') throw new Error('Only research admin can issue rewards.');

        const rewardKey = ctx.stub.createCompositeKey('reward', [patientId, this.recordIdGenerator(ctx)]);
        const timestamp = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();

        const reward = {
            rewardId: rewardKey,
            patientId,
            rewardAmount,
            reason,
            issuedOn: timestamp,
            status: 'AVAILABLE'
        };

        await ctx.stub.putState(rewardKey, Buffer.from(stringify(sortKeysRecursive(reward))));
        return stringify(reward);
    }

    async claimReward(ctx, args) {
        const { rewardKey } = JSON.parse(args);
        const { role, uuid: callerId } = this.getCallerAttributes(ctx);

        if (role !== 'patient') throw new Error('Only patient can claim rewards.');

        const rewardJSON = await ctx.stub.getState(rewardKey);
        if (rewardJSON.length === 0) throw new Error('Reward not found.');

        const reward = JSON.parse(rewardJSON.toString());

        if (reward.patientId !== callerId) {
            throw new Error('Caller not eligible to claim this reward.');
        }

        reward.status = 'CLAIMED';
        reward.claimedOn = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();

        await ctx.stub.putState(rewardKey, Buffer.from(stringify(sortKeysRecursive(reward))));
        return `Reward ${rewardKey} claimed successfully.`;
    }

    // ----------------------
    // Queries and Ledger
    // ----------------------

    async getPatientById(ctx, args) {
        const { patientId } = JSON.parse(args);
        const key = `patient-${patientId}`;

        const patientJSON = await ctx.stub.getState(key);
        if (patientJSON.length === 0) throw new Error(`Patient ${patientId} not found.`);

        return patientJSON.toString();
    }

    async fetchLedger(ctx) {
        const { role } = this.getCallerAttributes(ctx);
        if (role !== 'hospital') throw new Error('Only hospital can fetch entire ledger.');

        const iterator = await ctx.stub.getStateByRange('', '');
        const records = [];
        let result = await iterator.next();

        while (!result.done) {
            const data = JSON.parse(result.value.value.toString('utf8'));
            records.push(data);
            result = await iterator.next();
        }

        return stringify(records);
    }

    async queryHistoryOfAsset(ctx, args) {
        const { assetId } = JSON.parse(args);
        const iterator = await ctx.stub.getHistoryForKey(assetId);

        const history = [];
        for await (const res of iterator) {
            history.push({
                txId: res.value.txId,
                timestamp: res.value.timestamp.toISOString(),
                isDelete: res.value.isDelete,
                value: JSON.parse(res.value.value.toString('utf8'))
            });
        }

        return stringify(history);
    }
}

module.exports = EHRChainCode;
