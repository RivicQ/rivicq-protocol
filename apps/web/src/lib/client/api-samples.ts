import {
  DEMO_ISSUER,
  PoseidonMerkleTree,
  createKnowledgeProof,
  createPedersenCommitment,
  createRangeProof,
  generateKeyPair,
  issueCredential,
  presentCredential,
} from '@rivicq/protocol-core';
import { generateNonce } from './http';
import { labelToLeaf } from './demo-data';

/**
 * Builds a fresh, valid request body for the live API playground. No builder
 * returns private keys. The demo credential builder returns a presentation that
 * contains only the selected attribute openings.
 */
export async function buildSampleBody(endpointId: string): Promise<unknown | null> {
  switch (endpointId) {
    case 'health':
    case 'protocol':
      return null;
    case 'verify-knowledge': {
      const pair = generateKeyPair();
      const message = 'RivicQ API playground sample';
      return { publicKey: pair.publicKey, message, proof: createKnowledgeProof(pair.privateKey, message) };
    }
    case 'verify-range': {
      const context = 'api-playground/range';
      return { proof: createRangeProof({ value: '73', bits: 8, context }), expectedContext: context };
    }
    case 'verify-commitment': {
      const commitment = createPedersenCommitment(2026n);
      return { commitment: commitment.commitment, value: '2026', blinding: commitment.blinding };
    }
    case 'merkle-build': {
      const labels = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
      return { leaves: labels.map(labelToLeaf) };
    }
    case 'merkle-verify': {
      const labels = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
      const tree = PoseidonMerkleTree.fromLeaves(labels.map(labelToLeaf));
      return tree.getProof(3);
    }
    case 'credentials-issue-demo': {
      const holder = generateKeyPair();
      return {
        holderPublicKey: holder.publicKey,
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'membershipTier', value: 'gold' },
        ],
        schema: 'rivicq.demo.attributes.v1',
      };
    }
    case 'credentials-verify': {
      const holder = generateKeyPair();
      const issued = issueCredential({
        issuerPrivateKey: DEMO_ISSUER.privateKey,
        issuerId: DEMO_ISSUER.issuerId,
        holderPublicKey: holder.publicKey,
        attributes: [
          { name: 'country', value: 'DE' },
          { name: 'membershipTier', value: 'gold' },
        ],
      });
      const nonce = generateNonce();
      return {
        presentation: presentCredential({
          credential: issued.credential,
          vault: issued.vault,
          holderPrivateKey: holder.privateKey,
          disclose: ['country'],
          nonce,
        }),
        nonce,
      };
    }
    default:
      return null;
  }
}
