import * as pdfjsLib from "pdfjs-dist";
import mammoth from "mammoth";

// Configure pdfjs worker safely
try {
  if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    // Use bundled cdn worker matching the installed version or reliable fallback
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || "4.10.38"}/pdf.worker.min.mjs`;
  }
} catch (e) {
  console.warn("Could not set pdfjs workerSrc:", e);
}

/**
 * Extracts plain text from any uploaded File object (.pdf, .docx, .txt, .md, etc.)
 * @param {File} file
 * @returns {Promise<{ text: string, pageCount: number, extractionMethod: string }>}
 */
export async function extractTextFromFile(file) {
  const fileName = (file.name || "").toLowerCase();

  // 1. Plain text, markdown, json, csv
  if (
    fileName.endsWith(".txt") ||
    fileName.endsWith(".md") ||
    fileName.endsWith(".text") ||
    fileName.endsWith(".json") ||
    fileName.endsWith(".csv") ||
    fileName.endsWith(".log") ||
    fileName.endsWith(".rtf") ||
    file.type === "text/plain" ||
    file.type === "text/markdown"
  ) {
    try {
      const text = await file.text();
      return { text: text.trim(), pageCount: 1, extractionMethod: "text-read" };
    } catch (err) {
      console.warn("Direct file.text() failed, trying FileReader:", err);
      const text = await readAsTextFallback(file);
      return { text: text.trim(), pageCount: 1, extractionMethod: "filereader-text" };
    }
  }

  // 2. Word documents (.docx)
  if (fileName.endsWith(".docx") || file.type.includes("wordprocessingml")) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      const text = (result.value || "").trim();
      if (text.length > 20) {
        return { text, pageCount: 1, extractionMethod: "mammoth-docx" };
      }
    } catch (err) {
      console.warn("Mammoth docx extraction error:", err);
    }
  }

  // 3. PDF documents (.pdf)
  if (fileName.endsWith(".pdf") || file.type.includes("pdf")) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfText = await extractPdfWithPdfjs(arrayBuffer);
      if (pdfText && pdfText.trim().length > 30) {
        return {
          text: pdfText.trim(),
          pageCount: 1,
          extractionMethod: "pdfjs-dist",
        };
      }
    } catch (err) {
      console.warn("PDF.js extraction failed, falling back to stream scan:", err);
    }

    // PDF fallback stream scan
    try {
      const arrayBuffer = await file.arrayBuffer();
      const fallbackText = extractPdfRawStreamFallback(arrayBuffer);
      if (fallbackText && fallbackText.trim().length > 30) {
        return {
          text: fallbackText.trim(),
          pageCount: 1,
          extractionMethod: "pdf-stream-fallback",
        };
      }
    } catch (err) {
      console.warn("PDF stream fallback failed:", err);
    }
  }

  // 4. Fallback for other files (e.g. .doc, .rtf, or unclassified files)
  try {
    const text = await file.text();
    if (text && text.trim().length > 20) {
      // Clean non-printable binary characters
      const clean = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, " ").replace(/\s+/g, " ");
      if (clean.length > 30) {
        return { text: clean.trim(), pageCount: 1, extractionMethod: "generic-text" };
      }
    }
  } catch (err) {
    console.warn("Generic text extraction failed:", err);
  }

  return {
    text: "",
    pageCount: 1,
    extractionMethod: "failed",
  };
}

async function extractPdfWithPdfjs(arrayBuffer) {
  const uint8 = new Uint8Array(arrayBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data: uint8,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdf = await loadingTask.promise;
  const numPages = Math.min(pdf.numPages, 40); // Cap at 40 pages for speed
  const pageTexts = [];

  for (let i = 1; i <= numPages; i++) {
    try {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => (typeof item.str === "string" ? item.str : ""))
        .filter(Boolean);

      if (strings.length > 0) {
        pageTexts.push(strings.join(" "));
      }
    } catch (pageErr) {
      console.warn(`Error reading page ${i}:`, pageErr);
    }
  }

  return pageTexts.join("\n\n");
}

function extractPdfRawStreamFallback(arrayBuffer) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    let str = "";
    // Build an ASCII string from printable characters
    const len = Math.min(bytes.length, 500000); // 500KB scan cap
    for (let i = 0; i < len; i++) {
      const b = bytes[i];
      if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
        str += String.fromCharCode(b);
      } else if (str.length > 0 && str[str.length - 1] !== " ") {
        str += " ";
      }
    }

    // Try finding literal text within parenthesis (Tj or TJ operators)
    const matches = str.match(/\(([^)]{3,})\)\s*(?:Tj|'|")/g) || [];
    if (matches.length > 3) {
      return matches
        .map((m) => m.replace(/^[\s(]+|[)\s'"]+$/g, ""))
        .filter((w) => w.length > 2 && !w.includes("\\"))
        .join(" ");
    }

    // Fallback: extract continuous natural language word sequences
    const words = str.match(/[A-Za-z0-9,.;:!?'"()\-]{3,}/g) || [];
    const legalWords = words.filter(
      (w) =>
        !w.startsWith("obj") &&
        !w.startsWith("endobj") &&
        !w.startsWith("stream") &&
        !w.startsWith("xref") &&
        !w.startsWith("Font") &&
        !w.startsWith("MediaBox")
    );

    return legalWords.slice(0, 800).join(" ");
  } catch {
    return "";
  }
}

function readAsTextFallback(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result || "");
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
}
