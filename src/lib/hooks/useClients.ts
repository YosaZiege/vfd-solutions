import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';
import { MOCK_CLIENTS, MOCK_CLIENT_EQUIPMENT } from '@/lib/mockData';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

export type Client = Database['public']['Tables']['clients']['Row'];
export type ClientInsert = Database['public']['Tables']['clients']['Insert'];
export type ClientUpdate = Database['public']['Tables']['clients']['Update'];

export type ClientEquipment = Database['public']['Tables']['client_equipment']['Row'];
export type ClientEquipmentInsert = Database['public']['Tables']['client_equipment']['Insert'];
export type ClientEquipmentUpdate = Database['public']['Tables']['client_equipment']['Update'];

const fetchClients = async (): Promise<Client[]> => {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
};

const fetchClient = async (id: string): Promise<Client | null> => {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw new Error(error.message);
  return data;
};

export function useClients() {
  const { data, error, isLoading, mutate } = useSWR<Client[]>(
    DEV_MODE ? null : 'clients',
    fetchClients,
    { revalidateOnFocus: false, dedupingInterval: 5000 }
  );

  if (DEV_MODE) {
    return {
      clients: MOCK_CLIENTS as Client[],
      isLoading: false,
      isError: false,
      errorMessage: '',
      mutate: async () => {},
    };
  }

  return {
    clients: data || [],
    isLoading,
    isError: !!error,
    errorMessage: (error as Error)?.message || '',
    mutate,
  };
}

export function useClient(id: string | null) {
  const { data, error, isLoading, mutate } = useSWR<Client | null>(
    DEV_MODE || !id ? null : `client-${id}`,
    () => (id ? fetchClient(id) : null),
    { revalidateOnFocus: false }
  );

  if (DEV_MODE) {
    const client = id ? (MOCK_CLIENTS.find(c => c.id === id) || null) : null;
    return {
      client: client as Client | null,
      isLoading: false,
      isError: false,
      errorMessage: '',
      mutate: async () => {},
    };
  }

  return {
    client: data,
    isLoading,
    isError: !!error,
    errorMessage: (error as Error)?.message || '',
    mutate,
  };
}

export function useClientStats() {
  const { data, error, isLoading, mutate } = useSWR(
    DEV_MODE ? null : 'client-stats',
    async () => {
      const { data: clientsData, error } = await (supabase.from('clients') as any).select('*');
      if (error) throw new Error(error.message);
      const clients = (clientsData || []) as Client[];
      return {
        totalClients: clients.length,
        activeClients: clients.filter(c => c.planned_preventive_maintenance || c.completed_preventive_maintenance).length,
        maintenanceDueThisWeek: 0,
        maintenanceDueThisMonth: 0,
        overdueMaintenanceCount: 0,
      };
    },
    { revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  if (DEV_MODE) {
    return {
      stats: {
        totalClients: MOCK_CLIENTS.length,
        activeClients: MOCK_CLIENTS.filter(c => c.planned_preventive_maintenance || c.completed_preventive_maintenance).length,
        maintenanceDueThisWeek: 1,
        maintenanceDueThisMonth: 2,
        overdueMaintenanceCount: 1,
      },
      isLoading: false,
      isError: false,
      errorMessage: '',
      mutate: async () => {},
    };
  }

  return {
    stats: data,
    isLoading,
    isError: !!error,
    errorMessage: (error as Error)?.message || '',
    mutate,
  };
}

export async function createClient(client: ClientInsert): Promise<Client> {
  if (DEV_MODE) return { ...client, id: `client-demo-${Date.now()}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as Client;
  const { data, error } = await (supabase.from('clients') as any).insert(client).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateClient(id: string, updates: ClientUpdate): Promise<Client> {
  if (DEV_MODE) return { ...MOCK_CLIENTS[0], ...updates, id } as Client;
  const { data, error } = await (supabase.from('clients') as any).update(updates).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteClient(id: string): Promise<void> {
  if (DEV_MODE) return;
  const { error } = await supabase.from('clients').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============ CLIENT EQUIPMENT ============

const fetchClientEquipment = async (clientId: string): Promise<ClientEquipment[]> => {
  const { data, error } = await supabase
    .from('client_equipment')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return data || [];
};

export function useClientEquipment(clientId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<ClientEquipment[]>(
    DEV_MODE || !clientId ? null : `client-equipment-${clientId}`,
    () => (clientId ? fetchClientEquipment(clientId) : []),
    { revalidateOnFocus: false }
  );

  if (DEV_MODE) {
    const equipment = clientId ? MOCK_CLIENT_EQUIPMENT.filter(e => e.client_id === clientId) : [];
    return {
      equipment: equipment as ClientEquipment[],
      isLoading: false,
      isError: false,
      errorMessage: '',
      mutate: async () => {},
    };
  }

  return {
    equipment: data || [],
    isLoading,
    isError: !!error,
    errorMessage: (error as Error)?.message || '',
    mutate,
  };
}

export async function createClientEquipment(equipment: ClientEquipmentInsert): Promise<ClientEquipment> {
  if (DEV_MODE) return { ...equipment, id: `eq-demo-${Date.now()}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as ClientEquipment;
  const { data, error } = await (supabase.from('client_equipment') as any).insert(equipment).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function createClientEquipmentBatch(equipmentList: ClientEquipmentInsert[]): Promise<ClientEquipment[]> {
  if (DEV_MODE) return equipmentList.map((e, i) => ({ ...e, id: `eq-demo-${i}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as ClientEquipment));
  if (equipmentList.length === 0) return [];
  const { data, error } = await (supabase.from('client_equipment') as any).insert(equipmentList).select();
  if (error) throw new Error(error.message);
  return data || [];
}

export async function updateClientEquipment(id: string, updates: ClientEquipmentUpdate): Promise<ClientEquipment> {
  if (DEV_MODE) return { ...MOCK_CLIENT_EQUIPMENT[0], ...updates, id } as ClientEquipment;
  const { data, error } = await (supabase.from('client_equipment') as any).update(updates).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteClientEquipment(id: string): Promise<void> {
  if (DEV_MODE) return;
  const { error } = await supabase.from('client_equipment').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteAllClientEquipment(clientId: string): Promise<void> {
  if (DEV_MODE) return;
  const { error } = await supabase.from('client_equipment').delete().eq('client_id', clientId);
  if (error) throw new Error(error.message);
}

// ============ CURRENT USER CLIENT ============

const fetchCurrentUserClient = async (userId: string): Promise<Client | null> => {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(error.message);
  }
  return data;
};

export function useCurrentUserClient(userId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<Client | null>(
    DEV_MODE || !userId ? null : `current-user-client-${userId}`,
    () => (userId ? fetchCurrentUserClient(userId) : null),
    { revalidateOnFocus: false }
  );

  if (DEV_MODE) {
    const client = userId ? (MOCK_CLIENTS.find(c => c.user_id === userId) || null) : null;
    return {
      client: client as Client | null,
      isLoading: false,
      isError: false,
      errorMessage: '',
      mutate: async () => {},
    };
  }

  return {
    client: data,
    isLoading,
    isError: !!error,
    errorMessage: (error as Error)?.message || '',
    mutate,
  };
}
