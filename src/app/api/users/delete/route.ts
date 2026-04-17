import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function DELETE(request: Request) {
  if (DEV_MODE) {
    return NextResponse.json({ success: true, message: 'User deleted (demo mode)' });
  }
  const supabase = getSupabaseAdmin();
  
  try {
    // Parse the userId from the URL or request body
    const { searchParams } = new URL(request.url);
    let userId = searchParams.get('userId');
    
    // If not in URL, try to get from request body
    if (!userId) {
      const body = await request.json();
      userId = body.userId;
    }
    
    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }
    
    console.log('[UsersAPI] Deleting user with ID:', userId);

    // First delete profile from profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', userId);
      
    if (profileError) {
      console.error('[UsersAPI] Error deleting profile:', profileError);
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }
    
    // Then delete user from auth
    const { error: authError } = await supabase.auth.admin.deleteUser(userId);
    
    if (authError) {
      console.error('[UsersAPI] Error deleting auth user:', authError);
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'User deleted successfully' 
    });
  } catch (error: any) {
    console.error('[UsersAPI] Server error deleting user:', error);
    return NextResponse.json({ 
      error: error.message || 'Server error' 
    }, { status: 500 });
  }
}
