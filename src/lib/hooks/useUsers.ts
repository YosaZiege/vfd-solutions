import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';

// Type for user profile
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

// Fetcher function for users
const fetchUsers = async (): Promise<UserProfile[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Error fetching users: ${error.message}`);
  }

  return data || [];
};

// Hook for fetching users
export function useUsers(enabled: boolean = true) {
  const { data, error, isLoading, mutate } = useSWR<UserProfile[], Error>(
    enabled ? 'users' : null,
    fetchUsers,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  return {
    users: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

// Fetcher function for a single user
const fetchUser = async (userId: string): Promise<UserProfile | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') { // No rows returned
      return null;
    }
    throw new Error(`Error fetching user: ${error.message}`);
  }

  return data;
};

// Hook for fetching a single user
export function useUser(userId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<UserProfile | null, Error>(
    userId ? `user-${userId}` : null,
    () => fetchUser(userId!),
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  return {
    user: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

// Function to update a user role
export async function updateUserRole(userId: string, role: 'admin' | 'user') {
  // Use type assertion to work around Supabase client typing issues
  const { error } = await (supabase
    .from('profiles') as any)
    .update({ role })
    .eq('id', userId);

  if (error) {
    throw new Error(`Error updating user role: ${error.message}`);
  }
}
