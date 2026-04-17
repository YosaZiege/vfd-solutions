// create-users.js - Script to create admin or normal users in Supabase
// Usage: node create-users.js <email> <password> <role>
// Role can be 'admin' or 'user'

const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Get email, password, and role from command line arguments
const email = process.argv[2];
const password = process.argv[3];
const role = process.argv[4] || 'user'; // Default to 'user' if not specified

if (!email || !password) {
  console.error('Usage: node create-users.js <email> <password> [role]');
  console.error('Role is optional: "admin" or "user" (defaults to "user" if not specified)');
  process.exit(1);
}

// Validate role
if (role !== 'admin' && role !== 'user') {
  console.error('Error: Role must be either "admin" or "user"');
  process.exit(1);
}

// Load environment variables from parent .env file
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Error: Missing required environment variables');
  console.error('   Make sure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in .env file');
  process.exit(1);
}

// Initialize Supabase client with service role for admin privileges
const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_KEY
);

async function createUser() {
  try {
    console.log(`Creating ${role} user with email: ${email}`);
    
    // Step 1: Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email
      user_metadata: { role: role }
    });

    if (authError) throw authError;
    
    console.log('User created successfully in Auth system');
    
    // Step 2: Create user profile with appropriate role
    const displayName = role === 'admin' ? 'Admin User' : 'Regular User';
    
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: authData.user.id,
        email,
        full_name: displayName,
        role: role,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    
    if (profileError) throw profileError;
    
    console.log(`${role.charAt(0).toUpperCase() + role.slice(1)} profile created successfully`);
    console.log('------------------------------------');
    console.log(`${role.charAt(0).toUpperCase() + role.slice(1)} user created with the following details:`);
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log(`User ID: ${authData.user.id}`);
    console.log(`Role: ${role}`);
    console.log('------------------------------------');
    console.log('You can now login at http://localhost:3001/login');
    
  } catch (error) {
    console.error(`Error creating ${role} user:`, error.message);
  }
}

createUser();
