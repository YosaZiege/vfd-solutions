import useSWR from 'swr';
import { supabase } from '@/lib/supabase';

// Define type for content items
export interface ContentItem {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  file_url: string | null;
  thumbnail_url: string | null;
  content_type: 'manufacturer_doc' | 'field_solution';
  status: 'draft' | 'pending' | 'published' | 'rejected';
  featured?: boolean;
  feedback: string | null;
  language: string;
  view_count: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  approved_by: string | null;
  profiles?: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
    role: string;
  };
}

// Fetcher function for SWR
const fetcher = async () => {
  console.log('[useContentItems] Fetching all content items');
  
  const [contentResult, categoriesResult] = await Promise.all([
    // Fetch all content items
    supabase
      .from('content_items')
      .select(`
        *,
        profiles:created_by(*)
      `)
      .order('created_at', { ascending: false }),
    
    // Fetch categories
    supabase
      .from('categories')
      .select('*')
  ]);

  // Check for errors
  if (contentResult.error) throw contentResult.error;
  if (categoriesResult.error) throw categoriesResult.error;
  
  return {
    contentItems: contentResult.data as ContentItem[] || [],
    categories: categoriesResult.data || []
  };
};

export function useContentItems() {
  const { data, error, isLoading, mutate } = useSWR(
    'all-content-items',
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      dedupingInterval: 30000, // 30 seconds
    }
  );

  return {
    contentItems: data?.contentItems || [],
    categories: data?.categories || [],
    isLoading,
    isError: error,
    mutate
  };
}
