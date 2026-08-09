/*
 * pdf-parser.js
 * -------------
 * Best-effort plain-text extraction from a .pdf file using only built-in
 * JavaScript (TypedArrays, TextDecoder) plus our own inflate.js for
 * FlateDecode streams. No PDF libraries are used.
 *
 * PDFs are not a text-first format (they position individual glyphs), so
 * this is a heuristic extractor: it locates every stream object in the
 * file, decompresses it if needed, and pulls text out of the standard
 * text-showing operators (Tj, TJ, ', "). This works well for typical
 * "exported from Word / Google Docs" resumes and job descriptions.
 * It will NOT work on scanned/image-only PDFs, since there is no text
 * to extract — that is a fundamental limit, not a library gap.
 */

const PdfParser = (() => {
  // Convert bytes 1:1 to a string where charCode === byte value.
  // This keeps every byte offset meaningful, which regular UTF-8 decoding
  // would not (multi-byte sequences shift offsets).
  function bytesToLatin1(bytes) {
    let s = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return s;
  }

  function latin1ToBytes(str) {
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
    return bytes;
  }

  // Decode PDF string-literal escapes: \n \r \t \b \f \( \) \\ \ddd (octal)
  // and backslash-newline line continuations.
  function unescapePdfString(raw) {
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch !== "\\") {
        out += ch;
        continue;
      }
      const next = raw[i + 1];
      if (next === "n") { out += "\n"; i++; }
      else if (next === "r") { out += "\n"; i++; }
      else if (next === "t") { out += "\t"; i++; }
      else if (next === "b" || next === "f") { i++; }
      else if (next === "(" || next === ")" || next === "\\") { out += next; i++; }
      else if (next === "\r" || next === "\n") { i++; } // line continuation, drop
      else if (next >= "0" && next <= "7") {
        let oct = next;
        let j = i + 2;
        for (let k = 0; k < 2 && raw[j] >= "0" && raw[j] <= "7"; k++, j++) oct += raw[j];
        out += String.fromCharCode(parseInt(oct, 8) & 0xff);
        i = j - 1;
      } else {
        out += next; i++;
      }
    }
    return out;
  }

  // Walk a decoded content-stream string and pull out every shown text
  // string, in order, from Tj / TJ / ' / " operators.
  function extractShownText(streamText) {
    let out = "";
    let i = 0;
    const n = streamText.length;

    function readParenString() {
      // Assumes streamText[i] === '('
      let depth = 1;
      let start = ++i;
      while (i < n && depth > 0) {
        if (streamText[i] === "\\") { i += 2; continue; }
        if (streamText[i] === "(") depth++;
        else if (streamText[i] === ")") depth--;
        if (depth > 0) i++;
      }
      const raw = streamText.slice(start, i);
      i++; // skip closing paren
      return unescapePdfString(raw);
    }

    while (i < n) {
      const ch = streamText[i];

      if (ch === "(") {
        const str = readParenString();
        // Peek ahead (skipping whitespace) for the operator.
        let j = i;
        while (j < n && /\s/.test(streamText[j])) j++;
        if (streamText.slice(j, j + 2) === "Tj" || streamText[j] === "'" || streamText[j] === '"') {
          out += str + " ";
        }
        continue;
      }

      if (ch === "[") {
        // TJ array: [ (str) num (str) num ... ] TJ
        let start = i;
        let depth = 1;
        i++;
        let arrayText = "";
        while (i < n && depth > 0) {
          if (streamText[i] === "[") depth++;
          if (streamText[i] === "]") { depth--; if (depth === 0) break; }
          if (streamText[i] === "(") {
            arrayText += "(" + readParenString().replace(/\)/g, "\\)").replace(/\(/g, "\\(") + ")";
            continue;
          }
          arrayText += streamText[i];
          i++;
        }
        i++; // skip ']'
        let j = i;
        while (j < n && /\s/.test(streamText[j])) j++;
        if (streamText.slice(j, j + 2) === "TJ") {
          // Pull every (...) segment out of arrayText, in order.
          const re = /\(((?:\\.|[^\\)])*)\)/g;
          let m;
          let lastEnd = 0;
          while ((m = re.exec(arrayText)) !== null) {
            // If there's a big negative number between segments, PDF
            // producers usually use it to represent inter-word spacing.
            const between = arrayText.slice(lastEnd, m.index);
            if (/-\d{3,}/.test(between)) out += " ";
            out += unescapePdfString(m[1]);
            lastEnd = re.lastIndex;
          }
          out += " ";
        }
        continue;
      }

      i++;
    }
    return out;
  }

  // Find every "stream ... endstream" region in the raw PDF bytes,
  // decompress with FlateDecode when indicated, and return the decoded
  // text of each (best-effort — non-text streams just won't match any
  // show-text operators later).
  function decodeAllStreams(fileBytes, fileStr) {
    const texts = [];
    const streamRe = /stream\r?\n/g;
    let m;
    while ((m = streamRe.exec(fileStr)) !== null) {
      const dataStart = m.index + m[0].length;
      const endIdx = fileStr.indexOf("endstream", dataStart);
      if (endIdx === -1) continue;

      // Trim a single trailing EOL before "endstream".
      let dataEnd = endIdx;
      if (fileStr[dataEnd - 1] === "\n") dataEnd--;
      if (fileStr[dataEnd - 1] === "\r") dataEnd--;

      const dictStart = Math.max(0, m.index - 400);
      const dict = fileStr.slice(dictStart, m.index);
      const isFlate = /\/Filter\s*(\/FlateDecode|\[\s*\/FlateDecode)/.test(dict);

      const rawBytes = fileBytes.subarray(dataStart, dataEnd);

      try {
        if (isFlate) {
          const inflated = Inflate.inflateZlib(rawBytes);
          texts.push(bytesToLatin1(inflated));
        } else if (/\/Filter/.test(dict)) {
          // Unsupported filter (e.g. DCTDecode/image, ASCII85) — skip.
        } else {
          texts.push(bytesToLatin1(rawBytes));
        }
      } catch (e) {
        // Corrupt/irrelevant stream — ignore and continue.
      }

      streamRe.lastIndex = endIdx + "endstream".length;
    }
    return texts;
  }

  async function extractText(file) {
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const fileStr = bytesToLatin1(bytes);

    const streamTexts = decodeAllStreams(bytes, fileStr);
    let combined = streamTexts.map(extractShownText).join("\n");
    combined = combined.replace(/[ \t]{2,}/g, " ").trim();

    if (!combined || combined.length < 20) {
      throw new Error(
        "Could not extract readable text from this PDF. It may be a scanned/image-based PDF, which has no embedded text — try the .txt or .docx version instead."
      );
    }
    return combined;
  }

  return { extractText };
})();
