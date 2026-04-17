# Database Setup Scripts - How to Run

## Prerequisites

1. Run `db_full_migration.sql` in the Supabase SQL Editor to create extensions, tables, indexes, functions, and policies
2. Create a `.env` at repo root with:
   - `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`)
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `OPENAI_API_KEY` (for embedding-related scripts)
3. Install dependencies: `cd scripts && npm install`

## Quick Commands

### Create Admin User

```bash
cd scripts
node create-admin.js admin@example.com YourPassword123
```

### Create Categories

```bash
node create-categories.js
```

### Create Content Items

```bash
# Use admin user ID from create-admin.js output
node create-content-items.js [ADMIN_USER_ID]
```

### Run All Scripts

```bash
# Update ADMIN_USER_ID in seed-all.js first
node seed-all.js
```

### E2E RAG Test

Run an end-to-end test that inserts 5 synthetic chunks, embeds them, runs vector + hybrid searches (3 paraphrased queries), and cleans up:

```bash
cd scripts
npm run e2e:rag
# or keep inserted rows for debugging
npm run e2e:rag -- --keep
# tweak top-K and weights
npm run e2e:rag -- --k 5 --vector-weight 0.7 --text-weight 0.3
```

## Full Guide

See `../DATABASE_SETUP_COMPLETE.md` for complete instructions.

---

### Note on credentials

Scripts use environment variables from `.env`; keys are not hard-coded.
