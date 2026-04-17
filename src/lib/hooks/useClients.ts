import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';

export type Client = Database['public']['Tables']['clients']['Row'];
export type ClientInsert = Database['public']['Tables']['clients']['Insert'];
export type ClientUpdate = Database['public']['Tables']['clients']['Update'];

export type ClientEquipment = Database['public']['Tables']['client_equipment']['Row'];
export type ClientEquipmentInsert = Database['public']['Tables']['client_equipment']['Insert'];
export type ClientEquipmentUpdate = Database['public']['Tables']['client_equipment']['Update'];

// Fetcher function for clients
const fetchClients = async (): Promise<Client[]> => {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[useClients] Error fetching clients:', error);
    throw new Error(error.message);
  }

  return data || [];
};

// Fetcher function for a single client
const fetchClient = async (id: string): Promise<Client | null> => {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('[useClients] Error fetching client:', error);
    throw new Error(error.message);
  }

  return data;
};

// Hook to fetch all clients
export function useClients() {
  const { data, error, isLoading, mutate } = useSWR<Client[]>(
    'clients',
    fetchClients,
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  return {
    clients: data || [],
    isLoading,
    isError: !!error,
    errorMessage: error?.message || '',
    mutate,
  };
}

// Hook to fetch a single client
export function useClient(id: string | null) {
  const { data, error, isLoading, mutate } = useSWR<Client | null>(
    id ? `client-${id}` : null,
    () => (id ? fetchClient(id) : null),
    {
      revalidateOnFocus: false,
    }
  );

  return {
    client: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message || '',
    mutate,
  };
}

// Hook to fetch client stats for dashboard KPIs
export function useClientStats() {
  const { data, error, isLoading, mutate } = useSWR(
    'client-stats',
    async () => {
      const { data: clientsData, error } = await (supabase
        .from('clients') as any)
        .select('*');

      if (error) throw new Error(error.message);

      const clients = (clientsData || []) as Client[];

      // Calculate stats
      const totalClients = clients.length;
      
      // Count clients with maintenance info (as a proxy for "active")
      const activeClients = clients.filter(c => 
        c.planned_preventive_maintenance || c.completed_preventive_maintenance
      ).length;

      // For maintenance due, we'd need proper date fields - for now use placeholder logic
      // This can be enhanced later when maintenance tracking is more structured
      const maintenanceDueThisWeek = 0;
      const maintenanceDueThisMonth = 0;
      const overdueMaintenanceCount = 0;

      return {
        totalClients,
        activeClients,
        maintenanceDueThisWeek,
        maintenanceDueThisMonth,
        overdueMaintenanceCount,
      };
    },
    {
      revalidateOnFocus: false,
      dedupingInterval: 10000,
    }
  );

  return {
    stats: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message || '',
    mutate,
  };
}

// Create a new client
export async function createClient(client: ClientInsert): Promise<Client> {
  const { data, error } = await (supabase.from('clients') as any)
    .insert(client)
    .select()
    .single();

  if (error) {
    console.error('[useClients] Error creating client:', error);
    throw new Error(error.message);
  }

  return data;
}

// Update a client
export async function updateClient(id: string, updates: ClientUpdate): Promise<Client> {
  const { data, error } = await (supabase.from('clients') as any)
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('[useClients] Error updating client:', error);
    throw new Error(error.message);
  }

  return data;
}

// Delete a client
export async function deleteClient(id: string): Promise<void> {
  const { error } = await supabase
    .from('clients')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[useClients] Error deleting client:', error);
    throw new Error(error.message);
  }
}

// ============================================
// CLIENT EQUIPMENT FUNCTIONS
// ============================================

// Fetcher function for client equipment
const fetchClientEquipment = async (clientId: string): Promise<ClientEquipment[]> => {
  const { data, error } = await supabase
    .from('client_equipment')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[useClients] Error fetching equipment:', error);
    throw new Error(error.message);
  }

  return data || [];
};

// Hook to fetch equipment for a client
export function useClientEquipment(clientId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<ClientEquipment[]>(
    clientId ? `client-equipment-${clientId}` : null,
    () => (clientId ? fetchClientEquipment(clientId) : []),
    {
      revalidateOnFocus: false,
    }
  );

  return {
    equipment: data || [],
    isLoading,
    isError: !!error,
    errorMessage: error?.message || '',
    mutate,
  };
}

// Create new equipment for a client
export async function createClientEquipment(equipment: ClientEquipmentInsert): Promise<ClientEquipment> {
  const { data, error } = await (supabase.from('client_equipment') as any)
    .insert(equipment)
    .select()
    .single();

  if (error) {
    console.error('[useClients] Error creating equipment:', error);
    throw new Error(error.message);
  }

  return data;
}

// Create multiple equipment entries for a client
export async function createClientEquipmentBatch(equipmentList: ClientEquipmentInsert[]): Promise<ClientEquipment[]> {
  if (equipmentList.length === 0) return [];
  
  const { data, error } = await (supabase.from('client_equipment') as any)
    .insert(equipmentList)
    .select();

  if (error) {
    console.error('[useClients] Error creating equipment batch:', error);
    throw new Error(error.message);
  }

  return data || [];
}

// Update equipment
export async function updateClientEquipment(id: string, updates: ClientEquipmentUpdate): Promise<ClientEquipment> {
  const { data, error } = await (supabase.from('client_equipment') as any)
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('[useClients] Error updating equipment:', error);
    throw new Error(error.message);
  }

  return data;
}

// Delete equipment
export async function deleteClientEquipment(id: string): Promise<void> {
  const { error } = await supabase
    .from('client_equipment')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[useClients] Error deleting equipment:', error);
    throw new Error(error.message);
  }
}

// Delete all equipment for a client
export async function deleteAllClientEquipment(clientId: string): Promise<void> {
  const { error } = await supabase
    .from('client_equipment')
    .delete()
    .eq('client_id', clientId);

  if (error) {
    console.error('[useClients] Error deleting all equipment:', error);
    throw new Error(error.message);
  }
}

// ============================================
// CURRENT USER'S CLIENT DATA (for client dashboard)
// ============================================

// Fetcher function for current user's client data
const fetchCurrentUserClient = async (userId: string): Promise<Client | null> => {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error) {
    // PGRST116 means no rows found - not an error for us
    if (error.code === 'PGRST116') {
      return null;
    }
    console.error('[useClients] Error fetching current user client:', error);
    throw new Error(error.message);
  }

  return data;
};

// Hook to fetch the current logged-in user's client data
export function useCurrentUserClient(userId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<Client | null>(
    userId ? `current-user-client-${userId}` : null,
    () => (userId ? fetchCurrentUserClient(userId) : null),
    {
      revalidateOnFocus: false,
    }
  );

  return {
    client: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message || '',
    mutate,
  };
}
