'use strict';

import { Gateway, Wallets } from 'fabric-network';
import FabricCAServices from 'fabric-ca-client';
import { readFileSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';

// Fix __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
    try {
        const ccpPath = resolve(__dirname, '../..', 'fabric-samples', 'test-network', 'organizations', 'peerOrganizations', 'org2.example.com', 'connection-org2.json');
        console.log('CCP Path:', ccpPath);

        const ccp = JSON.parse(readFileSync(ccpPath, 'utf8'));

        const caURL = ccp.certificateAuthorities['ca.org2.example.com'].url;
        const ca = new FabricCAServices(caURL);

        const walletPath = join(process.cwd(), 'wallet');
        const wallet = await Wallets.newFileSystemWallet(walletPath);
        console.log(`Wallet path: ${walletPath}`);

        const userIdentity = await wallet.get('insuranceAgent-Rama');
        if (userIdentity) {
            console.log('✅ Identity for "insuranceAgent-Rama" already exists in the wallet');
            return;
        }

        const adminIdentity = await wallet.get('insuranceAdmin');
        if (!adminIdentity) {
            console.log('❌ Admin identity "insuranceAdmin" not found in wallet');
            console.log('Please enroll insuranceAdmin before proceeding');
            return;
        }

        const provider = wallet.getProviderRegistry().getProvider(adminIdentity.type);
        const adminUser = await provider.getUserContext(adminIdentity, 'insuranceAdmin');

        const secret = await ca.register({
            affiliation: 'org2.department1',
            enrollmentID: 'insuranceAgent-Rama',
            role: 'client',
            attrs: [
                { name: 'role', value: 'agent', ecert: true },
                { name: 'uuid', value: 'insuranceAgent-Rama', ecert: true }
            ],
        }, adminUser);

        const enrollment = await ca.enroll({
            enrollmentID: 'insuranceAgent-Rama',
            enrollmentSecret: secret,
            attr_reqs: [
                { name: "role", optional: false },
                { name: "uuid", optional: false }
            ]
        });

        const x509Identity = {
            credentials: {
                certificate: enrollment.certificate,
                privateKey: enrollment.key.toBytes(),
            },
            mspId: 'Org2MSP',
            type: 'X.509',
        };

        await wallet.put('insuranceAgent-Rama', x509Identity);
        console.log('✅ Registered and enrolled "insuranceAgent-Rama"');

        // Now onboard agent into ledger using chaincode
        const gateway = new Gateway();
        await gateway.connect(ccp, { wallet, identity: 'insuranceCompany01', discovery: { enabled: true, asLocalhost: true } });

        const network = await gateway.getNetwork('mychannel');
        const contract = network.getContract('ehrcc');

        const args = {
            agentId: 'insuranceAgent-Rama',
            insuranceCompany: 'insuranceCompany01-XYZ',
            name: 'Rama',
            city: 'Amravati'
        };

        const result = await contract.submitTransaction('onboardInsurance', JSON.stringify(args));
        console.log('\n✅ Onboard Agent Success:\n', result.toString());

        gateway.disconnect();

    } catch (error) {
        console.error(`❌ Failed to register user "insuranceAgent-Rama": ${error}`);
        process.exit(1);
    }
}

main();
