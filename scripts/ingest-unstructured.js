// ingest-unstructured.fixed.js
// Corrected and improved version of your ingest-unstructured.js
// - Uses `pdf-lib` to split the PDF into real PDF chunks (instead of creating .txt files)
// - Uploads actual PDF chunks to Unstructured API
// - Fixes pdfjs infinite recursion bug (we remove pdfjs entirely)
// - Fixes OpenAI embeddings return mapping
// - Adds batching for Supabase inserts and better error handling/logging
// - Requires: npm install pdf-lib axios form-data @supabase/supabase-js openai dotenv

const path = require("path");
const fs = require("fs");
const { createClient } = require("@supabase/supabase-js");
const OpenAI = require("openai");
const axios = require("axios");
const FormData = require("form-data");
const { PDFDocument } = require("pdf-lib");

require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const UNSTRUCTURED_API_KEY = process.env.UNSTRUCTURED_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const UNSTRUCTURED_TIMEOUT_MS = process.env.UNSTRUCTURED_TIMEOUT_MS
  ? Number(process.env.UNSTRUCTURED_TIMEOUT_MS)
  : 300000;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error(
    "Missing Supabase env. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"
  );
  process.exit(1);
}
if (!UNSTRUCTURED_API_KEY) {
  console.error("Missing UNSTRUCTURED_API_KEY");
  process.exit(1);
}
if (!OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Read PDF, return page count using pdf-lib
 */
async function getPdfPageCount(pdfPath) {
  const raw = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(raw);
  return pdfDoc.getPageCount();
}

/**
 * Create a PDF file that contains only pages [startPage..endPage] (1-indexed)
 * Returns the path to the created chunk PDF
 */
async function createPdfChunkFile(pdfPath, chunkIdx, startPage, endPage) {
  const basename = path.basename(pdfPath, path.extname(pdfPath));
  const chunkFileName = `${basename}_chunk_${
    chunkIdx + 1
  }_p${startPage}-${endPage}.pdf`;
  const tempDir = path.join(path.dirname(pdfPath), "chunks");

  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const raw = fs.readFileSync(pdfPath);
  const srcPdf = await PDFDocument.load(raw);
  const outPdf = await PDFDocument.create();

  // pdf-lib pages are zero-indexed internally, but our API uses 1-indexed
  const zeroBasedStart = startPage - 1;
  const zeroBasedEnd = Math.min(endPage - 1, srcPdf.getPageCount() - 1);
  const pagesToCopy = [];
  for (let i = zeroBasedStart; i <= zeroBasedEnd; i++) pagesToCopy.push(i);

  const copiedPages = await outPdf.copyPages(srcPdf, pagesToCopy);
  for (const p of copiedPages) outPdf.addPage(p);

  const chunkBytes = await outPdf.save();
  const chunkFilePath = path.join(tempDir, chunkFileName);
  fs.writeFileSync(chunkFilePath, Buffer.from(chunkBytes));

  return { chunkFilePath };
}

/**
 * Upload a PDF chunk file to Unstructured and return its parsed elements
 */
async function processPdfChunkWithUnstructured(chunkFilePath, strategyArg) {
  const stat = fs.statSync(chunkFilePath);
  console.log(
    `  📤 Uploading chunk: ${path.basename(chunkFilePath)} (${(
      stat.size / 1024
    ).toFixed(2)}KB)`
  );

  const form = new FormData();
  form.append("files", fs.createReadStream(chunkFilePath), {
    filename: path.basename(chunkFilePath),
    contentType: "application/pdf",
    knownLength: stat.size,
  });

  // Pass strategy and options as form fields (safer than query params for POST file endpoints)
  const strategy = strategyArg || process.env.UNSTRUCTURED_STRATEGY || "hi_res";
  form.append("strategy", strategy);
  form.append("skip_intra_page_tables", "false");
  // Example: if API expects JSON body parameters, adapt accordingly. Here we append simple fields.

  const url = "https://api.unstructuredapp.io/general/v0/general";

  const axiosConfig = {
    headers: {
      "unstructured-api-key": UNSTRUCTURED_API_KEY,
      ...form.getHeaders(),
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    timeout: UNSTRUCTURED_TIMEOUT_MS,
  };

  const maxAttempts = 3;
  let lastErr;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      console.log(`    ⏳ Attempt ${attempt}/${maxAttempts}...`);
      const resp = await axios.post(url, form, axiosConfig);
      const data = resp.data;
      const arr = Array.isArray(data)
        ? data
        : data && Array.isArray(data.elements)
        ? data.elements
        : [];

      const out = [];
      for (const e of arr) {
        const pageNumber = e?.metadata?.page_number || 1;
        if (
          e?.type === "NarrativeText" ||
          e?.type === "Title" ||
          e?.type === "ListItem"
        ) {
          out.push({ type: "text", content: e?.text || "", pageNumber });
        } else if (e?.type === "Image") {
          out.push({
            type: "image",
            content: e?.text || "Technical image/diagram",
            pageNumber,
          });
        } else if (e?.type === "Table") {
          out.push({ type: "table", content: e?.text || "Table", pageNumber });
        }
      }

      console.log(`    ✅ Success! Extracted ${out.length} elements`);
      return out;
    } catch (err) {
      lastErr = err;

      if (err.response) {
        const body =
          typeof err.response.data === "string"
            ? err.response.data
            : JSON.stringify(err.response.data);
        console.warn(
          `    ❌ API Error ${err.response.status}: ${body.slice(0, 1000)}`
        );
      } else {
        console.warn(`    ❌ Error: ${err.message}`);
      }

      if (attempt < maxAttempts) {
        const backoff = Math.min(10000, attempt * 1500);
        console.log(`    ⏳ Retrying in ${backoff}ms...`);
        await sleep(backoff);
      }
    }
  }

  if (lastErr) {
    throw new Error(
      `Failed to process chunk after ${maxAttempts} attempts: ${lastErr.message}`
    );
  }
}

