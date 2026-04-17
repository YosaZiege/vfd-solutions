/*
scripts/verify-db.js

Usage:
  cd scripts
  npm install (if you haven't already)
  node verify-db.js

This script uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_KEY)
from the repo root .env to connect as a service role. It performs a few checks:
  - document_chunks count
  - sample row (text and embedding) and embedding dimension
  - attempts to call match_document_chunks and hybrid_search_chunks using a real
    embedding from the table (reports errors if RPC call fails)

Notes:
  - It uses @supabase/supabase-js which is already listed in the scripts/package.json
  - The script will not print secrets; it only reports presence/absence and errors.
*/

const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error(
    "\nERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env"
  );
  console.error("Please add those to your repo .env and re-run.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
  global: { headers: { "x-verify-admin": "1" } },
});

async function main() {
  console.log("\n== Verify DB health & search functions ==\n");

  try {
    // 1) count rows in document_chunks
    const { data: rowsCount, error: errCount } = await supabase
      .from("document_chunks")
      .select("id", { count: "exact", head: false })
      .limit(1);

    if (errCount) {
      console.warn(
        "Warning: could not get document_chunks count via supabase client:",
        errCount.message || errCount
      );
    } else {
      // the count is available as rowsCount.length (when count: 'exact' supabase returns data and count)
      // supabase-js v2 puts count on the response; to be safe, query again with head:true to get count
      const { count } = await (async () => {
        const resp = await supabase
          .from("document_chunks")
          .select("id", { count: "exact", head: true });
        return resp;
      })();

      console.log(`document_chunks: approx count = ${count ?? "(unknown)"}\n`);
    }

    // 2) fetch a recent sample row including embedding
    const { data: sampleRows, error: sampleErr } = await supabase
      .from("document_chunks")
      .select(
        "id, chunk_text, page_number, chunk_index, total_chunks, has_image, has_table, content_type, created_at, embedding"
      )
      .order("created_at", { ascending: false })
      .limit(1);

    if (sampleErr) {
      console.error(
        "Error fetching sample row from document_chunks:",
        sampleErr.message || sampleErr
      );
      process.exit(1);
    }

    if (!sampleRows || sampleRows.length === 0) {
      console.log(
        "No rows found in document_chunks. Ingest may not have run yet."
      );
      process.exit(0);
    }

    const sample = sampleRows[0];
    console.log("Sample chunk (most recent):");
    console.log("  id:", sample.id);
    console.log("  page_number:", sample.page_number);
    console.log(
      "  chunk_index/total:",
      `${sample.chunk_index}/${sample.total_chunks}`
    );
    console.log(
      "  has_image/has_table:",
      `${sample.has_image}/${sample.has_table}`
    );
    console.log("  content_type:", sample.content_type);
    console.log("  created_at:", sample.created_at);
    console.log("  sample_text (first 200 chars):");
    console.log(
      "  ",
      (sample.chunk_text || "").slice(0, 200).replace(/\n/g, " ")
    );

    // 3) detect embedding shape (supabase may return vector as array or string)
    const emb = sample.embedding;
    let embDim = null;
    if (emb == null) {
      console.warn("\nEmbedding on sample row is NULL");
    } else if (Array.isArray(emb)) {
      embDim = emb.length;
      console.log("\nEmbedding returned as array, dimension =", embDim);
    } else if (typeof emb === "string") {
      // supabase sometimes returns vector as a string like "[0.1,0.2,...]"
      try {
        const parsed = JSON.parse(emb.replace(/\n/g, ""));
        if (Array.isArray(parsed)) {
          embDim = parsed.length;
          console.log(
            "\nEmbedding returned as JSON string, dimension =",
            embDim
          );
        } else {
          console.log(
            "\nEmbedding returned as string (non-JSON), sample preview:",
            emb.slice(0, 100)
          );
        }
      } catch (e) {
        // not JSON, try bracket trimming
        const m = emb.trim().match(/^\[\s*(.*)\s*\]$/s);
        if (m && m[1]) {
          const parts = m[1]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          embDim = parts.length;
          console.log(
            "\nEmbedding returned as bracketed string, inferred dimension =",
            embDim
          );
        } else {
          console.log(
            "\nEmbedding type unknown. Raw preview:",
            ("" + emb).slice(0, 200)
          );
        }
      }
    } else if (typeof emb === "object") {
      // sometimes it's an object with vector fields depending on adapter
      if (emb.value && Array.isArray(emb.value)) {
        embDim = emb.value.length;
        console.log(
          "\nEmbedding returned as object.value array, dimension =",
          embDim
        );
      } else {
        console.log(
          "\nEmbedding returned as object, preview keys:",
          Object.keys(emb)
        );
      }
    } else {
      console.log(
        "\nEmbedding type:",
        typeof emb,
        "preview:",
        String(emb).slice(0, 200)
      );
    }

    if (!embDim) {
      console.log(
        "\nNote: unable to reliably detect embedding dimension from sample row. If you declared vector(1536) in schema, expect 1536."
      );
    }

    // 4) Try invoking match_document_chunks using the sample embedding (best test)
    console.log(
      "\nAttempting to call SQL function match_document_chunks using the sample embedding..."
    );
    try {
      const rpcParams = {
        query_embedding: emb,
        match_count: 5,
        similarity_threshold: 0.0,
        content_item_filter: null,
      };

      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        "match_document_chunks",
        rpcParams
      );
      if (rpcErr) {
        console.warn(
          "RPC call to match_document_chunks failed:",
          rpcErr.message || rpcErr
        );
      } else {
        console.log(
          "match_document_chunks returned rows:",
          (rpcData && rpcData.length) || 0
        );
        if (rpcData && rpcData.length > 0) {
          console.log("  Example result (first row):");
          const r = rpcData[0];
          console.log(
            "    id:",
            r.id,
            "similarity:",
            r.similarity ?? r.similarity
          );
          console.log(
            "    chunk_text (first 120 chars):",
            (r.chunk_text || "").slice(0, 120).replace(/\n/g, " ")
          );
        }
      }
    } catch (e) {
      console.warn(
        "Error while calling match_document_chunks RPC (exception):",
        e.message || e
      );
    }

    // 5) Try hybrid_search_chunks with a short text + sample embedding
    console.log(
      '\nAttempting hybrid_search_chunks with query_text="test" and sample embedding...'
    );
    try {
      const rpcParams2 = {
        query_text: "pompe",
        query_embedding: emb,
        match_count: 5,
        vector_weight: 0.7,
        text_weight: 0.3,
      };
      const { data: hData, error: hErr } = await supabase.rpc(
        "hybrid_search_chunks",
        rpcParams2
      );
      if (hErr) {
        console.warn(
          "RPC call to hybrid_search_chunks failed:",
          hErr.message || hErr
        );
      } else {
        console.log(
          "hybrid_search_chunks returned rows:",
          (hData && hData.length) || 0
        );
        if (hData && hData.length > 0) {
          console.log("  Example result (first row):");
          const r = hData[0];
          console.log(
            "    id:",
            r.id,
            "combined_score:",
            r.combined_score ?? r.combined_score
          );
          console.log(
            "    chunk_text (first 120 chars):",
            (r.chunk_text || "").slice(0, 120).replace(/\n/g, " ")
          );
        }
      }
    } catch (e) {
      console.warn(
        "Error while calling hybrid_search_chunks RPC (exception):",
        e.message || e
      );
    }

    console.log("\n== Verify script complete ==\n");
  } catch (err) {
    console.error("Unexpected error in verify script:", err.message || err);
    process.exit(1);
  }
}

main();
