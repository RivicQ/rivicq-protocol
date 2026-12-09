import { base64urlnopad } from '@scure/base';
import { bytesToHex, hexToBytes } from './encoding';
import { fail } from './errors';

export interface ParsedTonAddress {
  raw: string;
  workchain: number;
  hash: string;
  bounceable: boolean;
  testnet: boolean;
}

const FRIENDLY_LENGTH = 48;
const ACCOUNT_ID_BYTES = 32;

function crc16(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function toSignedByte(value: number): number {
  return value > 127 ? value - 256 : value;
}

export function parseTonAddress(address: string): ParsedTonAddress {
  if (typeof address !== 'string' || address.trim().length === 0) {
    fail('INVALID_INPUT', 'TON address must be a non-empty string.');
  }
  const value = address.trim();

  const rawMatch = /^(-?\d{1,3}):([0-9a-fA-F]{64})$/.exec(value);
  if (rawMatch) {
    const workchain = Number(rawMatch[1]);
    if (workchain !== 0 && workchain !== -1) {
      fail('INVALID_INPUT', 'Only TON workchains 0 and -1 are supported by this verifier.');
    }
    return {
      raw: `${workchain}:${rawMatch[2]!.toLowerCase()}`,
      workchain,
      hash: rawMatch[2]!.toLowerCase(),
      bounceable: true,
      testnet: false,
    };
  }

  if (value.length !== FRIENDLY_LENGTH) {
    fail('INVALID_INPUT', `Friendly TON addresses must be ${FRIENDLY_LENGTH} base64url characters.`);
  }

  let bytes: Uint8Array;
  try {
    bytes = base64urlnopad.decode(value);
  } catch {
    fail('INVALID_INPUT', 'TON address is not valid base64url.');
  }
  if (bytes.length !== 36) {
    fail('INVALID_INPUT', 'TON address must decode to 36 bytes.');
  }
  if (base64urlnopad.encode(bytes) !== value) {
    fail('INVALID_INPUT', 'TON address is not canonical base64url.');
  }

  const flags = bytes[0]!;
  const tag = flags & 0x7f;
  if (tag !== 0x11 && tag !== 0x51) {
    fail('INVALID_INPUT', 'TON address tag must be bounceable (0x11) or non-bounceable (0x51).');
  }
  const workchain = toSignedByte(bytes[1]!);
  if (workchain !== 0 && workchain !== -1) {
    fail('INVALID_INPUT', 'Only TON workchains 0 and -1 are supported by this verifier.');
  }
  const expected = crc16(bytes.slice(0, 34));
  const actual = (bytes[34]! << 8) | bytes[35]!;
  if (expected !== actual) {
    fail('INVALID_INPUT', 'TON address checksum is invalid.');
  }
  const hashBytes = bytes.slice(2, 2 + ACCOUNT_ID_BYTES);
  const hash = bytesToHex(hashBytes);
  return {
    raw: `${workchain}:${hash}`,
    workchain,
    hash,
    bounceable: tag === 0x11,
    testnet: (flags & 0x80) !== 0,
  };
}

export function isTonAddress(address: string): boolean {
  try {
    parseTonAddress(address);
    return true;
  } catch {
    return false;
  }
}

export function tonAddressToRaw(address: string): string {
  return parseTonAddress(address).raw;
}

export function rawTonAddress(workchain: number, hashHex: string): string {
  if (workchain !== 0 && workchain !== -1) {
    fail('INVALID_INPUT', 'Only TON workchains 0 and -1 are supported by this verifier.');
  }
  if (typeof hashHex !== 'string' || !/^([0-9a-fA-F]{2}){32}$/.test(hashHex)) {
    fail('INVALID_INPUT', 'TON account hash must be 32 bytes of hex.');
  }
  return `${workchain}:${hashHex.toLowerCase()}`;
}

export function rawTonAddressToFriendly(raw: string, options?: { bounceable?: boolean; testnet?: boolean }): string {
  const parsed = parseTonAddress(raw);
  const flags = (options?.bounceable ?? true ? 0x11 : 0x51) | (options?.testnet ? 0x80 : 0);
  const bytes = new Uint8Array(36);
  bytes[0] = flags;
  bytes[1] = parsed.workchain === -1 ? 0xff : 0x00;
  bytes.set(hexToBytes(parsed.hash), 2);
  const checksum = crc16(bytes.slice(0, 34));
  bytes[34] = (checksum >> 8) & 0xff;
  bytes[35] = checksum & 0xff;
  return base64urlnopad.encode(bytes);
}

export { crc16 as tonCrc16 };
