import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';
import { MOCK_CONTENT_ITEMS, MOCK_DASHBOARD_STATS, MOCK_ADMIN_STATS } from '@/lib/mockData';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

export type ContentItem = {
  id: string;
  title: string;
  description: string | null;
  content_type: 'manufacturer_doc' | 'field_solution';
  status: 'draft' | 'pending' | 'published' | 'rejected';
  created_at: string;
  created_by: string;
  approved_by: string | null;
  feedback: string | null;
  view_count: number;
  profiles?: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
    role: string;
  };
};

export type DashboardStats = {
  totalDocs: number;
  totalQueries: number;
  pendingSolutions: number;
};

export type AdminStats = {
  totalSubmissions: number;
  totalUsers: number;
  pendingSubmissions: number;
  totalCategories: number;
};

const fetchPopularDocs = async (): Promise<ContentItem[]> => {
  const { data, error } = await supabase
    .from('content_items')
    .select('*')
    .order('view_count', { ascending: false })
    .limit(5);
  if (error) throw new Error(`Error fetching popular documents: ${error.message}`);
  return data || [];
};

const fetchDashboardStats = async (isAdmin: boolean): Promise<DashboardStats> => {
  const { count: docsCount } = await supabase.from('content_items').select('*', { count: 'exact', head: true });
  const { count: queriesCount } = await supabase.from('ai_interactions').select('*', { count: 'exact', head: true });
  let pendingCount = 0;
  if (isAdmin) {
    const { count } = await supabase.from('content_items').select('*', { count: 'exact', head: true }).eq('status', 'pending');
    pendingCount = count || 0;
  }
  return { totalDocs: docsCount || 0, totalQueries: queriesCount || 0, pendingSolutions: pendingCount };
};

const fetchAdminStats = async (): Promise<AdminStats> => {
  const { count: submissionCount } = await supabase.from('content_items').select('*', { count: 'exact', head: true }).eq('content_type', 'field_solution');
  const { count: userCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
  const { count: pendingCount } = await supabase.from('content_items').select('*', { count: 'exact', head: true }).eq('status', 'pending');
  const { count: categoryCount } = await supabase.from('categories').select('*', { count: 'exact', head: true });
  return { totalSubmissions: submissionCount || 0, totalUsers: userCount || 0, pendingSubmissions: pendingCount || 0, totalCategories: categoryCount || 0 };
};

const fetchPendingSubmissions = async (): Promise<ContentItem[]> => {
  const { data, error } = await supabase
    .from('content_items')
    .select(`*, profiles:created_by(*)`)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Error fetching pending submissions: ${error.message}`);
  return data || [];
};

export function usePopularDocs() {
  const { data, error, isLoading, mutate } = useSWR<ContentItem[], Error>(
    DEV_MODE ? null : 'popular-docs',
    fetchPopularDocs,
    { revalidateOnFocus: true, revalidateOnReconnect: true }
  );

  if (DEV_MODE) {
    const popular = [...MOCK_CONTENT_ITEMS]
      .sort((a, b) => b.view_count - a.view_count)
      .slice(0, 5) as ContentItem[];
    return { popularDocs: popular, isLoading: false, isError: false, errorMessage: undefined, mutate: async () => {} };
  }

  return { popularDocs: data, isLoading, isError: !!error, errorMessage: error?.message, mutate };
}

export function useDashboardStats(isAdmin: boolean) {
  const { data, error, isLoading, mutate } = useSWR<DashboardStats, Error>(
    DEV_MODE ? null : ['dashboard-stats', isAdmin],
    () => fetchDashboardStats(isAdmin),
    { revalidateOnFocus: true, revalidateOnReconnect: true }
  );

  if (DEV_MODE) {
    return { stats: MOCK_DASHBOARD_STATS, isLoading: false, isError: false, errorMessage: undefined, mutate: async () => {} };
  }

  return { stats: data, isLoading, isError: !!error, errorMessage: error?.message, mutate };
}

export function useAdminStats(isAdmin: boolean) {
  const { data, error, isLoading, mutate } = useSWR<AdminStats, Error>(
    DEV_MODE ? null : isAdmin ? 'admin-stats' : null,
    fetchAdminStats,
    { revalidateOnFocus: true, revalidateOnReconnect: true }
  );

  if (DEV_MODE) {
    return { adminStats: MOCK_ADMIN_STATS, isLoading: false, isError: false, errorMessage: undefined, mutate: async () => {} };
  }

  return { adminStats: data, isLoading, isError: !!error, errorMessage: error?.message, mutate };
}

export function usePendingSubmissions(isAdmin: boolean) {
  const { data, error, isLoading, mutate } = useSWR<ContentItem[], Error>(
    DEV_MODE ? null : isAdmin ? 'pending-submissions' : null,
    fetchPendingSubmissions,
    { revalidateOnFocus: true, revalidateOnReconnect: true }
  );

  if (DEV_MODE) {
    const pending = MOCK_CONTENT_ITEMS.filter(i => i.status === 'pending') as ContentItem[];
    return { pendingSubmissions: pending, isLoading: false, isError: false, errorMessage: undefined, mutate: async () => {} };
  }

  return { pendingSubmissions: data, isLoading, isError: !!error, errorMessage: error?.message, mutate };
}
