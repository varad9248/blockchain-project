'use strict';

import { Gateway, Wallets } from 'fabric-network';
import FabricCAServices from 'fabric-ca-client';
import { readFileSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';

// Proper __dirname handling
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

        const userIdentity = await wallet.get('insuranceCompany01');
        if (userIdentity) {
            console.log('✅ An identity for the user "insuranceCompany01" already exists in the wallet');
            return;
        }

        const adminIdentity = await wallet.get('insuranceAdmin');
        if (!adminIdentity) {
            console.log('❌ Admin identity "insuranceAdmin" does not exist in the wallet');
            console.log('Please enroll the insurance admin first');
            return;
        }

        const provider = wallet.getProviderRegistry().getProvider(adminIdentity.type);
        const adminUser = await provider.getUserContext(adminIdentity, 'insuranceAdmin');

        const secret = await ca.register({
            affiliation: 'org2.department1',
            enrollmentID: 'insuranceCompany01',
            role: 'client',
            attrs: [
                { name: 'role', value: 'insuranceAdmin', ecert: true },
                { name: 'uuid', value: 'insuranceCompany01', ecert: true }
            ],
        }, adminUser);

        const enrollment = await ca.enroll({
            enrollmentID: 'insuranceCompany01',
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

        await wallet.put('insuranceCompany01', x509Identity);

        console.log('✅ Successfully registered and enrolled "insuranceCompany01" into the wallet');
    } catch (error) {
        console.error(`❌ Failed to register user "insuranceCompany01": ${error}`);
        process.exit(1);
    }
}

main();
