'use strict';

import FabricCAServices from 'fabric-ca-client';
import { Wallets } from 'fabric-network';
import { readFileSync } from 'fs';
import { resolve, join , dirname } from 'path';
import { fileURLToPath } from 'url';

// Define __dirname in ESM context
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
    try {
        const ccpPath = resolve(__dirname, '../..', 'fabric-samples', 'test-network', 'organizations', 'peerOrganizations', 'org1.example.com', 'connection-org1.json');
        console.log('CCP Path:', ccpPath);

        const ccp = JSON.parse(readFileSync(ccpPath, 'utf8'));

        const caInfo = ccp.certificateAuthorities['ca.org1.example.com'];
        const caTLSCACerts = caInfo.tlsCACerts.pem;
        const ca = new FabricCAServices(caInfo.url, { trustedRoots: caTLSCACerts, verify: false }, caInfo.caName);

        const walletPath = join(process.cwd(), 'wallet');
        const wallet = await Wallets.newFileSystemWallet(walletPath);
        console.log(`Wallet path: ${walletPath}`);

        const identity = await wallet.get('hospitalAdmin');
        if (identity) {
            console.log('An identity for the admin user "hospitalAdmin" already exists in the wallet');
            return;
        }

        const enrollment = await ca.enroll({ enrollmentID: 'admin', enrollmentSecret: 'adminpw' });
        const x509Identity = {
            credentials: {
                certificate: enrollment.certificate,
                privateKey: enrollment.key.toBytes(),
            },
            mspId: 'Org1MSP',
            type: 'X.509',
        };

        await wallet.put('hospitalAdmin', x509Identity);
        console.log('Successfully enrolled admin user "hospitalAdmin" and imported it into the wallet');

    } catch (error) {
        console.error(`Failed to enroll admin user "hospitalAdmin": ${error}`);
        process.exit(1);
    }
}

main();
