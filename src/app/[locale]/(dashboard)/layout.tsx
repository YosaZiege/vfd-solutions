"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import ResponsiveNavbar, {
  MobileHeader,
} from "@/app/components/ResponsiveNavbar";
import Image from "next/image";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Wait for loading to complete
    if (isLoading) return;

    // If no user after loading, redirect to login
    if (!user) {
      console.log("[DashboardLayout] No user, redirecting to login");
      // Use replace to avoid back button issues
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  // Show loading spinner while checking auth
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-gray-900">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  // Don't render dashboard if no user
  if (!user) {
    return null;
  }

  return (
    <div className="flex h-full min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Desktop sidebar only */}
      <ResponsiveNavbar />

      {/* Main content area */}
      <div className="flex w-full flex-1 flex-col lg:pl-60 xl:pl-64">
        {/* Mobile header - part of content flow */}
        <MobileHeader />

        {/* Main content */}
        <main className="flex-1 p-3 sm:p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
