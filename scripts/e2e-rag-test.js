/* eslint-disable */
/*
End-to-end RAG test

What it does:
- Inserts 5 short synthetic chunks into public.document_chunks
- Generates OpenAI embeddings for the inserted texts (text-embedding-3-small, dim=1536)
- Runs 3 searches using paraphrased queries:
   1) Vector-only: match_document_chunks
   2) Hybrid: hybrid_search_chunks (text + embedding)
- Prints top results and highlights whether expected inserted chunks appear in top ranks
- Cleans up (deletes inserted rows) unless you pass --keep

Usage:
  cd scripts
  npm install
  node e2e-rag-test.js [--keep]

Requirements in .env at repo root:
  SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_KEY)
  OPENAI_API_KEY
*/

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { createClient } = require("@supabase/supabase-js");
const OpenAI = require("openai");

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error(
    "ERROR: Missing SUPABASE_URL or service key (SUPABASE_SERVICE_ROLE_KEY) in .env"
  );
  process.exit(1);
}
if (!OPENAI_API_KEY) {
  console.error("ERROR: Missing OPENAI_API_KEY in .env");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

function parseArgs(argv) {
  const args = { keep: false, k: 5, vectorWeight: 0.7, textWeight: 0.3 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--keep") args.keep = true;
    if (a === "--k" && argv[i + 1]) args.k = parseInt(argv[++i], 10) || args.k;
    if (a === "--vector-weight" && argv[i + 1])
      args.vectorWeight = parseFloat(argv[++i]) || args.vectorWeight;
    if (a === "--text-weight" && argv[i + 1])
      args.textWeight = parseFloat(argv[++i]) || args.textWeight;
  }
  return args;
}

async function embedTexts(texts) {
  const resp = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: texts,
  });
  return resp.data.map((d) => d.embedding);
}

async function insertChunks(chunks, embeddings) {
  const rows = chunks.map((c, i) => ({
    content_item_id: null,
    chunk_text: c.text,
    embedding: embeddings[i],
    page_number: c.page ?? 1,
    section_title: c.section ?? "E2E Test",
    chunk_index: i,
    total_chunks: chunks.length,
    has_image: false,
    has_table: false,
    content_type: "text-only",
  }));
  const { data, error } = await supabase
    .from("document_chunks")
    .insert(rows)
    .select("id, chunk_text");
  if (error) throw error;
  return data.map((r) => r.id);
}

async function deleteChunks(ids) {
  if (!ids || !ids.length) return;
  const { error } = await supabase
    .from("document_chunks")
    .delete()
    .in("id", ids);
  if (error) throw error;
}