/**
 * Split PDF into chunks (real PDF files) and process each with Unstructured
 */
async function splitAndProcessPdf(
  pdfPath,
  pagesPerChunk = 25,
  strategy = "hi_res"
) {
  console.log("\n📚 PHASE 1: Splitting PDF into chunks...\n");

  const pageCount = await getPdfPageCount(pdfPath);
  console.log(`📄 Total pages: ${pageCount}`);

  const chunkCount = Math.ceil(pageCount / pagesPerChunk);
  console.log(
    `📊 Creating ${chunkCount} chunks (${pagesPerChunk} pages each)\n`
  );

  const allElements = [];
  const chunkInfo = [];

  for (let chunkIdx = 0; chunkIdx < chunkCount; chunkIdx++) {
    const startPage = chunkIdx * pagesPerChunk + 1;
    const endPage = Math.min((chunkIdx + 1) * pagesPerChunk, pageCount);

    console.log(
      `🔄 CHUNK ${chunkIdx + 1}/${chunkCount} (pages ${startPage}-${endPage})`
    );
    console.log("─".repeat(50));

    try {
      const { chunkFilePath } = await createPdfChunkFile(
        pdfPath,
        chunkIdx,
        startPage,
        endPage
      );

      const elements = await processPdfChunkWithUnstructured(
        chunkFilePath,
        strategy
      );

      // Adjust page numbers to be absolute within the original PDF
      // Note: Unstructured may return page_number relative to chunk — if so, you may need to offset
      // For now we assume it returns absolute page numbers, but if it returns 1..n for chunk pages,
      // you can uncomment the block below to offset them by startPage-1.
      if (elements && elements.length) {
        // If page numbers seem small, offset them to original PDF
        const minPg = Math.min(
          ...elements.map((e) => e.pageNumber || Number.MAX_SAFE_INTEGER)
        );
        if (minPg === 1 && startPage > 1) {
          for (const e of elements) {
            e.pageNumber = (e.pageNumber || 1) + startPage - 1;
          }
        }
      }

      allElements.push(...elements);
      chunkInfo.push({
        chunkIdx,
        startPage,
        endPage,
        elementCount: elements.length,
        filePath: chunkFilePath,
      });

      console.log(`  📈 Total elements so far: ${allElements.length}`);

      if (chunkIdx < chunkCount - 1) {
        await sleep(1000);
      }
    } catch (err) {
      console.error(`  ❌ Error processing chunk: ${err.message}`);
      throw err;
    }
  }

  console.log("\n✅ PHASE 1 COMPLETE");
  console.log(`   Total elements extracted: ${allElements.length}`);
  console.log(`   From ${chunkCount} chunks\n`);

  return { allElements, chunkInfo };
}

/**
 * Create semantic chunks from mixed elements — same logic as before
 */
function chunkMixedContent(elements, chunkSize = 1000, contextWindow = 200) {
  const chunks = [];
  let words = [];
  let currentPage = 1;
  let hasImage = false;
  let hasTable = false;

  for (const el of elements) {
    currentPage = el.pageNumber;
    if (el.type === "image" || el.type === "table") {
      if (words.length) {
        chunks.push({
          text: words.join(" "),
          pageNumber: currentPage,
          hasImage,
          hasTable,
          contentType: hasImage || hasTable ? "text-with-image" : "text-only",
        });
        words = [];
        hasImage = false;
        hasTable = false;
      }
      chunks.push({
        text: `[${el.type.toUpperCase()}] ${el.content}`,
        pageNumber: currentPage,
        hasImage: el.type === "image",
        hasTable: el.type === "table",
        contentType: "image-description",
      });
      continue;
    }
    if (el.type === "text") {
      const w = (el.content || "").split(/\s+/).filter(Boolean);
      words.push(...w);
      const estTokens = Math.ceil(words.length * 1.3);
      if (estTokens >= chunkSize && words.length) {
        chunks.push({
          text: words.join(" "),
          pageNumber: currentPage,
          hasImage,
          hasTable,
          contentType: hasImage || hasTable ? "text-with-image" : "text-only",
        });
        const keep = Math.ceil(contextWindow / 1.3);
        words = words.slice(-keep);
        hasImage = false;
        hasTable = false;
      }
    }
  }
  if (words.length) {
    chunks.push({
      text: words.join(" "),
      pageNumber: currentPage,
      hasImage,
      hasTable,
      contentType: hasImage || hasTable ? "text-with-image" : "text-only",
    });
  }

  const total = chunks.length;
  return chunks.map((c, i) => ({
    text: c.text,
    pageNumber: c.pageNumber,
    chunkIndex: i,
    totalChunks: total,
    hasImage: c.hasImage,
    hasTable: c.hasTable,
    contentType: c.contentType || "text-only",
  }));
}

