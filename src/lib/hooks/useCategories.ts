import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';
import { MOCK_CATEGORIES } from '@/lib/mockData';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

export type Category = Database['public']['Tables']['categories']['Row'] & {
  description?: string | null;
};

const fetchCategories = async (): Promise<Category[]> => {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('type')
    .order('name');

  if (error) throw new Error(`Error fetching categories: ${error.message}`);
  return data || [];
};

export function useCategories() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<Category[], Error>(
    DEV_MODE ? null : 'categories',
    fetchCategories,
    { revalidateOnFocus: true, revalidateOnReconnect: true, dedupingInterval: 5000 }
  );

  if (DEV_MODE) {
    return {
      categories: MOCK_CATEGORIES as Category[],
      isLoading: false,
      isValidating: false,
      isError: false,
      errorMessage: undefined,
      mutate: async () => {},
    };
  }

  return {
    categories: data,
    isLoading,
    isValidating,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}
