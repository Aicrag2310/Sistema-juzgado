import crypto from 'crypto';

const OLE2_SIG = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

export function isEncryptedOfficeFile(buf: Buffer): boolean {
  return buf.length >= 8 && buf.subarray(0, 8).equals(OLE2_SIG);
}

function parseOleStreams(buf: Buffer): Record<string, Buffer> {
  if (!isEncryptedOfficeFile(buf)) throw new Error('Archivo no es OLE2');
  const sectorShift = buf.readUInt16LE(30);
  const miniSectorShift = buf.readUInt16LE(32);
  const sectorSize = 1 << sectorShift;
  const miniSectorSize = 1 << miniSectorShift;
  const dirFirstSector = buf.readUInt32LE(48);
  const miniCutoff = buf.readUInt32LE(56);
  const minifatFirst = buf.readUInt32LE(60);
  const difatFirst = buf.readUInt32LE(68);
  const difatCount = buf.readUInt32LE(72);

  const getSector = (s: number) => buf.subarray((s + 1) * sectorSize, (s + 2) * sectorSize);

  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const val = buf.readUInt32LE(76 + i * 4);
    if (val < 0xfffffffa) fatSectors.push(val);
  }
  let curDifat = difatFirst;
  for (let d = 0; d < difatCount && curDifat < 0xfffffffa; d++) {
    const sec = getSector(curDifat);
    const n = sectorSize / 4 - 1;
    for (let i = 0; i < n; i++) {
      const val = sec.readUInt32LE(i * 4);
      if (val < 0xfffffffa) fatSectors.push(val);
    }
    curDifat = sec.readUInt32LE(n * 4);
  }

  const fat = new Uint32Array(fatSectors.length * (sectorSize / 4));
  let fIdx = 0;
  for (const fsIdx of fatSectors) {
    const sec = getSector(fsIdx);
    for (let i = 0; i < sectorSize / 4; i++) {
      fat[fIdx++] = sec.readUInt32LE(i * 4);
    }
  }

  const readChain = (startSec: number, size: number | null = null): Buffer => {
    const chunks: Buffer[] = [];
    let s = startSec;
    const seen = new Set<number>();
    while (s < 0xfffffffa && s < fat.length && !seen.has(s)) {
      seen.add(s);
      chunks.push(getSector(s));
      s = fat[s];
    }
    const res = Buffer.concat(chunks);
    return size !== null ? res.subarray(0, size) : res;
  };

  const dirData = readChain(dirFirstSector);
  const entries: Array<{ name: string; etype: number; startSec: number; size: number }> = [];
  for (let off = 0; off + 128 <= dirData.length; off += 128) {
    const e = dirData.subarray(off, off + 128);
    const nameLen = e.readUInt16LE(64);
    const etype = e[66];
    if (etype === 0) continue;
    const name = e.subarray(0, Math.max(0, nameLen - 2)).toString('utf16le');
    const startSec = e.readUInt32LE(116);
    const sizeLo = e.readUInt32LE(120);
    const sizeHi = sectorSize === 4096 ? e.readUInt32LE(124) : 0;
    const size = sizeLo + sizeHi * 0x100000000;
    entries.push({ name, etype, startSec, size });
  }

  let rootMiniStream: Buffer = Buffer.alloc(0);
  const minifat: number[] = [];
  for (const ent of entries) {
    if (ent.etype === 5) {
      rootMiniStream = readChain(ent.startSec, ent.size);
      break;
    }
  }
  if (minifatFirst < 0xfffffffa) {
    const mfBytes = readChain(minifatFirst);
    for (let i = 0; i + 4 <= mfBytes.length; i += 4) {
      minifat.push(mfBytes.readUInt32LE(i));
    }
  }

  const readMiniChain = (startSec: number, size: number): Buffer => {
    const chunks: Buffer[] = [];
    let s = startSec;
    const seen = new Set<number>();
    while (s < 0xfffffffa && s < minifat.length && !seen.has(s)) {
      seen.add(s);
      const start = s * miniSectorSize;
      chunks.push(rootMiniStream.subarray(start, start + miniSectorSize));
      s = minifat[s];
    }
    return Buffer.concat(chunks).subarray(0, size);
  };

  const streams: Record<string, Buffer> = {};
  for (const ent of entries) {
    if (ent.etype === 2) {
      streams[ent.name] =
        ent.size < miniCutoff && rootMiniStream.length > 0
          ? readMiniChain(ent.startSec, ent.size)
          : readChain(ent.startSec, ent.size);
    }
  }
  return streams;
}

function hashAlgName(name: string): string {
  const m: Record<string, string> = { SHA512: 'sha512', SHA256: 'sha256', SHA384: 'sha384', SHA1: 'sha1' };
  return m[name.toUpperCase()] || name.toLowerCase();
}

function cipherName(alg: string, keyBits: number, chaining: string): string {
  const mode = chaining.includes('CBC') ? 'cbc' : 'ecb';
  return `${alg.toLowerCase()}-${keyBits}-${mode}`;
}

function deriveAgileKey(
  password: string,
  salt: Buffer,
  spinCount: number,
  hashAlg: string,
  blockKey: Buffer,
  keyBits: number
): Buffer {
  const hAlg = hashAlgName(hashAlg);
  const passBuf = Buffer.from(password, 'utf16le');
  let h = crypto.createHash(hAlg).update(salt).update(passBuf).digest();
  const iterBuf = Buffer.alloc(4);
  for (let i = 0; i < spinCount; i++) {
    iterBuf.writeUInt32LE(i, 0);
    h = crypto.createHash(hAlg).update(iterBuf).update(h).digest();
  }
  const hFinal = crypto.createHash(hAlg).update(h).update(blockKey).digest();
  const keyLen = keyBits / 8;
  if (hFinal.length >= keyLen) return hFinal.subarray(0, keyLen);
  return Buffer.concat([hFinal, Buffer.alloc(keyLen - hFinal.length, 0x36)]);
}

