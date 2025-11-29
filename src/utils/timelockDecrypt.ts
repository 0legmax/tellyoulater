import { Buffer } from "buffer";
import { fetchBeacon, roundTime, type ChainClient, type ChainInfo } from "drand-client";
import * as ibe from "tlock-js/crypto/ibe";
import { bls12_381 } from "@noble/curves/bls12-381";

export type ProgressCallback = (step: string) => void;

export class TooEarlyError extends Error {
  constructor(chain: ChainInfo, round: number) {
    super(`It's too early to decrypt - beacon not yet available for round ${round}`);
    this.name = "TooEarlyError";
    this.unlockDate = new Date(roundTime(chain, round));
  }

  unlockDate: Date;
}

const DEBUG_MODE = true; // Set to true to add 1-second delays for testing progress notifications
const debugDelay = () => DEBUG_MODE ? new Promise(resolve => setTimeout(resolve, 1000)) : Promise.resolve();

export async function timelockDecrypt(network: ChainClient, roundNumber: number, encryptedFileKey: Buffer, onProgress?: ProgressCallback): Promise<Uint8Array> {
  onProgress?.("Fetching chain info...");
  await debugDelay();
  const chainInfo = await network.chain().info();
  // should probably verify chain hash here too
  //if (roundTime(chainInfo, timelockData.roundNumber) > Date.now()) {
  //    throw Error(`It's too early to decrypt the ciphertext - decryptable at round ${roundNumber}`);
  //}
  onProgress?.(`Fetching beacon for round ${roundNumber}...`);
  await debugDelay();
  let beacon;
  try {
    beacon = await fetchBeacon(network, roundNumber);
  } catch (error) {
    if (error instanceof Error && error.message.includes("got 425")) {
      throw new TooEarlyError(chainInfo, roundNumber);
    }
    throw error;
  }
  console.log(`beacon received: ${JSON.stringify(beacon)}`);
  onProgress?.("Decrypting ciphertext...");
  await debugDelay();
  switch (chainInfo.schemeID) {
    case "pedersen-bls-unchained": {
      const ciphertext = parseCiphertext(encryptedFileKey, bls12_381.G1.ProjectivePoint.BASE);
      const result = await ibe.decryptOnG1(Buffer.from(beacon.signature, "hex"), ciphertext);
      return result;
    }
    case "bls-unchained-on-g1": {
      const ciphertext = parseCiphertext(encryptedFileKey, bls12_381.G2.ProjectivePoint.BASE);
      const result = await ibe.decryptOnG2(Buffer.from(beacon.signature, "hex"), ciphertext);
      return result;
    }
    case "bls-unchained-g1-rfc9380": {
      const ciphertext = parseCiphertext(encryptedFileKey, bls12_381.G2.ProjectivePoint.BASE);
      const result = await ibe.decryptOnG2(Buffer.from(beacon.signature, "hex"), ciphertext);
      return result;
    }
    default:
      throw Error(`Unsupported scheme: ${chainInfo.schemeID} - you must use a drand network with an unchained scheme for timelock decryption!`);
  }
};

function parseCiphertext(body: Uint8Array, base: any): ibe.Ciphertext {
  const pointLength = base.toRawBytes().byteLength;
  const pointBytes = body.subarray(0, pointLength);
  const theRest = body.subarray(pointLength);
  const eachHalf = theRest.length / 2;
  const U = pointBytes;
  const V = theRest.subarray(0, eachHalf);
  const W = theRest.subarray(eachHalf);
  return { U, V, W };
}