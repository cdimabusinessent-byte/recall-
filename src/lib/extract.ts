import "server-only";

export type Extracted = {
  kind: string;
  text: string;
  warnings: string[];
};

const MAX_CHARS = 600_000;

function clean(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CHARS);
}

function decodeText(buffer: ArrayBuffer) {
  return new TextDecoder("utf-8", { fatal: false }).decode(buffer);
}

function stripRtf(raw: string) {
  return raw
    .replace(/\\'([0-9a-f]{2})/gi, " ")
    .replace(/\{\\\*?[^{}]*\}/g, " ")
    .replace(/\\[a-z]+-?\d* ?/gi, " ")
    .replace(/[{}]/g, " ");
}

export function chunkText(text: string, size = 1200) {
  const paragraphs = clean(text)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";
  for (const paragraph of paragraphs) {
    if ((current + "\n\n" + paragraph).length > size && current.length > 0) {
      chunks.push(current);
      current = paragraph;
    } else {
      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }
  }
  if (current) chunks.push(current);
  if (chunks.length === 0) {
    const flat = clean(text);
    for (let i = 0; i < flat.length; i += size) chunks.push(flat.slice(i, i + size));
  }
  return chunks.filter((c) => c.trim().length > 0);
}

export async function extractFile(file: File): Promise<Extracted> {
  const name = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();
  const warnings: string[] = [];

  try {
    if (name.endsWith(".pdf") || file.type === "application/pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: true });
      const text = clean(Array.isArray(result.text) ? result.text.join("\n\n") : result.text);
      if (text.replace(/\s/g, "").length < 40) {
        warnings.push("This PDF has almost no selectable text. It is probably a scan. OCR is not enabled in this local build.");
      }
      return { kind: "pdf", text, warnings };
    }

    if (name.endsWith(".docx") || file.type.includes("wordprocessingml")) {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
      return { kind: "docx", text: clean(result.value), warnings };
    }

    if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
      if (name.endsWith(".csv")) {
        return { kind: "csv", text: clean(decodeText(buffer)), warnings };
      }
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(buffer, { type: "array" });
      const parts: string[] = [];
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        parts.push(`## ${sheetName}\n${XLSX.utils.sheet_to_csv(sheet)}`);
      }
      return { kind: "sheet", text: clean(parts.join("\n\n")), warnings };
    }

    if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".markdown")) {
      return { kind: name.endsWith(".md") || name.endsWith(".markdown") ? "markdown" : "text", text: clean(decodeText(buffer)), warnings };
    }

    if (name.endsWith(".rtf")) {
      return { kind: "rtf", text: clean(stripRtf(decodeText(buffer))), warnings };
    }

    if (name.endsWith(".pptx") || name.endsWith(".ppt")) {
      return {
        kind: "slides",
        text: "",
        warnings: ["PowerPoint files cannot be read in this build. Export the slides to PDF and upload the PDF."],
      };
    }

    if (name.endsWith(".doc")) {
      return {
        kind: "doc",
        text: "",
        warnings: ["Old .doc files are not supported. Save the file as .docx or PDF and upload it again."],
      };
    }

    if (/\.(png|jpe?g|webp|gif|heic|bmp)$/.test(name)) {
      return {
        kind: "image",
        text: "",
        warnings: ["Image OCR is not enabled in this build. Add an OCR service key to enable it, or paste the text of the page."],
      };
    }

    if (/\.(mp3|wav|m4a|ogg|mp4|mov|webm|mkv)$/.test(name)) {
      return {
        kind: "media",
        text: "",
        warnings: ["Audio and video transcription is not enabled in this build. Paste a transcript, or upload a transcript file."],
      };
    }

    // Last resort: treat unknown text-like files as plain text.
    const asText = decodeText(buffer);
    if (/[\u0000-\u0008\u000e-\u001f]/.test(asText.slice(0, 500))) {
      return { kind: "unknown", text: "", warnings: [`The file type "${file.name}" is not supported.`] };
    }
    return { kind: "text", text: clean(asText), warnings };
  } catch (error) {
    return {
      kind: "error",
      text: "",
      warnings: [`Could not read ${file.name}: ${error instanceof Error ? error.message : "unknown error"}`],
    };
  }
}

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function extractUrl(rawUrl: string): Promise<Extracted> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { kind: "url", text: "", warnings: ["That is not a valid URL."] };
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    return { kind: "url", text: "", warnings: ["Only http and https links are supported."] };
  }
  if (/youtube\.com|youtu\.be/i.test(url.hostname)) {
    return {
      kind: "video",
      text: "",
      warnings: [
        "YouTube import needs a transcript service. In this build, open the video, copy the transcript, and paste it as text instead.",
      ],
    };
  }

  try {
    const response = await fetch(url.toString(), {
      headers: { "User-Agent": "RecallStudyBot/1.0 (+learning app)" },
      signal: AbortSignal.timeout(20_000),
      redirect: "follow",
    });
    if (!response.ok) {
      return { kind: "url", text: "", warnings: [`The page returned status ${response.status}.`] };
    }
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text") && !type.includes("html")) {
      return { kind: "url", text: "", warnings: [`The link is ${type || "an unknown type"}, not a web page.`] };
    }
    const html = await response.text();
    const text = clean(htmlToText(html));
    if (text.replace(/\s/g, "").length < 200) {
      return { kind: "url", text, warnings: ["Very little text was found. The page may need JavaScript to load."] };
    }
    return { kind: "url", text, warnings: [] };
  } catch (error) {
    return {
      kind: "url",
      text: "",
      warnings: [`Could not open the link: ${error instanceof Error ? error.message : "unknown error"}`],
    };
  }
}
