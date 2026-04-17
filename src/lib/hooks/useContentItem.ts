import useSWR from 'swr';
import { supabase } from '@/lib/supabase';

// Define type for content item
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
};

// Fetcher function for SWR
const fetcher = async (id: string) => {
  console.log(`[useContentItem] Fetching content item with ID: ${id}`);
  
  try {
    // Get content item
    const { data: contentData, error: contentError } = await supabase
      .from('content_items')
      .select(`
        *,
        profiles:created_by(*)
      `)
      .eq('id', id)
      .single();

    if (contentError) {
      console.error('[useContentItem] Supabase error fetching content:', contentError);
      throw contentError;
    }

    if (!contentData) {
      console.error('[useContentItem] Content item not found for ID:', id);
      throw new Error('Content item not found');
    }
    
    // Cast to proper type to avoid TypeScript errors
    const data = contentData as ContentItem;
    
    console.log('[useContentItem] Content item fetched successfully:', data);
    console.log('[useContentItem] Content type:', data.content_type);
    console.log('[useContentItem] File URL:', data.file_url);
    
    // Check if it's a field solution and in which bucket files are stored
    if (data.content_type === 'field_solution') {
      console.log('[useContentItem] This is a field solution');
    }

    // Increment view count
    const viewCount = data.view_count || 0;
    await (supabase
      .from('content_items') as any)
      .update({ view_count: viewCount + 1 })
      .eq('id', id);
      
    return data;
  } catch (error) {
    console.error('[useContentItem] Unexpected error in fetcher:', error);
    throw error;
  }
};

export function useContentItem(id: string) {
  const { data, error, isLoading, mutate } = useSWR(
    id ? `content-item-${id}` : null,
    () => fetcher(id),
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      dedupingInterval: 60000, // 1 minute
    }
  );

  return {
    contentItem: data,
    isLoading,
    isError: error,
    mutate
  };
}
