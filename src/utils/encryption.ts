import { HttpChainClient, HttpCachingChain, roundAt, type ChainInfo } from 'tlock-js'
import * as hkdf from '@noble/hashes/hkdf'
import * as sha256 from '@noble/hashes/sha256'
import { timelockEncrypt } from './timelockEncrypt'
import { timelockDecrypt, type ProgressCallback } from './timelockDecrypt'
import { MAINNET_CHAIN_URL } from 'tlock-js/drand/defaults'
import * as utils_crypto from 'tlock-js/age/utils-crypto'
import * as stream_cipher from 'tlock-js/age/stream-cipher'
import { Buffer } from 'buffer'
import * as varint from 'varint'

function quicknet(): HttpChainClient {
    const clientOpts = {
        disableBeaconVerification: false,
        noCache: false,
        chainVerificationParams: {
            chainHash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
            publicKey: "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a"
        }
    }
    // passing an empty httpOptions arg to strip the user agent header to stop CORS issues
    return new HttpChainClient(new HttpCachingChain(MAINNET_CHAIN_URL, clientOpts), clientOpts, {})
}

const fileKeyLengthBytes = 16;
const hkdfKeyLengthBytes = 32;
const hkdfBodyMessage = "payload"; // some plaintext used for generating the key for encrypting the body
const maxTimelockedMessageSize = 32; // Limited by IBE scheme

async function encryptedPayload(fileKey: Uint8Array, payload: Buffer) {
    const hkdfKey = hkdf.hkdf(sha256.sha256, fileKey, undefined, Buffer.from(hkdfBodyMessage, "utf8"), hkdfKeyLengthBytes);
    return stream_cipher.STREAM.seal(payload, hkdfKey);
}

function writeData(round: number, encryptedFileKey: Buffer, body: Uint8Array): Uint8Array {
    const roundBuffer = Buffer.allocUnsafe(varint.encodingLength(round));
    varint.encode(round, roundBuffer, 0);

    const encodedFileKeySize = encryptedFileKey.length - 48;
    if (encodedFileKeySize < 0 || encodedFileKeySize > 255)
        throw Error("Invalid encrypted file key size");

    const fileKeySizeBuffer = Buffer.alloc(1);
    fileKeySizeBuffer.writeUInt8(encodedFileKeySize);

    return Buffer.concat([roundBuffer,  fileKeySizeBuffer, encryptedFileKey, body]);
}

function readData(data: Buffer): { round: number; encryptedFileKey: Buffer; body: Buffer } {
    const round = varint.decode(data);
    let position = varint.decode.bytes || 0;
    const fileKeySize = data.readUInt8(position) + 48;
    position += 1;
    const encryptedFileKey = data.slice(position, position + fileKeySize);
    position += fileKeySize;
    const body = data.slice(position);
    return { round, encryptedFileKey, body };
}

async function encryptData(roundNumber: number, plaintext: Buffer, chainInfo: ChainInfo) {
    let encryptedFileKey: Buffer;
    let body: Uint8Array = new Uint8Array(0);
    if (plaintext.length <= maxTimelockedMessageSize) {
        encryptedFileKey = await timelockEncrypt(chainInfo, roundNumber, plaintext);
    } else {
        const fileKey = await (0, utils_crypto.random)(fileKeyLengthBytes);
        encryptedFileKey = await timelockEncrypt(chainInfo, roundNumber, fileKey);
        body = await encryptedPayload(fileKey, plaintext);
    }
    const message = Buffer.from(writeData(roundNumber, encryptedFileKey, body)).toString("binary");
    // No padding, URL-safe base64
    return Buffer.from(message, "binary")
        .toString("base64")
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

export async function decryptMessage(ciphertext: string, onProgress?: ProgressCallback): Promise<Buffer> {
    ciphertext = ciphertext.trimStart().trimEnd();
    const cipher = Buffer.from(ciphertext, "base64");
    const data = readData(cipher);
    const client = quicknet();
    const fileKey = await timelockDecrypt(client, data.round, data.encryptedFileKey, onProgress);
    if (data.body.length === 0) {
        return Buffer.from(fileKey);
    } else {
        const hkdfKey = (0, hkdf.hkdf)(sha256.sha256, fileKey, undefined, Buffer.from(hkdfBodyMessage, "utf8"), hkdfKeyLengthBytes);
        const plaintext = stream_cipher.STREAM.open(data.body, hkdfKey);
        return Buffer.from(plaintext);
    }
}

// Content type prefixes: first byte of plaintext indicates the type
export const CONTENT_TYPE_TEXT = 0x00
export const CONTENT_TYPE_IMAGE = 0x01

export async function encryptMessage(
    plaintext: string | Buffer,
    unlockDate: Date,
    contentType: number = CONTENT_TYPE_TEXT
): Promise<string> {
    const client = quicknet()

    // Get chain info to calculate the round number
    const chainInfo = await client.chain().info()

    // Calculate the round number for the desired decryption time
    const roundNumber = roundAt(unlockDate.getTime(), chainInfo)

    // Prepend content type byte
    const dataBuffer = typeof plaintext === 'string' ? Buffer.from(plaintext) : plaintext
    const prefixed = Buffer.concat([Buffer.from([contentType]), dataBuffer])

    // Encrypt the message
    const ciphertext = await encryptData(
        roundNumber,
        prefixed,
        chainInfo
    )

    return ciphertext
}

export function generatePayloadUrl(ciphertext: string): string {
    // ciphertext created by encodeArmor is already an URL-safe string
    return `${window.location.origin}/#e:${ciphertext}`
}
