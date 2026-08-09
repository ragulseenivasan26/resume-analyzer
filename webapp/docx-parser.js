/*
 * docx-parser.js
 * --------------
 * Extracts plain text from a .docx file entirely with built-in JS.
 *
 * A .docx file is just a ZIP archive containing XML parts. We only need
 * "word/document.xml". This module implements a minimal ZIP local-file-
 * header reader (using inflate.js for DEFLATE-compressed entries) and
 * then uses the browser's built-in DOMParser to read the text runs.
 *
 * No external ZIP or DOCX libraries are used.
 */

const DocxParser = (() => {
  const LOCAL_FILE_SIG = 0x04034b50;
  const CENTRAL_DIR_SIG = 0x02014b50;

  function readUint32LE(view, offset) {
    return view.getUint32(offset, true);
  }
  function readUint16LE(view, offset) {
    return view.getUint16(offset, true);
  }

  // Walk ZIP local file headers looking for a target entry by name.
  // Returns the entry's raw (possibly compressed) bytes + compression method.
  function findZipEntry(bytes, targetName) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;

    while (offset + 4 <= bytes.length) {
      const sig = readUint32LE(view, offset);
      if (sig !== LOCAL_FILE_SIG) break;

      const method = readUint16LE(view, offset + 8);
      const compSize = readUint32LE(view, offset + 18);
      const uncompSize = readUint32LE(view, offset + 22);
      const nameLen = readUint16LE(view, offset + 26);
      const extraLen = readUint16LE(view, offset + 28);

      const nameStart = offset + 30;
      const name = new TextDecoder("utf-8").decode(bytes.subarray(nameStart, nameStart + nameLen));

      const dataStart = nameStart + nameLen + extraLen;
      const dataEnd = dataStart + compSize;

      if (name === targetName) {
        return {
          method,
          data: bytes.subarray(dataStart, dataEnd),
          uncompSize,
        };
      }

      offset = dataEnd;
    }
    return null;
  }

  function extractDocumentXml(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const entry = findZipEntry(bytes, "word/document.xml");
    if (!entry) {
      throw new Error("word/document.xml not found — file may not be a valid .docx");
    }

    let raw;
    if (entry.method === 0) {
      raw = entry.data; // stored, no compression
    } else if (entry.method === 8) {
      raw = Inflate.inflateRaw(entry.data); // DEFLATE
    } else {
      throw new Error("Unsupported ZIP compression method in .docx: " + entry.method);
    }

    return new TextDecoder("utf-8").decode(raw);
  }

  // Turn the WordprocessingML XML into plain text, preserving paragraph
  // breaks so downstream skill/section extraction still works sensibly.
  function xmlToText(xml) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) {
      throw new Error("Could not parse document.xml (unexpected DOCX structure)");
    }

    const paragraphs = doc.getElementsByTagName("w:p");
    const lines = [];
    for (const p of paragraphs) {
      const textNodes = p.getElementsByTagName("w:t");
      let line = "";
      for (const t of textNodes) line += t.textContent;
      lines.push(line);
    }
    return lines.join("\n");
  }

  async function extractText(file) {
    const arrayBuffer = await file.arrayBuffer();
    const xml = extractDocumentXml(arrayBuffer);
    const text = xmlToText(xml);
    if (!text.trim()) {
      throw new Error("No readable text found in this .docx file.");
    }
    return text;
  }

  return { extractText };
})();
