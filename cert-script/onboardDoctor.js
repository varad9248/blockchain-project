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

        const userIdentity = await wallet.get('Doctor-Rama04');
        if (userIdentity) {
            console.log('✅ Identity for "Doctor-Rama04" already exists in the wallet');
            return;
        }

        const adminIdentity = await wallet.get('hospitalAdmin');
        if (!adminIdentity) {
            console.log('❌ Admin identity "hospitalAdmin" not found in wallet');
            console.log('Please enroll hospitalAdmin before running this script');
            return;
        }

        const provider = wallet.getProviderRegistry().getProvider(adminIdentity.type);
        const adminUser = await provider.getUserContext(adminIdentity, 'hospitalAdmin');

        const secret = await ca.register({
            affiliation: 'org1.department1',
            enrollmentID: 'Doctor-Rama04',
            role: 'client',
            attrs: [
                { name: 'role', value: 'doctor', ecert: true },
                { name: 'uuid', value: 'Doctor-Rama04', ecert: true }
            ],
        }, adminUser);

        const enrollment = await ca.enroll({
            enrollmentID: 'Doctor-Rama04',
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

        await wallet.put('Doctor-Rama04', x509Identity);
        console.log('✅ Successfully registered and enrolled "Doctor-Rama04" into the wallet');

        // Onboard doctor into ledger
        const gateway = new Gateway();
        await gateway.connect(ccp, { wallet, identity: 'Hospital01', discovery: { enabled: true, asLocalhost: true } });

        const network = await gateway.getNetwork('mychannel');
        const contract = network.getContract('ehrcc');

        const args = {
            doctorId: 'Doctor-Rama04',
            hospitalName: 'Hospital01-ABC',
            name: 'Dr. Raj',
            city: 'Pune'
        };

        const result = await contract.submitTransaction('onboardDoctor', JSON.stringify(args));
        console.log('\n✅ Onboard Doctor Success:\n', result.toString());

        gateway.disconnect();

    } catch (error) {
        console.error(`❌ Failed to register user "Doctor-Rama04": ${error}`);
        process.exit(1);
    }
}

main();
