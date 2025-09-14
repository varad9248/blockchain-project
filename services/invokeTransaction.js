'use strict';

import { Gateway, Wallets } from 'fabric-network';
import { resolve, join } from 'path';
import { readFileSync } from 'fs';

const invokeTransaction = async (fcn, args, userId) => {
    const ccpPath = resolve(__dirname, '../fabric-samples/test-network/organizations/peerOrganizations/org1.example.com/connection-org1.json');
    const ccp = JSON.parse(readFileSync(ccpPath, 'utf8'));

    const wallet = await Wallets.newFileSystemWallet(join(process.cwd(), 'wallet'));
    const identity = await wallet.get(userId);
    if (!identity) throw new Error(`User identity ${userId} not found in wallet.`);

    const gateway = new Gateway();
    await gateway.connect(ccp, { wallet, identity: userId, discovery: { enabled: true, asLocalhost: true } });

    const network = await gateway.getNetwork('mychannel');
    const contract = network.getContract('ehrcc');

    const result = await contract.submitTransaction(fcn, JSON.stringify(args));
    gateway.disconnect();

    return JSON.parse(result);
};

export default invokeTransaction;
