"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import DashboardContainer from "@/app/components/DashboardContainer";

export default function DashboardNotFound() {
  const { user, isLoading } = useAuth();

  // Log authentication status for debugging
  useEffect(() => {
    console.log("[Dashboard404] Auth status:", {
      isUserAuthenticated: !!user,
      userId: user?.id,
      isLoading,
    });
  }, [user, isLoading]);

  // If we're still loading auth state, show a loading indicator
  if (isLoading) {
    return (
      <DashboardContainer>
        <div className="flex justify-center items-center h-64">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
        </div>
      </DashboardContainer>
    );
  }

  return (
    <DashboardContainer>
      <div className="rounded-lg bg-white dark:bg-gray-800 p-8 shadow-md">
        <div className="mx-auto max-w-md text-center">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Page Not Found
          </h1>
          <p className="mt-4 text-lg text-gray-500 dark:text-gray-400">
            Sorry, we couldn&apos;t find the page you&apos;re looking for.
          </p>
          <div className="mt-8 flex justify-center">
            <Link
              href="/dashboard"
              className="rounded-md bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-500 dark:hover:bg-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      </div>
    </DashboardContainer>
  );
}
