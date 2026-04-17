import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { MOCK_CONTENT_ITEMS } from '@/lib/mockData';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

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

const fetcher = async (id: string) => {
  const { data, error } = await supabase
    .from('content_items')
    .select(`*, profiles:created_by(*)`)
    .eq('id', id)
    .single();

  if (error) throw error;
  if (!data) throw new Error('Content item not found');

  const item = data as ContentItem;
  await (supabase.from('content_items') as any)
    .update({ view_count: (item.view_count || 0) + 1 })
    .eq('id', id);

  return item;
};

export function useContentItem(id: string) {
  const { data, error, isLoading, mutate } = useSWR(
    DEV_MODE || !id ? null : `content-item-${id}`,
    () => fetcher(id),
    { revalidateOnFocus: false, revalidateIfStale: false, dedupingInterval: 60000 }
  );

  if (DEV_MODE) {
    const item = MOCK_CONTENT_ITEMS.find(i => i.id === id) || MOCK_CONTENT_ITEMS[0];
    return {
      contentItem: item as ContentItem,
      isLoading: false,
      isError: null,
      mutate: async () => {},
    };
  }

  return {
    contentItem: data,
    isLoading,
    isError: error,
    mutate,
  };
}
