import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

// Equipment type
type EquipmentEntry = {
  name: string;
  brands: string;
  equipment_references: string;
  installation_date: string;
  power_rating: string;
  site_condition: string;
  planned_preventive_maintenance: string;
  completed_preventive_maintenance: string;
  corrective_maintenance: string;
  spare_parts: string;
  notes: string;
};

// Helper function to create Supabase client with admin privileges
function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: Request) {
  if (DEV_MODE) {
    const body = await request.json();
    const demoId = `demo-${Date.now()}`;
    return NextResponse.json({
      success: true,
      message: 'Client, user account, and equipment created (demo mode)',
      client: { id: demoId, client_name: body.client_name, user_id: demoId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      equipment: (body.equipment || []).map((e: any, i: number) => ({ ...e, id: `eq-demo-${i}`, client_id: demoId })),
      user: { id: demoId, email: body.email, role: 'client' },
    });
  }

  const supabase = getSupabaseAdmin();

  try {
    const body = await request.json();
    const {
      email,
      password,
      client_name,
      site_name,
      entity,
      contact_email,
      contact_phone,
      address,
      created_by,
      equipment // Array of equipment entries
    } = body;
    
    // Validate required fields
    if (!email || !password || !client_name) {
      return NextResponse.json({ 
        error: 'Email, password, and client name are required' 
      }, { status: 400 });
    }

    // Validate password length
    if (password.length < 6) {
      return NextResponse.json({ 
        error: 'Password must be at least 6 characters' 
      }, { status: 400 });
    }

    // Validate equipment
    if (!equipment || !Array.isArray(equipment) || equipment.length === 0) {
      return NextResponse.json({ 
        error: 'At least one equipment entry is required' 
      }, { status: 400 });
    }

    console.log('[ClientsAPI] Creating client user with email:', email);
    
    // Step 1: Create the user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm the email for MVP
      user_metadata: {
        full_name: client_name
      }
    });
    
    if (authError) {
      console.error('[ClientsAPI] Auth error creating user:', authError);
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }
    
    if (!authData.user) {
      console.error('[ClientsAPI] No user returned from auth.admin.createUser');
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
    }

    const userId = authData.user.id;
    console.log('[ClientsAPI] User created successfully with ID:', userId);
    
    // Step 2: Create a profile record with 'client' role
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        email,
        full_name: client_name,
        role: 'client',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    
    if (profileError) {
      console.error('[ClientsAPI] Error creating profile:', profileError);
      // Rollback: delete the auth user
      await supabase.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }

    // Step 3: Create the client record linked to the user (without equipment fields)
    const { data: clientData, error: clientError } = await supabase
      .from('clients')
      .insert({
        user_id: userId,
        client_name,
        site_name: site_name || null,
        entity: entity || null,
        contact_email: contact_email || email,
        contact_phone: contact_phone || null,
        address: address || null,
        created_by: created_by || null
      })
      .select()
      .single();
    
    if (clientError) {
      console.error('[ClientsAPI] Error creating client:', clientError);
      // Rollback: delete profile and auth user
      await supabase.from('profiles').delete().eq('id', userId);
      await supabase.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: clientError.message }, { status: 400 });
    }

    console.log('[ClientsAPI] Client created successfully:', clientData.id);

    // Step 4: Create equipment entries for the client
    const equipmentToInsert = (equipment as EquipmentEntry[]).map((eq: EquipmentEntry) => ({
      client_id: clientData.id,
      name: eq.name,
      brands: eq.brands || null,
      equipment_references: eq.equipment_references || null,
      installation_date: eq.installation_date || null,
      power_rating: eq.power_rating || null,
      site_condition: eq.site_condition || null,
      planned_preventive_maintenance: eq.planned_preventive_maintenance || null,
      completed_preventive_maintenance: eq.completed_preventive_maintenance || null,
      corrective_maintenance: eq.corrective_maintenance || null,
      spare_parts: eq.spare_parts || null,
      notes: eq.notes || null,
    }));

    const { data: equipmentData, error: equipmentError } = await supabase
      .from('client_equipment')
      .insert(equipmentToInsert)
      .select();

    if (equipmentError) {
      console.error('[ClientsAPI] Error creating equipment:', equipmentError);
      // Rollback: delete client, profile and auth user
      await supabase.from('clients').delete().eq('id', clientData.id);
      await supabase.from('profiles').delete().eq('id', userId);
      await supabase.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: equipmentError.message }, { status: 400 });
    }

    console.log('[ClientsAPI] Equipment created successfully:', equipmentData?.length, 'items');
    
    return NextResponse.json({ 
      success: true, 
      message: 'Client, user account, and equipment created successfully',
      client: clientData,
      equipment: equipmentData,
      user: {
        id: userId,
        email,
        role: 'client'
      }
    });
  } catch (error: any) {
    console.error('[ClientsAPI] Server error:', error);
    return NextResponse.json({ 
      error: error.message || 'Server error' 
    }, { status: 500 });
  }
}
