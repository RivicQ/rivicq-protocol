export const CORE_VERSION = '0.2.0-pilot.1';
export const PROTOCOL_NAME = 'RivicQ Protocol';
export const PROTOCOL_DOMAIN = 'rivicq-protocol';

export type ProtocolErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_HEX'
  | 'INVALID_FIELD_ELEMENT'
  | 'INVALID_POINT'
  | 'INVALID_SCALAR'
  | 'INVALID_KEY'
  | 'INVALID_PROOF'
  | 'INVALID_RANGE'
  | 'VERIFICATION_FAILED'
  | 'MERKLE_PROOF_INVALID'
  | 'MERKLE_TREE_FULL'
  | 'CREDENTIAL_INVALID'
  | 'ECIES_DECRYPT_FAILED'
  | 'ENCODING_ERROR';

export class ProtocolError extends Error {
  readonly code: ProtocolErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: ProtocolErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ProtocolError';
    this.code = code;
    this.details = details;
  }
}

export function fail(code: ProtocolErrorCode, message: string, details?: Record<string, unknown>): never {
  throw new ProtocolError(code, message, details);
}
