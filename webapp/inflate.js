/*
 * inflate.js
 * ----------
 * A from-scratch implementation of DEFLATE (RFC 1951) and zlib (RFC 1950)
 * decompression, written using only built-in JavaScript (Uint8Array,
 * DataView, bitwise ops). No external libraries.
 *
 * This exists because both the DOCX format (a ZIP of XML files, usually
 * DEFLATE-compressed) and the PDF format (streams are usually
 * zlib/FlateDecode-compressed) need decompression, and the project rules
 * forbid using any third-party package (including npm zip/pdf libraries)
 * to do it.
 *
 * Exposes:
 *   Inflate.inflateRaw(bytes)  -> Uint8Array   (raw DEFLATE, used inside ZIP)
 *   Inflate.inflateZlib(bytes) -> Uint8Array   (zlib-wrapped, used in PDF)
 */

const Inflate = (() => {
  // Bit reader over a Uint8Array, LSB-first (as DEFLATE requires).
  class BitReader {
    constructor(bytes) {
      this.bytes = bytes;
      this.bytePos = 0;
      this.bitBuf = 0;
      this.bitCount = 0;
    }
    readBit() {
      if (this.bitCount === 0) {
        this.bitBuf = this.bytes[this.bytePos++];
        this.bitCount = 8;
      }
      const bit = this.bitBuf & 1;
      this.bitBuf >>= 1;
      this.bitCount--;
      return bit;
    }
    readBits(n) {
      let value = 0;
      for (let i = 0; i < n; i++) {
        value |= this.readBit() << i;
      }
      return value;
    }
    alignToByte() {
      this.bitBuf = 0;
      this.bitCount = 0;
    }
  }

  // Build a canonical Huffman decode table from an array of code lengths.
  // Returns { counts, symbols } used for on-the-fly decoding.
  function buildHuffman(lengths) {
    const maxBits = 15;
    const counts = new Array(maxBits + 1).fill(0);
    for (const len of lengths) counts[len]++;
    counts[0] = 0;

    const offsets = new Array(maxBits + 1).fill(0);
    for (let i = 1; i <= maxBits; i++) offsets[i] = offsets[i - 1] + counts[i - 1];

    const symbols = new Array(lengths.length).fill(0);
    for (let sym = 0; sym < lengths.length; sym++) {
      const len = lengths[sym];
      if (len !== 0) {
        symbols[offsets[len]++] = sym;
      }
    }
    return { counts, symbols };
  }

  function decodeSymbol(reader, table) {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= reader.readBit();
      const count = table.counts[len];
      if (code - first < count) {
        return table.symbols[index + (code - first)];
      }
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error("Invalid Huffman code");
  }

  const LENGTH_BASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const LENGTH_EXTRA = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DIST_BASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const DIST_EXTRA = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  const CODE_LENGTH_ORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

  function fixedLiteralTable() {
    const lengths = new Array(288);
    for (let i = 0; i < 144; i++) lengths[i] = 8;
    for (let i = 144; i < 256; i++) lengths[i] = 9;
    for (let i = 256; i < 280; i++) lengths[i] = 7;
    for (let i = 280; i < 288; i++) lengths[i] = 8;
    return buildHuffman(lengths);
  }
  function fixedDistanceTable() {
    const lengths = new Array(30).fill(5);
    return buildHuffman(lengths);
  }

  function inflateBlockDynamic(reader) {
    const hlit = reader.readBits(5) + 257;
    const hdist = reader.readBits(5) + 1;
    const hclen = reader.readBits(4) + 4;

    const codeLengthLengths = new Array(19).fill(0);
    for (let i = 0; i < hclen; i++) {
      codeLengthLengths[CODE_LENGTH_ORDER[i]] = reader.readBits(3);
    }
    const codeLengthTable = buildHuffman(codeLengthLengths);

    const allLengths = [];
    while (allLengths.length < hlit + hdist) {
      const sym = decodeSymbol(reader, codeLengthTable);
      if (sym < 16) {
        allLengths.push(sym);
      } else if (sym === 16) {
        const repeat = reader.readBits(2) + 3;
        const prev = allLengths[allLengths.length - 1];
        for (let i = 0; i < repeat; i++) allLengths.push(prev);
      } else if (sym === 17) {
        const repeat = reader.readBits(3) + 3;
        for (let i = 0; i < repeat; i++) allLengths.push(0);
      } else {
        const repeat = reader.readBits(7) + 11;
        for (let i = 0; i < repeat; i++) allLengths.push(0);
      }
    }

    const litLengths = allLengths.slice(0, hlit);
    const distLengths = allLengths.slice(hlit, hlit + hdist);
    return {
      literal: buildHuffman(litLengths),
      distance: buildHuffman(distLengths),
    };
  }

  function inflateBody(reader, out) {
    let final = 0;
    do {
      final = reader.readBit();
      const type = reader.readBits(2);

      if (type === 0) {
        // Stored (uncompressed) block.
        reader.alignToByte();
        const len = reader.bytes[reader.bytePos] | (reader.bytes[reader.bytePos + 1] << 8);
        reader.bytePos += 4; // len + ~len
        for (let i = 0; i < len; i++) {
          out.push(reader.bytes[reader.bytePos++]);
        }
        continue;
      }

      let literalTable, distanceTable;
      if (type === 1) {
        literalTable = fixedLiteralTable();
        distanceTable = fixedDistanceTable();
      } else if (type === 2) {
        const tables = inflateBlockDynamic(reader);
        literalTable = tables.literal;
        distanceTable = tables.distance;
      } else {
        throw new Error("Invalid DEFLATE block type");
      }

      while (true) {
        const sym = decodeSymbol(reader, literalTable);
        if (sym < 256) {
          out.push(sym);
        } else if (sym === 256) {
          break; // end of block
        } else {
          const lenIdx = sym - 257;
          const length = LENGTH_BASE[lenIdx] + reader.readBits(LENGTH_EXTRA[lenIdx]);
          const distSym = decodeSymbol(reader, distanceTable);
          const distance = DIST_BASE[distSym] + reader.readBits(DIST_EXTRA[distSym]);
          const start = out.length - distance;
          for (let i = 0; i < length; i++) {
            out.push(out[start + i]);
          }
        }
      }
    } while (final === 0);
  }

  function inflateRaw(bytes) {
    const reader = new BitReader(bytes);
    const out = [];
    inflateBody(reader, out);
    return new Uint8Array(out);
  }

  function inflateZlib(bytes) {
    // zlib header is 2 bytes (CMF, FLG); skip it, then raw DEFLATE, then 4-byte Adler32 (ignored).
    return inflateRaw(bytes.subarray(2));
  }

  return { inflateRaw, inflateZlib };
})();
