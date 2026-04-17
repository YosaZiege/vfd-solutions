import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';
import { MOCK_USERS } from '@/lib/mockData';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

export type UserProfile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: 'admin' | 'user';
  username?: string;
  created_at: string;
  updated_at: string | null;
  last_sign_in: string | null;
};

const fetchUsers = async (): Promise<UserProfile[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Error fetching users: ${error.message}`);
  return data || [];
};

const fetchUser = async (userId: string): Promise<UserProfile | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Error fetching user: ${error.message}`);
  }
  return data;
};

export function useUsers(enabled: boolean = true) {
  const { data, error, isLoading, mutate } = useSWR<UserProfile[], Error>(
    DEV_MODE || !enabled ? null : 'users',
    fetchUsers,
    { revalidateOnFocus: true, revalidateOnReconnect: true }
  );

  if (DEV_MODE) {
    return {
      users: MOCK_USERS as UserProfile[],
      isLoading: false,
      isError: false,
      errorMessage: undefined,
      mutate: async () => {},
    };
  }

  return {
    users: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

export function useUser(userId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<UserProfile | null, Error>(
    DEV_MODE || !userId ? null : `user-${userId}`,
    () => fetchUser(userId!),
    { revalidateOnFocus: true, revalidateOnReconnect: true }
  );

  if (DEV_MODE) {
    const user = MOCK_USERS.find(u => u.id === userId) || MOCK_USERS[0];
    return {
      user: user as UserProfile,
      isLoading: false,
      isError: false,
      errorMessage: undefined,
      mutate: async () => {},
    };
  }

  return {
    user: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

export async function updateUserRole(userId: string, role: 'admin' | 'user') {
  if (DEV_MODE) return;
  const { error } = await (supabase.from('profiles') as any)
    .update({ role })
    .eq('id', userId);
  if (error) throw new Error(`Error updating user role: ${error.message}`);
}
