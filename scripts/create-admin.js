// create-admin.js - Script to create an admin user in Supabase
// Usage: node create-admin.js <email> <password>

const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Get email and password from command line arguments
const email = process.argv[2];
const password = process.argv[3];

if (!email || !password) {
  console.error('[CreateAdmin] Usage: node create-admin.js <email> <password>');
  process.exit(1);
}

// Load environment variables from parent .env file
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('[CreateAdmin] Error: Missing required environment variables');
  console.error('[CreateAdmin] Make sure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in .env file');
  process.exit(1);
}

// Initialize Supabase client with service role for admin privileges
const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_KEY
);

async function createAdminUser() {
  try {
    console.log(`[CreateAdmin] Creating admin user with email: ${email}`);
    
    // Step 1: Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email
      user_metadata: { role: 'admin' }
    });

    if (authError) throw authError;
    
    console.log('[CreateAdmin] User created successfully in Auth system');
    
    // Step 2: Create profile with admin role
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: authData.user.id,
        email,
        full_name: 'Admin User',
        role: 'admin',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    
    if (profileError) throw profileError;
    
    console.log('[CreateAdmin] Admin profile created successfully');
    console.log('------------------------------------');
    console.log('Admin user created with the following details:');
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log(`User ID: ${authData.user.id}`);
    console.log('------------------------------------');
    console.log('You can now login at http://localhost:3001/login');
    
  } catch (error) {
    console.error('Error creating admin user:', error.message);
  }
}

createAdminUser();
