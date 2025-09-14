'use strict';

import { readFileSync } from 'fs';
import { resolve, join , dirname } from 'path';
import FabricCAServices from 'fabric-ca-client';
import { Wallets, Gateway } from 'fabric-network';

const registerUser = async (adminID, doctorId, userID, userRole, args) => {
    const orgID = 'Org1';
    const ccpPath = resolve(dirname, '../fabric-samples/test-network/organizations/peerOrganizations/org1.example.com/connection-org1.json');
    const ccp = JSON.parse(readFileSync(ccpPath, 'utf8'));
    const orgMSP = ccp.organizations[orgID].mspid;

    const caOrg = Object.keys(ccp.certificateAuthorities)[0];
    const caURL = ccp.certificateAuthorities[caOrg].url;
    const ca = new FabricCAServices(caURL);

    const walletPath = join(process.cwd(), 'wallet');
    const wallet = await Wallets.newFileSystemWallet(walletPath);

    const userIdentity = await wallet.get(userID);
    if (userIdentity) {
        return { statusCode: 200, message: `${userID} already enrolled.` };
    }

    const adminIdentity = await wallet.get(adminID);
    if (!adminIdentity) {
        throw new Error(`Admin identity ${adminID} not found in wallet.`);
    }

    const provider = wallet.getProviderRegistry().getProvider(adminIdentity.type);
    const adminUser = await provider.getUserContext(adminIdentity, adminID);

    const secret = await ca.register({
        affiliation: `${orgID}.department1`,
        enrollmentID: userID,
        role: 'client',
        attrs: [
            { name: 'role', value: userRole, ecert: true },
            { name: 'uuid', value: userID, ecert: true },
        ]
    }, adminUser);

    const enrollment = await ca.enroll({
        enrollmentID: userID,
        enrollmentSecret: secret,
        attr_reqs: [
            { name: 'role', optional: false },
            { name: 'uuid', optional: false },
        ]
    });

    const x509Identity = {
        credentials: {
            certificate: enrollment.certificate,
            privateKey: enrollment.key.toBytes(),
        },
        mspId: orgMSP,
        type: 'X.509',
    };

    await wallet.put(userID, x509Identity);

    const gateway = new Gateway();
    await gateway.connect(ccp, { wallet, identity: doctorId || adminID, discovery: { enabled: true, asLocalhost: true } });

    const network = await gateway.getNetwork('mychannel');
    const contract = network.getContract('ehrcc');

    const args01 = {
        patientId: userID,
        hospitalName: args.hospitalName || 'N/A',
        name: args.name || 'N/A',
        city: args.city || 'N/A'
    };

    const buffer = await contract.submitTransaction('onboardPatient', JSON.stringify(args01));
    gateway.disconnect();

    return {
        statusCode: 200,
        userID,
        role: userRole,
        message: `${userID} registered successfully.`,
        chaincodeRes: buffer.toString()
    };
};

export default registerUser;
