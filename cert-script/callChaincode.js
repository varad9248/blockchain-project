'use strict';

import { Gateway, Wallets } from 'fabric-network';
import { readFileSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';

// Fix __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
    try {
        // Load the network configuration
        const ccpPath = resolve(
            __dirname,
            '../..',
            'fabric-samples',
            'test-network',
            'organizations',
            'peerOrganizations',
            'org2.example.com',
            'connection-org2.json'
        );
        console.log('CCP Path:', ccpPath);

        const ccp = JSON.parse(readFileSync(ccpPath, 'utf8'));

        // Create a new file system based wallet for managing identities
        const walletPath = join(process.cwd(), 'wallet');
        const wallet = await Wallets.newFileSystemWallet(walletPath);
        console.log(`Wallet path: ${walletPath}`);

        // -----------------------Onboard Agent on Ledger------------------
        const gateway = new Gateway();
        await gateway.connect(ccp, {
            wallet,
            identity: 'insuranceCompany01',
            discovery: { enabled: true , asLocalhost : true }
        });
        console.log("pass1");

        const network = await gateway.getNetwork('mychannel');
        console.log("Network : ");
        const contract = network.getContract('ehrcc');
        console.log("contract : ");

        const agentId = 'insuranceAgent02';
        const insuranceCompany = 'insuranceCompany01-XYZ';
        const name = 'Gaurave';
        const city = 'Amravati';

        const res = await contract.submitTransaction(
            'onboardInsurance',
            JSON.stringify({ agentId, insuranceCompany, name, city })
        );

        console.log('\n✅ Onboard Agent Success:\n', res.toString());

        const allAssets = await contract.evaluateTransaction('GetAllAssets');
        console.log('\n=== GetAllAssets ===\n', allAssets.toString());

        gateway.disconnect();

    } catch (error) {
        console.error(`❌ Failed to register/onboard insurance agent: ${error}`);
        process.exit(1);
    }
}

main();
