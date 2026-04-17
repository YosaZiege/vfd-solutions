import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';

// Type definition for category with description field
export type Category = Database['public']['Tables']['categories']['Row'] & {
  description?: string | null;
};

// Fetcher function for SWR
const fetchCategories = async (): Promise<Category[]> => {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('type')
    .order('name');

  if (error) {
    throw new Error(`Error fetching categories: ${error.message}`);
  }

  return data || [];
};

export function useCategories() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<Category[], Error>(
    'categories',
    fetchCategories,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 5000,
    }
  );

  return {
    categories: data,
    isLoading: isLoading,
    isValidating,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}
