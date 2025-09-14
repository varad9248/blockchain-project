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
        const ccpPath = resolve(__dirname, '../..', 'fabric-samples', 'test-network', 'organizations', 'peerOrganizations', 'org1.example.com', 'connection-org1.json');
        console.log('CCP Path:', ccpPath);

        const ccp = JSON.parse(readFileSync(ccpPath, 'utf8'));

        const caURL = ccp.certificateAuthorities['ca.org1.example.com'].url;
        const ca = new FabricCAServices(caURL);

        const walletPath = join(process.cwd(), 'wallet');
        const wallet = await Wallets.newFileSystemWallet(walletPath);
        console.log(`Wallet path: ${walletPath}`);

        const userIdentity = await wallet.get('Hospital01');
        if (userIdentity) {
            console.log('✅ Identity for "Hospital01" already exists in the wallet');
            return;
        }

        const adminIdentity = await wallet.get('hospitalAdmin');
        if (!adminIdentity) {
            console.log('❌ Admin identity "hospitalAdmin" not found in wallet');
            console.log('Please run enrollAdmin script first');
            return;
        }

        const provider = wallet.getProviderRegistry().getProvider(adminIdentity.type);
        const adminUser = await provider.getUserContext(adminIdentity, 'hospitalAdmin');

        const secret = await ca.register({
            affiliation: 'org1.department1',
            enrollmentID: 'Hospital01',
            role: 'client',
            attrs: [
                { name: 'role', value: 'hospital', ecert: true },
                { name: 'uuid', value: 'Hospital01', ecert: true }
            ],
        }, adminUser);

        const enrollment = await ca.enroll({
            enrollmentID: 'Hospital01',
            enrollmentSecret: secret,
            attr_reqs: [
                { name: 'role', optional: false },
                { name: 'uuid', optional: false }
            ],
        });

        const x509Identity = {
            credentials: {
                certificate: enrollment.certificate,
                privateKey: enrollment.key.toBytes(),
            },
            mspId: 'Org1MSP',
            type: 'X.509',
        };

        await wallet.put('Hospital01', x509Identity);
        console.log('✅ Successfully registered and enrolled "Hospital01" into the wallet');

    } catch (error) {
        console.error(`❌ Failed to register user "Hospital01": ${error}`);
        process.exit(1);
    }
}

main();
