'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Admin Dashboard Page
 * This component now redirects to the main dashboard since admin functionality 
 * has been consolidated into the main dashboard
 */
export default function AdminDashboard() {
  const router = useRouter();
  
  // Redirect to the main dashboard
  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);
  
  // Return null as this component only handles redirection
  return null;
}
