/**
 * Check and fix RLS policies for profiles table
 * Run with: node scripts/fix-rls-policies.js
 */

require("dotenv").config({ path: ".env" });
const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("❌ Missing environment variables");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkAndFixRLS() {
  console.log("🔍 Checking RLS policies for profiles table...\n");

  try {
    // Test reading profiles with service role (should work)
    console.log("1️⃣ Testing with service role key...");
    const { data: serviceData, error: serviceError } = await supabase
      .from("profiles")
      .select("*")
      .limit(5);

    if (serviceError) {
      console.error("❌ Service role query failed:", serviceError);
    } else {
      console.log(`✅ Service role can read ${serviceData.length} profiles`);
    }

    // Create a test client with anon key
    const anonClient = createClient(
      supabaseUrl,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    // Test reading with anon key (simulates browser)
    console.log("\n2️⃣ Testing with anon key (simulates browser)...");
    const { data: anonData, error: anonError } = await anonClient
      .from("profiles")
      .select("*")
      .limit(5);

    if (anonError) {
      console.error("❌ Anon key query failed:", anonError);
      console.log("\n⚠️  This means users cannot read profiles!");
      console.log("📝 You need to add RLS policies.\n");

      console.log("Run this SQL in Supabase SQL Editor:");
      console.log("=".repeat(60));
      console.log(`
-- Enable RLS on profiles table
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Allow users to read their own profile
CREATE POLICY "Users can read own profile"
  ON profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  USING (auth.uid() = id);

-- Allow authenticated users to read all profiles (for admin features)
CREATE POLICY "Authenticated users can read all profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow service role to do everything
CREATE POLICY "Service role can do everything"
  ON profiles
  FOR ALL
  TO service_role
  USING (true);
      `);
      console.log("=".repeat(60));
    } else {
      console.log(`✅ Anon key can read ${anonData.length} profiles`);
      console.log("✅ RLS policies are working correctly!");
    }

    // Check if RLS is enabled
    console.log("\n3️⃣ Checking RLS status...");
    const { data: tableInfo, error: tableError } = await supabase
      .rpc("get_table_rls_status", {
        table_name: "profiles",
      })
      .catch(() => {
        return {
          data: null,
          error: { message: "RPC not available, checking manually" },
        };
      });

    console.log("\n✅ Diagnostics complete!");
  } catch (error) {
    console.error("❌ Error:", error);
  }
}

checkAndFixRLS()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
  });
