"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DocumentsRedirect() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the new library page
    router.push("/dashboard/library");
  }, [router]);

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="text-center">
        <div className="mb-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto"></div>
        </div>
        <h2 className="text-lg font-medium text-gray-900 dark:text-gray-100">
          Redirecting to Library...
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Please wait while we redirect you to the updated library page.
        </p>
      </div>
    </div>
  );
}
