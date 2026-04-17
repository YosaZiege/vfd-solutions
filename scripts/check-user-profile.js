/**
 * Check and fix user profile in database
 * Run with: node scripts/check-user-profile.js
 */

require("dotenv").config({ path: ".env" });
const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("❌ Missing environment variables");
  console.error(
    "Required: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY"
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkAndFixProfiles() {
  console.log("🔍 Checking user profiles...\n");

  // Get all users from auth
  const {
    data: { users },
    error: usersError,
  } = await supabase.auth.admin.listUsers();

  if (usersError) {
    console.error("❌ Error fetching users:", usersError);
    return;
  }

  console.log(`📊 Found ${users.length} users in auth system\n`);

  for (const user of users) {
    console.log(`\n👤 User: ${user.email} (${user.id})`);

    // Check if profile exists
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileError && profileError.code === "PGRST116") {
      // Profile doesn't exist, create it
      console.log("   ⚠️  Profile missing - creating...");

      const { data: newProfile, error: createError } = await supabase
        .from("profiles")
        .insert({
          id: user.id,
          email: user.email,
          role: "user",
          full_name: user.user_metadata?.full_name || user.email.split("@")[0],
        })
        .select()
        .single();

      if (createError) {
        console.error("   ❌ Error creating profile:", createError.message);
      } else {
        console.log("   ✅ Profile created:", newProfile);
      }
    } else if (profileError) {
      console.error("   ❌ Error fetching profile:", profileError.message);
    } else if (profile) {
      console.log("   ✅ Profile exists:");
      console.log("      - Email:", profile.email);
      console.log("      - Role:", profile.role || "NULL (❌ NO ROLE SET!)");
      console.log("      - Full Name:", profile.full_name || "Not set");

      // Fix missing role
      if (!profile.role) {
        console.log("   🔧 Fixing missing role...");
        const { error: updateError } = await supabase
          .from("profiles")
          .update({ role: "user" })
          .eq("id", user.id);

        if (updateError) {
          console.error("   ❌ Error updating role:", updateError.message);
        } else {
          console.log('   ✅ Role set to "user"');
        }
      }
    }
  }

  console.log("\n\n📋 Summary:");
  console.log("=".repeat(50));

  // Get final profile count
  const { count, error: countError } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true });

  if (!countError) {
    console.log(`Total profiles: ${count}`);
  }

  // Check for profiles without roles
  const { data: noRoleProfiles, error: noRoleError } = await supabase
    .from("profiles")
    .select("id, email, role")
    .is("role", null);

  if (!noRoleError && noRoleProfiles) {
    if (noRoleProfiles.length > 0) {
      console.log(`\n⚠️  Profiles without roles: ${noRoleProfiles.length}`);
      noRoleProfiles.forEach((p) => {
        console.log(`   - ${p.email} (${p.id})`);
      });
    } else {
      console.log("\n✅ All profiles have roles assigned");
    }
  }

  console.log("=".repeat(50));
}

checkAndFixProfiles()
  .then(() => {
    console.log("\n✅ Check complete!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Fatal error:", error);
    process.exit(1);
  });
