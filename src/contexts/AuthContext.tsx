'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/supabase';

const DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === 'true';

const DEV_USER = {
  id: 'dev-user-id',
  email: 'dev@example.com',
  app_metadata: {},
  user_metadata: { full_name: 'Dev User' },
  aud: 'authenticated',
  created_at: new Date().toISOString(),
} as unknown as User;

const DEV_PROFILE = {
  id: 'dev-user-id',
  email: 'dev@example.com',
  full_name: 'Dev User',
  role: 'admin',
  avatar_url: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
} as Database['public']['Tables']['profiles']['Row'];

type Profile = Database['public']['Tables']['profiles']['Row'];

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  isClient: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(DEV_MODE ? DEV_USER : null);
  const [profile, setProfile] = useState<Profile | null>(DEV_MODE ? DEV_PROFILE : null);
  const [isLoading, setIsLoading] = useState(!DEV_MODE);
  const [recoveryAttempts, setRecoveryAttempts] = useState(0);

  if (DEV_MODE) {
    const value = {
      user: DEV_USER,
      profile: DEV_PROFILE,
      session: null,
      isLoading: false,
      isAdmin: true,
      isClient: false,
      signOut: async () => { window.location.replace('/'); },
    };
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
  }

  useEffect(() => {
    console.group('[Auth] Initialization');
    console.log('[Auth] Starting authentication initialization');
    
    // Configure session persistence to be longer
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        // When user signs in or token is refreshed, store session in localStorage
        try {
          if (session) {
            console.log('[Auth] Storing refreshed auth session in localStorage');
            localStorage.setItem('electricians-doc-auth-session', JSON.stringify(session));
          }
        } catch (e) {
          console.warn('[Auth] Failed to store session in localStorage:', e);
        }
      }
    });
    
    // Get initial session with detailed logging
    console.log('[Auth] Requesting session from Supabase');
    supabase.auth.getSession().then(({ data: { session } }) => {
      console.log('[Auth] Session response received:', {
        sessionExists: !!session,
        userExists: !!session?.user,
        userId: session?.user?.id,
        userEmail: session?.user?.email,
        expiresAt: session?.expires_at
      });
      
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        console.log('[Auth] User found in session, fetching profile for ID:', session.user.id);
        fetchProfile(session.user.id);
      } else {
        console.log('[Auth] No user in session, skipping profile fetch');
        setIsLoading(false);
      }
    })
    .catch(async (error) => {
      console.error('[Auth] Error getting auth session:', error);
      console.error('[Auth] Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack,
        code: error.code
      });
      
      // Handle invalid refresh token error by clearing stale auth data
      if (error.name === 'AuthApiError' && error.message?.includes('Refresh Token')) {
        console.warn('[Auth] Invalid refresh token detected, clearing stale auth data');
        try {
          // Clear all Supabase auth-related items from localStorage
          const keysToRemove = Object.keys(localStorage).filter(
            key => key.includes('supabase') || key.includes('auth') || key === 'electricians-doc-auth-session'
          );
          keysToRemove.forEach(key => localStorage.removeItem(key));
          console.log('[Auth] Cleared stale auth keys:', keysToRemove);
          
          // Sign out to ensure clean state
          await supabase.auth.signOut();
        } catch (cleanupError) {
          console.error('[Auth] Error during auth cleanup:', cleanupError);
        }
      }
      
      setIsLoading(false);
    })
    .finally(() => {
      console.groupEnd();
    });
    
    // Safety timeout to prevent infinite loading
    const safetyTimeout = setTimeout(() => {
      if (isLoading) {
        console.warn('[Auth] Safety timeout triggered - forcing isLoading to false after 3 seconds');
        console.warn('[Auth] Auth state when timeout triggered:', {
          session: !!session,
          user: !!user,
          profile: !!profile
        });
        setIsLoading(false);
      }
    }, 3000);

    // Listen for auth changes
    console.log('[Auth] Setting up auth state change listener');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.group(`[Auth] State Change: ${event}`);
        console.log('[Auth] Event details:', { 
          eventType: event,
          sessionExists: !!session,
          userId: session?.user?.id,
          timestamp: new Date().toISOString()
        });
        
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          console.log(`[Auth] User present in session after ${event} event, fetching profile`);
          await fetchProfile(session.user.id);
        } else {
          console.log(`[Auth] No user in session after ${event} event, clearing profile`);
          setProfile(null);
          setIsLoading(false);
        }
        console.groupEnd();
      }
    );

    return () => {
      subscription.unsubscribe();
      clearTimeout(safetyTimeout);
    };
  }, []);

  const fetchProfile = async (userId: string) => {
    console.group('[Auth] Profile Fetch Operation');
    try {
      console.log('[Auth] Fetching profile for user ID:', userId);
      
      // Check if userId is valid
      if (!userId) {
        console.error('[Auth] Invalid userId provided to fetchProfile');
        setProfile(null);
        setIsLoading(false);
        return;
      }
      
      // Fetch profile with more detailed logging
      console.log('[Auth] Sending Supabase request to fetch profile for ID:', userId);
      const startTime = performance.now();
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      const duration = (performance.now() - startTime).toFixed(2);
      console.log(`[Auth] Query completed in ${duration}ms`);
      
      // Log the raw response for debugging
      console.log('[Auth] Raw Supabase response:', { 
        data: data, 
        error: error ? {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
          name: error.name
        } : null 
      });
      
      // Add PostgrestError specific debug info
      if (error) {
        console.error('[Auth] PROFILE FETCH ERROR DETAILS');
        console.error('[Auth] Error code:', error.code);
        console.error('[Auth] Error message:', error.message);
        console.error('[Auth] Details:', error.details || 'No details');
        console.error('[Auth] Hint:', error.hint || 'No hint');
        console.error('[Auth] Query:', JSON.stringify({
          from: 'profiles',
          select: '*',
          eq: { 'id': userId },
          single: true
        }));
      }
      
      if (error || !data) {
        // Profile doesn't exist - try to create one
        if (error?.code === 'PGRST116' || !data) {
          console.log('[Auth] Profile not found, attempting to create one');
          try {
            const { data: userData } = await supabase.auth.getUser();
            if (userData?.user) {
              const newProfile = {
                id: userData.user.id,
                email: userData.user.email || '',
                full_name: userData.user.user_metadata?.full_name || userData.user.email?.split('@')[0] || '',
                role: 'user',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
              
              const { data: createdProfile, error: createError } = await supabase
                .from('profiles')
                .insert(newProfile as any)
                .select()
                .single();
              
              if (createError) {
                console.error('[Auth] Failed to create profile:', createError);
                setProfile(null);
              } else {
                console.log('[Auth] Profile created successfully:', createdProfile);
                setProfile(createdProfile);
              }
            } else {
              console.error('[Auth] No user data available to create profile');
              setProfile(null);
            }
          } catch (createErr) {
            console.error('[Auth] Exception creating profile:', createErr);
            setProfile(null);
          }
        } else {
          console.error('[Auth] Error fetching profile:', error);
          setProfile(null);
        }
      } else {
        console.log('[Auth] Profile fetched successfully:', data);
        setProfile(data);
      }
    } catch (error: any) {
      console.error('[Auth] Unhandled error in fetchProfile:', error);
      console.error('[Auth] Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
      setProfile(null);
    } finally {
      console.log('[Auth] Setting isLoading to false');
      setIsLoading(false);
      console.groupEnd();
    }
  };

  // Reset recovery attempts when profile is successfully loaded
  useEffect(() => {
    if (profile) {
      setRecoveryAttempts(0);
    }
  }, [profile]);
  
  const signOut = async () => {
    console.group('[Auth] Sign Out Process');
    try {
      console.log('[Auth] Initiating sign out');
      
      // Clear all auth-related localStorage items BEFORE calling signOut
      // This ensures our custom session storage is cleared
      const keysToRemove = Object.keys(localStorage).filter(
        key => key.includes('supabase') || key.includes('auth') || key === 'electricians-doc-auth-session'
      );
      console.log('[Auth] Clearing localStorage keys:', keysToRemove);
      keysToRemove.forEach(key => localStorage.removeItem(key));
      
      // Now call Supabase signOut
      const { error } = await supabase.auth.signOut();
      
      if (error) {
        console.error('[Auth] Error during sign out:', error);
      }
      
      // Clear state regardless of error
      console.log('[Auth] Clearing auth state');
      setSession(null);
      setUser(null);
      setProfile(null);
      setRecoveryAttempts(0);
      
      console.log('[Auth] Redirecting to home page');
      // Use replace to prevent back button from returning to authenticated state
      window.location.replace('/');
    } catch (error: any) {
      console.error('[Auth] Exception during sign out:', error);
      // Still try to redirect even on error
      window.location.replace('/');
    } finally {
      console.groupEnd();
    }
  };

  // Enhanced admin and client status check with more detailed logging
  const isAdmin = profile?.role === 'admin';
  const isClient = profile?.role === 'client';
  console.log('[Auth] Status check:', { 
    profileExists: !!profile,
    profileData: profile ? {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      created_at: profile.created_at
    } : null,
    role: profile?.role, 
    isAdmin: Boolean(isAdmin),
    rawRoleMatch: profile?.role === 'admin',
    userExists: !!user,
    userId: user?.id,
    sessionActive: !!session
  });
  
  // Helper function to check Supabase connection status
  const checkSupabaseConnection = async () => {
    console.group('[Auth] Supabase Connection Check');
    try {
      console.log('[Auth] Testing Supabase connection');
      // Try a simple query to test connection
      const startTime = performance.now();
      const { error } = await supabase.from('profiles').select('count').limit(1);
      const duration = (performance.now() - startTime).toFixed(2);
      
      if (error) {
        console.error('[Auth] Supabase connection test failed:', error);
        console.error('[Auth] Connection error details:', {
          message: error.message,
          code: error.code
        });
        return false;
      } else {
        console.log(`[Auth] Supabase connection successful (${duration}ms)`);
        return true;
      }
    } catch (error: any) {
      console.error('[Auth] Exception testing Supabase connection:', error);
      return false;
    } finally {
      console.groupEnd();
    }
  };
  
  // Additional admin role check to ensure consistency
  useEffect(() => {
    if (profile) {
      // Add a verification log when profile changes
      console.log(`[Auth] Admin status verified: User ${profile.id} has role '${profile.role}', isAdmin=${isAdmin}`);
      
      // Log browser storage state for debugging
      try {
        console.group('[Auth] Storage State');
        console.log('[Auth] localStorage auth keys:', 
          Object.keys(localStorage)
            .filter(key => key.includes('auth') || key.includes('supabase'))
        );
        console.log('[Auth] sessionStorage auth keys:', 
          Object.keys(sessionStorage)
            .filter(key => key.includes('auth') || key.includes('supabase'))
        );
        console.groupEnd();
      } catch (e) {
        console.warn('[Auth] Unable to access storage:', e);
      }
    } else if (user && !profile && !isLoading && recoveryAttempts === 0) {
      // Only attempt one recovery - fetchProfile will create profile if missing
      console.log('[Auth] User exists but profile is null, attempting single recovery fetch');
      setRecoveryAttempts(1);
      fetchProfile(user.id);
    }
  }, [profile, isAdmin, user, recoveryAttempts]);
  
  // Add debug logging for auth state
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.group('[Auth] Context State');
      console.log('[Auth] User:', user ? `${user.email} (${user.id})` : 'Not logged in');
      console.log('[Auth] Profile:', profile ? `Role: ${profile.role}` : 'No profile loaded');
      console.log('[Auth] IsAdmin:', isAdmin);
      console.log('[Auth] IsLoading:', isLoading);
      console.groupEnd();
    }
  }, [user, profile, isAdmin, isLoading]);

  const value = {
    user,
    profile,
    session,
    isLoading,
    isAdmin,
    isClient,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
