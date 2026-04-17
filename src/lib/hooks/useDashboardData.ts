import useSWR from 'swr';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';

// Type for documents/content items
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

// Type for dashboard stats
export type DashboardStats = {
  totalDocs: number;
  totalQueries: number;
  pendingSolutions: number;
};

// Type for admin stats
export type AdminStats = {
  totalSubmissions: number;
  totalUsers: number;
  pendingSubmissions: number;
  totalCategories: number;
};

// Fetcher function for popular documents
const fetchPopularDocs = async (): Promise<ContentItem[]> => {
  const { data, error } = await supabase
    .from('content_items')
    .select('*')
    .order('view_count', { ascending: false })
    .limit(5);

  if (error) {
    throw new Error(`Error fetching popular documents: ${error.message}`);
  }

  return data || [];
};

// Fetcher function for dashboard stats
const fetchDashboardStats = async (isAdmin: boolean): Promise<DashboardStats> => {
  const { count: docsCount } = await supabase
    .from('content_items')
    .select('*', { count: 'exact', head: true });

  const { count: queriesCount } = await supabase
    .from('ai_interactions')
    .select('*', { count: 'exact', head: true });

  let pendingCount = 0;
  if (isAdmin) {
    const { count: pendingSolutionsCount } = await supabase
      .from('content_items')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');

    pendingCount = pendingSolutionsCount || 0;
  }

  return {
    totalDocs: docsCount || 0,
    totalQueries: queriesCount || 0,
    pendingSolutions: pendingCount,
  };
};

// Fetcher function for admin stats
const fetchAdminStats = async (): Promise<AdminStats> => {
  // Fetch stats: total field solutions
  const { count: submissionCount } = await supabase
    .from('content_items')
    .select('*', { count: 'exact', head: true })
    .eq('content_type', 'field_solution');

  // Fetch stats: total users
  const { count: userCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true });

  // Fetch stats: pending content items
  const { count: pendingCount } = await supabase
    .from('content_items')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  // Fetch stats: total categories
  const { count: categoryCount } = await supabase
    .from('categories')
    .select('*', { count: 'exact', head: true });

  return {
    totalSubmissions: submissionCount || 0,
    totalUsers: userCount || 0,
    pendingSubmissions: pendingCount || 0,
    totalCategories: categoryCount || 0,
  };
};

// Fetcher function for pending submissions
const fetchPendingSubmissions = async (): Promise<ContentItem[]> => {
  const { data, error } = await supabase
    .from('content_items')
    .select(`
      *,
      profiles:created_by(*)
    `)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Error fetching pending submissions: ${error.message}`);
  }

  return data || [];
};

// Hook for fetching popular documents
export function usePopularDocs() {
  const { data, error, isLoading, mutate } = useSWR<ContentItem[], Error>(
    'popular-docs',
    fetchPopularDocs,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  return {
    popularDocs: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

// Hook for fetching dashboard stats
export function useDashboardStats(isAdmin: boolean) {
  const { data, error, isLoading, mutate } = useSWR<DashboardStats, Error>(
    ['dashboard-stats', isAdmin],
    () => fetchDashboardStats(isAdmin),
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  return {
    stats: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

// Hook for fetching admin stats
export function useAdminStats(isAdmin: boolean) {
  const { data, error, isLoading, mutate } = useSWR<AdminStats, Error>(
    isAdmin ? 'admin-stats' : null,
    fetchAdminStats,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  return {
    adminStats: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}

// Hook for fetching pending submissions
export function usePendingSubmissions(isAdmin: boolean) {
  const { data, error, isLoading, mutate } = useSWR<ContentItem[], Error>(
    isAdmin ? 'pending-submissions' : null,
    fetchPendingSubmissions,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    }
  );

  return {
    pendingSubmissions: data,
    isLoading,
    isError: !!error,
    errorMessage: error?.message,
    mutate,
  };
}
