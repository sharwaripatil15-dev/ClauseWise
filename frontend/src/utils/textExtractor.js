import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth";

// Configure pdfjs worker using Vite-bundled local worker (no external CDN dependency)
try {
  if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
} catch (e) {
  console.warn("Could not set pdfjs workerSrc:", e);
}

function looksLikeRawPdfSyntax(text) {
  if (!text) return false;
  const head = text.slice(0, 400);
  if (/^\s*%PDF-\d+\.\d+/i.test(head)) return true;
  if (/\b\d+\s+\d+\s+obj\b/.test(head) && /\bendobj\b|\/Type\s*\/|\/Subtype\s*\//.test(head)) return true;
  return false;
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
      if (pdfText && pdfText.trim().length > 20 && !looksLikeRawPdfSyntax(pdfText)) {
        return {
          text: pdfText.trim(),
          pageCount: 1,
          extractionMethod: "pdfjs-dist",
        };
      }
    } catch (err) {
      console.warn("PDF.js extraction failed:", err);
    }

    return {
      text: "",
      pageCount: 1,
      extractionMethod: "pdf-no-selectable-text",
    };
  }

  // 4. Never attempt raw text decoding on binary Word or image files
  if (
    fileName.endsWith(".doc") ||
    fileName.endsWith(".docx") ||
    fileName.endsWith(".png") ||
    fileName.endsWith(".jpg") ||
    fileName.endsWith(".jpeg") ||
    file.type.startsWith("image/")
  ) {
    return {
      text: "",
      pageCount: 1,
      extractionMethod: "binary-unsupported-client",
    };
  }

  // 5. Fallback only for unclassified plain-text files
  try {
    const text = await file.text();
    if (text && text.trim().length > 20 && !looksLikeRawPdfSyntax(text)) {
      const clean = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, " ").trim();
      if (clean.length > 20) {
        return { text: clean, pageCount: 1, extractionMethod: "generic-text" };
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
      let pageStr = "";
      for (const item of textContent.items) {
        if (typeof item.str !== "string") continue;
        if (item.str.length > 0) {
          pageStr += item.str;
        }
        pageStr += item.hasEOL ? "\n" : " ";
      }
      const cleaned = pageStr.replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
      if (cleaned.length > 0) {
        pageTexts.push(cleaned);
      }
    } catch (pageErr) {
      console.warn(`Error reading page ${i}:`, pageErr);
    }
  }

  return pageTexts.join("\n\n");
}

function readAsTextFallback(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result || "");
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
}
