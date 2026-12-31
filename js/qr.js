"use strict";
/* BillKhaata QR encoder — written for this project, no dependencies.
   Byte mode, error-correction level M, versions 1-10 (up to 213 bytes),
   which comfortably fits a UPI payment payload (upi://pay?...).
   Implements the QR specification steps directly: UTF-8 byte encoding,
   Reed-Solomon over GF(256), block interleaving, module placement,
   mask evaluation with the four penalty rules, format/version BCH bits.
   Used by js/app.js to draw a scannable UPI QR on the invoice sheet;
   unit-tested in tests/math.test.js (Reed-Solomon syndromes, format and
   version bit known-answers, payload capacity, module structure). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BKQR = api;
})(typeof self !== "undefined" ? self : this, function () {

  /* ---- GF(256) arithmetic, primitive polynomial x^8+x^4+x^3+x^2+1 ---- */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x; LOG[x] = i;
    x <<= 1; if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const gfMul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

  /* Reed-Solomon: generator polynomial of the given degree, then the
     remainder of data*x^degree divided by it (the ECC codewords). */
  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= gfMul(poly[j], EXP[i]);       // multiply by alpha^i
        next[j + 1] ^= poly[j];                  // multiply by x
      }
      poly = next;
    }
    return poly; // coefficients, constant term first
  }
  function rsEncode(data, degree) {
    const gen = rsGenerator(degree);              // length degree+1
    const rem = new Array(degree).fill(0);
    for (const byte of data) {
      const factor = byte ^ rem.shift();
      rem.push(0);
      // gen[] is constant-term first; rem[0] is the highest-degree slot,
      // so the generator coefficients apply in reverse order here.
      for (let i = 0; i < degree; i++) rem[i] ^= gfMul(gen[degree - 1 - i], factor);
    }
    return rem;
  }

  /* ECC level M block table, versions 1-10:
     [ecc codewords per block, [data codewords in each block]] */
  const BLOCKS_M = [
    null,
    [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]],
    [16, [27, 27, 27, 27]], [18, [31, 31, 31, 31]],
    [22, [38, 38, 39, 39]], [22, [36, 36, 36, 37, 37]],
    [26, [43, 43, 43, 43, 44]]
  ];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
                 [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const REMAINDER_BITS = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

  const utf8 = s => [...new TextEncoder().encode(String(s))];
  const dataCapacity = v => BLOCKS_M[v][1].reduce((a, b) => a + b, 0);

  function pickVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      if (headerBits + byteLen * 8 <= dataCapacity(v) * 8) return v;
    }
    return 0; // too long for version 10-M
  }

  /* Byte-mode bitstream -> padded data codewords for the version. */
  function dataCodewords(bytes, version) {
    const cap = dataCapacity(version);
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(0b0100, 4);                              // byte mode
    push(bytes.length, version <= 9 ? 8 : 16);    // character count
    bytes.forEach(b => push(b, 8));
    const capBits = cap * 8;
    push(0, Math.min(4, capBits - bits.length));  // terminator
    while (bits.length % 8) bits.push(0);         // byte align
    const out = [];
    for (let i = 0; i < bits.length; i += 8)
      out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    for (let pad = 0xec; out.length < cap; pad ^= 0xec ^ 0x11) out.push(pad);
    return out;
  }

  /* Split into blocks, compute ECC per block, interleave data then ECC. */
  function finalCodewords(bytes, version) {
    const [ecPerBlock, blockSizes] = BLOCKS_M[version];
    const data = dataCodewords(bytes, version);
    const blocks = []; let off = 0;
    for (const size of blockSizes) {
      const chunk = data.slice(off, off + size); off += size;
      blocks.push({ data: chunk, ecc: rsEncode(chunk, ecPerBlock) });
    }
    const out = [];
    const maxData = Math.max(...blockSizes);
    for (let i = 0; i < maxData; i++)
      for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
    for (let i = 0; i < ecPerBlock; i++)
      for (const b of blocks) out.push(b.ecc[i]);
    return out;
  }

  /* ---- format & version information (BCH) ---- */
  function formatBits(mask) {                     // ECC level M indicator = 00
    const data = mask;                            // (00 << 3) | mask
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function versionBits(version) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    return (version << 12) | rem;
  }
  const getBit = (x, i) => (x >>> i) & 1;

  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    (r, c) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => (r * c) % 2 + (r * c) % 3 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0,
    (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0
  ];

  function buildMatrix(version, codewords, mask) {
    const size = version * 4 + 17;
    const mod = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => { mod[y][x] = !!dark; fn[y][x] = true; };

    // Timing patterns
    for (let i = 0; i < size; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    // Finder patterns with separators
    const finder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || x >= size || y < 0 || y >= size) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(x, y, d !== 2 && d !== 4);
      }
    };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    // Alignment patterns (skip the three finder corners)
    const centers = ALIGN[version];
    for (const cy of centers) for (const cx of centers) {
      if ((cx === centers[0] && cy === centers[0]) ||
          (cx === centers[0] && cy === centers[centers.length - 1]) ||
          (cx === centers[centers.length - 1] && cy === centers[0])) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
        set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    // Reserve format information areas (filled after mask choice) + dark module
    const drawFormat = bits => {
      for (let i = 0; i <= 5; i++) set(8, i, getBit(bits, i));
      set(8, 7, getBit(bits, 6));
      set(8, 8, getBit(bits, 7));
      set(7, 8, getBit(bits, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, getBit(bits, i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, getBit(bits, i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, getBit(bits, i));
      set(8, size - 8, true);                     // dark module
    };
    drawFormat(0);
    // Version information (version >= 7)
    if (version >= 7) {
      const bits = versionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = getBit(bits, i);
        set(size - 11 + (i % 3), Math.floor(i / 3), bit);
        set(Math.floor(i / 3), size - 11 + (i % 3), bit);
      }
    }
    // Data placement: two-column zigzag from bottom-right, skipping column 6
    const totalBits = codewords.length * 8 + REMAINDER_BITS[version];
    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let dx = 0; dx < 2; dx++) {
          const x = right - dx;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (fn[y][x]) continue;
          let dark = false;
          if (bitIdx < codewords.length * 8)
            dark = getBit(codewords[bitIdx >>> 3], 7 - (bitIdx & 7)) === 1;
          bitIdx++;
          if (MASKS[mask](y, x)) dark = !dark;
          mod[y][x] = dark;
        }
      }
    }
    if (bitIdx !== totalBits) throw new Error("QR placement mismatch");
    drawFormat(formatBits(mask));
    return mod;
  }

  /* ---- mask penalty evaluation (the four QR rules) ---- */
  function penalty(mod) {
    const size = mod.length;
    let score = 0, dark = 0;
    const lines = [];
    for (let y = 0; y < size; y++) lines.push(mod[y]);
    for (let x = 0; x < size; x++) lines.push(mod.map(row => row[x]));
    for (const line of lines) {
      // Rule 1: runs of >=5 same-colour modules
      let run = 1;
      for (let i = 1; i <= size; i++) {
        if (i < size && line[i] === line[i - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      // Rule 3: finder-like pattern with a 4-module light guard
      const s = line.map(v => v ? "1" : "0").join("");
      for (let i = 0; i + 11 <= size; i++) {
        const w = s.slice(i, i + 11);
        if (w === "00001011101" || w === "10111010000") score += 40;
      }
    }
    // Rule 2: 2x2 blocks of one colour
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
      const v = mod[y][x];
      if (v === mod[y][x + 1] && v === mod[y + 1][x] && v === mod[y + 1][x + 1]) score += 3;
      if (v) dark++;
    }
    for (let x = 0; x < size; x++) if (mod[size - 1][x]) dark++;
    // Rule 4: deviation from 50% dark modules
    const total = size * size;
    const k = Math.max(0, Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1);
    score += k * 10;
    return score;
  }

  /* Encode text. Returns {version, size, mask, modules} or null when the
     payload exceeds version 10-M capacity (213 bytes). */
  function encode(text) {
    const bytes = utf8(text);
    const version = pickVersion(bytes.length);
    if (!version) return null;
    const codewords = finalCodewords(bytes, version);
    let best = null;
    for (let mask = 0; mask < 8; mask++) {
      const modules = buildMatrix(version, codewords, mask);
      const score = penalty(modules);
      if (!best || score < best.score) best = { version, size: modules.length, mask, modules, score };
    }
    return best;
  }

  /* Inline SVG with a quiet zone; dark modules merged into row runs so the
     markup stays small and prints crisply at any size. */
  function svg(text, opts = {}) {
    const qr = encode(text);
    if (!qr) return "";
    const quiet = opts.quiet == null ? 2 : opts.quiet;
    const dim = qr.size + quiet * 2;
    let path = "";
    qr.modules.forEach((row, y) => {
      let x = 0;
      while (x < qr.size) {
        if (!row[x]) { x++; continue; }
        let w = 1; while (x + w < qr.size && row[x + w]) w++;
        path += `M${x + quiet} ${y + quiet}h${w}v1h${-w}z`;
        x += w;
      }
    });
    const label = opts.label || "QR code";
    return `<svg class="qr-svg" viewBox="0 0 ${dim} ${dim}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#fff"/><path d="${path}" fill="#14201a"/></svg>`;
  }

  return { encode, svg, _internals: { gfMul, rsEncode, rsGenerator, formatBits, versionBits, dataCodewords, finalCodewords, pickVersion, BLOCKS_M } };
});