function aesDecrypt(algName: string, key: Buffer, iv: Buffer, data: Buffer): Buffer {
  const decipher = crypto.createDecipheriv(algName, key, iv);
  decipher.setAutoPadding(false);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

function parseAttr(xml: string, tagRegex: RegExp, attrName: string): string {
  const tm = xml.match(tagRegex);
  if (!tm) throw new Error(`Etiqueta XML faltante para ${attrName}`);
  const am = tm[0].match(new RegExp(`${attrName}="([^"]+)"`));
  if (!am) throw new Error(`Atributo XML faltante: ${attrName}`);
  return am[1];
}

export function decryptOfficeBuffer(buf: Buffer, password: string): Buffer | null {
  if (!isEncryptedOfficeFile(buf)) return buf;
  const streams = parseOleStreams(buf);
  const ei = streams['EncryptionInfo'];
  const pkg = streams['EncryptedPackage'];
  if (!ei || !pkg) throw new Error('Archivo cifrado sin EncryptionInfo/EncryptedPackage');

  const verMajor = ei.readUInt16LE(0);
  const verMinor = ei.readUInt16LE(2);
  if (verMajor !== 4 || verMinor !== 4) {
    throw new Error(`Versión de cifrado Office no soportada (${verMajor}.${verMinor})`);
  }

  const xml = ei.subarray(8).toString('utf8');

  const kdSalt = Buffer.from(parseAttr(xml, /<keyData[^>]+>/, 'saltValue'), 'base64');
  const kdBlockSize = parseInt(parseAttr(xml, /<keyData[^>]+>/, 'blockSize'), 10);
  const kdKeyBits = parseInt(parseAttr(xml, /<keyData[^>]+>/, 'keyBits'), 10);
  const kdHashAlg = parseAttr(xml, /<keyData[^>]+>/, 'hashAlgorithm');
  const kdCipherAlg = parseAttr(xml, /<keyData[^>]+>/, 'cipherAlgorithm');
  const kdChaining = parseAttr(xml, /<keyData[^>]+>/, 'cipherChaining');

  const ekTag = /<p:encryptedKey[^>]+>/;
  const ekSpin = parseInt(parseAttr(xml, ekTag, 'spinCount'), 10);
  const ekSalt = Buffer.from(parseAttr(xml, ekTag, 'saltValue'), 'base64');
  const ekKeyBits = parseInt(parseAttr(xml, ekTag, 'keyBits'), 10);
  const ekHashAlg = parseAttr(xml, ekTag, 'hashAlgorithm');
  const ekCipherAlg = parseAttr(xml, ekTag, 'cipherAlgorithm');
  const ekChaining = parseAttr(xml, ekTag, 'cipherChaining');
  const encVerifierInput = Buffer.from(parseAttr(xml, ekTag, 'encryptedVerifierHashInput'), 'base64');
  const encVerifierValue = Buffer.from(parseAttr(xml, ekTag, 'encryptedVerifierHashValue'), 'base64');
  const encKeyValue = Buffer.from(parseAttr(xml, ekTag, 'encryptedKeyValue'), 'base64');

  const ekCipher = cipherName(ekCipherAlg, ekKeyBits, ekChaining);

  const kVerifierInput = deriveAgileKey(
    password,
    ekSalt,
    ekSpin,
    ekHashAlg,
    Buffer.from([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79]),
    ekKeyBits
  );
  const kVerifierValue = deriveAgileKey(
    password,
    ekSalt,
    ekSpin,
    ekHashAlg,
    Buffer.from([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e]),
    ekKeyBits
  );
  const kSecret = deriveAgileKey(
    password,
    ekSalt,
    ekSpin,
    ekHashAlg,
    Buffer.from([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]),
    ekKeyBits
  );

  const verInput = aesDecrypt(ekCipher, kVerifierInput, ekSalt, encVerifierInput);
  const verHash = aesDecrypt(ekCipher, kVerifierValue, ekSalt, encVerifierValue);
  const calcHash = crypto.createHash(hashAlgName(ekHashAlg)).update(verInput).digest();

  if (!calcHash.equals(verHash.subarray(0, calcHash.length))) {
    return null;
  }

  const secretKey = aesDecrypt(ekCipher, kSecret, ekSalt, encKeyValue).subarray(0, kdKeyBits / 8);
  const totalSize = Number(pkg.readBigUInt64LE(0));
  const kdCipher = cipherName(kdCipherAlg, kdKeyBits, kdChaining);
  const kdHAlg = hashAlgName(kdHashAlg);
  const out = Buffer.alloc(totalSize);
  const segBuf = Buffer.alloc(4);

  let segIdx = 0;
  for (let off = 8; off < pkg.length; off += 4096) {
    segBuf.writeUInt32LE(segIdx, 0);
    let iv = crypto.createHash(kdHAlg).update(kdSalt).update(segBuf).digest();
    if (iv.length >= kdBlockSize) iv = iv.subarray(0, kdBlockSize);
    else iv = Buffer.concat([iv, Buffer.alloc(kdBlockSize - iv.length, 0x36)]);

    const chunk = pkg.subarray(off, Math.min(off + 4096, pkg.length));
    const dec = aesDecrypt(kdCipher, secretKey, iv, chunk);
    const destPos = segIdx * 4096;
    const copyLen = Math.min(dec.length, totalSize - destPos);
    if (copyLen > 0) dec.copy(out, destPos, 0, copyLen);
    segIdx++;
  }
  return out;
}
