import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { MOCK_USERS } from '@/lib/mockData';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function GET() {
  if (DEV_MODE) {
    return NextResponse.json({ users: MOCK_USERS });
  }
  const supabase = getSupabaseAdmin();
  
  try {
    const { data, error } = await supabase.auth.admin.listUsers();
    
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (DEV_MODE) {
    return NextResponse.json({ success: true, message: 'User role updated (demo mode)' });
  }
  const supabase = getSupabaseAdmin();
  
  try {
    const { userId, role } = await request.json();
    
    if (!userId || role === undefined) {
      return NextResponse.json({ error: 'User ID and role are required' }, { status: 400 });
    }
    
    // Update user role in profiles table
    const { error } = await supabase
      .from('profiles')
      .update({ 
        role: role,
        updated_at: new Date().toISOString() 
      })
      .eq('id', userId);
    
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    
    return NextResponse.json({ success: true, message: 'User role updated successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