/**
 * Generate embeddings for list of texts using OpenAI in batches
 */
async function embedTexts(texts) {
  if (!texts || texts.length === 0) return [];

  // OpenAI client returns { data: [ {embedding: [...]}, ... ] }
  const resp = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts,
  });
  return resp.data.map((d) => d.embedding);
}

/**
 * Insert chunks into Supabase in batches (to avoid payload limit)
 */
async function upsertChunks(contentItemId, chunks, embeddings, batchSize = 50) {
  if (chunks.length !== embeddings.length)
    throw new Error("Chunks and embeddings length mismatch");

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchEmb = embeddings.slice(i, i + batchSize);
    const rows = batch.map((c, idx) => ({
      content_item_id: contentItemId || null,
      chunk_text: c.text,
      embedding: batchEmb[idx],
      page_number: c.pageNumber,
      section_title: null,
      chunk_index: c.chunkIndex,
      total_chunks: c.totalChunks,
      has_image: !!c.hasImage,
      has_table: !!c.hasTable,
      content_type: c.contentType || "text-only",
    }));

    const { error } = await supabase.from("document_chunks").insert(rows);
    if (error) throw error;
  }
}

function parseArgs(argv) {
  const args = { pagesPerChunk: 25, fast: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--pages-per-chunk" && argv[i + 1]) {
      args.pagesPerChunk = parseInt(argv[i + 1], 10);
    }
    if (argv[i] === "--fast") {
      args.fast = true;
    }
  }
  return args;
}

async function main() {
  console.log("\n" + "=".repeat(60));
  console.log("  PDF SPLIT → PROCESS → EMBED → STORE");
  console.log("=".repeat(60));

  const pdfPath = process.argv[2];
  const args = parseArgs(process.argv.slice(3));

  if (!pdfPath) {
    console.error(
      "\nUsage: node scripts/ingest-unstructured.fixed.js <pdfPath> [--pages-per-chunk N] [--fast]"
    );
    process.exit(1);
  }

  if (!fs.existsSync(pdfPath)) {
    console.error(`\n❌ File not found: ${pdfPath}`);
    process.exit(1);
  }

  console.log(`\n📄 PDF: ${pdfPath}`);
  console.log(`📊 Pages per chunk: ${args.pagesPerChunk}`);
  console.log(`⚡ Strategy: ${args.fast ? "fast" : "hi_res"}`);

  try {
    const { allElements, chunkInfo } = await splitAndProcessPdf(
      pdfPath,
      args.pagesPerChunk,
      args.fast ? "fast" : "hi_res"
    );

    console.log("📝 PHASE 2: Creating semantic chunks...\n");
    const semanticChunks = chunkMixedContent(allElements);
    console.log(`✅ Created ${semanticChunks.length} semantic chunks\n`);

    console.log("🧠 PHASE 3: Generating embeddings...\n");
    const embeddings = [];
    const batchSize = 50;

    for (let i = 0; i < semanticChunks.length; i += batchSize) {
      const batchNum = Math.floor(i / batchSize) + 1;
      const totalBatches = Math.ceil(semanticChunks.length / batchSize);
      const batch = semanticChunks.slice(i, i + batchSize).map((c) => c.text);

      console.log(
        `  Batch ${batchNum}/${totalBatches} (${batch.length} chunks)...`
      );
      const embs = await embedTexts(batch);
      embeddings.push(...embs);

      if (i + batchSize < semanticChunks.length) await sleep(500);
    }

    console.log(`✅ Generated ${embeddings.length} embeddings\n`);

    console.log("💾 PHASE 4: Storing in Supabase...\n");
    await upsertChunks(null, semanticChunks, embeddings);
    console.log(`✅ Stored ${semanticChunks.length} chunks in database\n`);

    console.log("=".repeat(60));
    console.log("✅ SUCCESS!");
    console.log("=".repeat(60));
    console.log("\nSummary:");
    console.log(`   PDF chunks created: ${chunkInfo.length}`);
    console.log(`   Total elements extracted: ${allElements.length}`);
    console.log(`   Semantic chunks created: ${semanticChunks.length}`);
    console.log(`   Embeddings generated: ${embeddings.length}`);
    console.log(`   Stored in database: ${semanticChunks.length} chunks\n`);
  } catch (err) {
    console.error("\n❌ ERROR:");
    console.error(err);
    process.exit(1);
  }
}

main();
