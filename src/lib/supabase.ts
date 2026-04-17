import { createClient } from '@supabase/supabase-js';
import { Database } from '../types/supabase';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    // Extend session expiration to 7 days (604800 seconds)
    detectSessionInUrl: true,
    storage: {
      getItem: (key) => {
        // Try to get from localStorage first
        if (typeof window !== 'undefined') {
          // Check if we have a manually persisted session
          const persistedSession = localStorage.getItem('electricians-doc-auth-session');
          if (key === 'supabase.auth.token' && persistedSession) {
            return persistedSession;
          }
          return localStorage.getItem(key);
        }
        return null;
      },
      setItem: (key, value) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem(key, value);
        }
      },
      removeItem: (key) => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(key);
          // Also clean up our custom session storage
          if (key === 'supabase.auth.token') {
            localStorage.removeItem('electricians-doc-auth-session');
          }
        }
      }
    }
  }
});

export const getServiceSupabase = () => {
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient<Database>(supabaseUrl, supabaseServiceKey);
};
