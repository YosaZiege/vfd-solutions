import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: Request) {
  if (DEV_MODE) {
    const { email, full_name, role } = await request.json();
    return NextResponse.json({
      success: true,
      message: 'User created (demo mode)',
      user: { id: `demo-${Date.now()}`, email, full_name, role: role || 'user' },
    });
  }
  const supabase = getSupabaseAdmin();
  
  try {
    // Parse request body
    const { email, password, full_name, role } = await request.json();
    
    // Validate required fields
    if (!email || !password || !full_name) {
      return NextResponse.json({ 
        error: 'Email, password, and full name are required' 
      }, { status: 400 });
    }

    console.log('[UsersAPI] Creating user with email:', email);
    
    // First, create the user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm the email
      user_metadata: {
        full_name
      }
    });
    
    if (authError) {
      console.error('[UsersAPI] Auth error creating user:', authError);
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }
    
    if (!authData.user) {
      console.error('[UsersAPI] No user returned from auth.admin.createUser');
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
    }

    const userId = authData.user.id;
    console.log('[UsersAPI] User created successfully with ID:', userId);
    
    // Then, create a profile record in the profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        email, // Add email to the profile record
        full_name,
        role: role || 'user',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    
    if (profileError) {
      console.error('[UsersAPI] Error creating profile:', profileError);
      // Try to delete the auth user if profile creation fails
      await supabase.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'User created successfully',
      user: {
        id: userId,
        email,
        full_name,
        role: role || 'user'
      }
    });
  } catch (error: any) {
    console.error('[UsersAPI] Server error creating user:', error);
    return NextResponse.json({ 
      error: error.message || 'Server error' 
    }, { status: 500 });
  }
}