function prettyTop(results, k = 3) {
  return (results || []).slice(0, k).map((r, idx) => ({
    rank: idx + 1,
    id: r.id,
    similarity: r.similarity ?? undefined,
    text_score: r.text_score ?? undefined,
    combined_score: r.combined_score ?? undefined,
    preview: (r.chunk_text || "").slice(0, 100).replace(/\n/g, " "),
  }));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const runId = Math.random().toString(36).slice(2, 8);
  console.log(`\n=== E2E RAG Test (run ${runId}) ===\n`);

  // 5 base chunks (short, domain-ish wording)
  const baseChunks = [
    {
      key: "accel_ramp",
      text: "Motor acceleration ramp shape and behavior during start and stop.",
    },
    {
      key: "joystick_hysteresis",
      text: "Joystick hysteresis configuration and its effect on speed control.",
    },
    {
      key: "dc_braking",
      text: "DC braking mode configuration and stopping method behavior.",
    },
    {
      key: "command_source",
      text: "Selecting the command source: panel, terminal block, or fieldbus.",
    },
    {
      key: "constant_speeds",
      text: "Configuring constant speeds and internal reference selection.",
    },
  ];

  // Paraphrased queries (3 tests)
  const tests = [
    {
      label: "accel_ramp paraphrase",
      text: "How the motor ramps up and down: the acceleration/deceleration profile.",
      expectKey: "accel_ramp",
    },
    {
      label: "joystick hysteresis paraphrase",
      text: "Settings for joystick deadband and its impact on frequency control.",
      expectKey: "joystick_hysteresis",
    },
    {
      label: "command source paraphrase",
      text: "Choosing where commands come from: operator panel vs IO vs fieldbus.",
      expectKey: "command_source",
    },
  ];

  let insertedIds = [];
  const summary = [];
  try {
    // 1) Embed and insert base chunks
    console.log("Embedding base chunks...");
    const baseEmb = await embedTexts(baseChunks.map((c) => c.text));
    console.log("Inserting base chunks into document_chunks...");
    insertedIds = await insertChunks(baseChunks, baseEmb);
    // Map keys to IDs (not used further, kept for clarity if needed)
    // const idByKey = Object.fromEntries(baseChunks.map((c, i) => [c.key, insertedIds[i]]));
    console.log(`Inserted ${insertedIds.length} rows.`);

    // 2) Run tests
    for (const t of tests) {
      console.log(`\n-- Test: ${t.label} --`);
      const [qEmb] = await embedTexts([t.text]);

      // Vector-only search
      const { data: mData, error: mErr } = await supabase.rpc(
        "match_document_chunks",
        {
          query_embedding: qEmb,
          match_count: args.k,
          similarity_threshold: 0.0,
          content_item_filter: null,
        }
      );
      if (mErr) {
        console.warn("match_document_chunks error:", mErr.message || mErr);
      } else {
        const top = prettyTop(mData, args.k);
        console.log("match_document_chunks top 5:", top);
        const hit = top.find((r) => insertedIds.includes(r.id));
        const rank = hit ? hit.rank : null;
        console.log(
          "vector-only contains expected?",
          !!hit,
          hit ? `hit_id=${hit.id} rank=${rank}` : ""
        );
        summary.push({ label: t.label, mode: "vector", pass: !!hit, rank });
      }

      // Hybrid search (text + embedding)
      const { data: hData, error: hErr } = await supabase.rpc(
        "hybrid_search_chunks",
        {
          query_text: t.text,
          query_embedding: qEmb,
          match_count: args.k,
          vector_weight: args.vectorWeight,
          text_weight: args.textWeight,
        }
      );
      if (hErr) {
        console.warn("hybrid_search_chunks error:", hErr.message || hErr);
      } else {
        const topH = prettyTop(hData, args.k);
        console.log("hybrid_search_chunks top", args.k, ":", topH);
        const hitH = topH.find((r) => insertedIds.includes(r.id));
        const rankH = hitH ? hitH.rank : null;
        console.log(
          "hybrid contains expected?",
          !!hitH,
          hitH ? `hit_id=${hitH.id} rank=${rankH}` : ""
        );
        summary.push({
          label: t.label,
          mode: "hybrid",
          pass: !!hitH,
          rank: rankH,
        });
      }
    }
  } catch (e) {
    console.error("\nE2E test error:", e.message || e);
  } finally {
    // Print summary and set exit code on failure
    if (summary.length) {
      const anyFail = summary.some((s) => !s.pass);
      console.log("\n=== Summary ===");
      for (const s of summary) {
        console.log(
          `- ${s.label} [${s.mode}] -> ${s.pass ? "PASS" : "FAIL"}${
            s.rank ? ` (rank ${s.rank})` : ""
          }`
        );
      }
      if (anyFail) {
        console.log("Overall: FAIL");
        process.exitCode = 1;
      } else {
        console.log("Overall: PASS");
      }
    }

    if (!args.keep && insertedIds.length) {
      console.log("\nCleaning up inserted rows...");
      try {
        await deleteChunks(insertedIds);
        console.log("Cleanup done.");
      } catch (e) {
        console.warn("Cleanup failed:", e.message || e);
      }
    } else if (args.keep) {
      console.log(
        "\n--keep specified: leaving inserted rows in document_chunks"
      );
    }
    console.log(`\n=== E2E RAG Test (run ${runId}) complete ===\n`);
  }
}

main();
