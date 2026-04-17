'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SubmissionsRedirect() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the unified library page
    router.push('/dashboard/library');
  }, [router]);

  return (
    <div className="flex justify-center items-center h-screen">
      <div className="text-center">
        <h2 className="text-lg font-medium">Redirecting to Library...</h2>
        <div className="mt-4 h-8 w-8 mx-auto animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
      </div>
    </div>
  );
}
