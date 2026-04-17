"use client";

import { ReactNode, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";

interface DashboardContainerProps {
  children: ReactNode;
  /**
   * If true, only admin users can access this page
   */
  adminOnly?: boolean;
  /**
   * Array of roles allowed to access this page
   */
  allowedRoles?: ("admin" | "electrician" | "supervisor")[];
  /**
   * Title of the dashboard section
   */
  title?: string;
  /**
   * Description of the dashboard section
   */
  description?: string;
}

/**
 * Container component for dashboard pages with role-based access control
 * Automatically redirects unauthorized users and shows loading states
 */
export default function DashboardContainer({
  children,
  adminOnly = false,
  allowedRoles,
  title,
  description,
}: DashboardContainerProps) {
  const { user, profile, isAdmin, isLoading } = useAuth();
  const router = useRouter();
  const [isRedirecting, setIsRedirecting] = useState(false);

  // Log authentication info (in development only) - must be before any conditional returns
  useEffect(() => {
    if (process.env.NODE_ENV === "development") {
      console.group("DashboardContainer Auth Check");
      console.log("[DashboardContainer] User ID:", user?.id);
      console.log(
        "[DashboardContainer] Profile:",
        profile ? `Role: ${profile.role}` : "No profile"
      );
      console.log("[DashboardContainer] Is Admin:", isAdmin);
      console.log("[DashboardContainer] Admin Only Required:", adminOnly);
      console.log(
        "[DashboardContainer] Allowed Roles:",
        allowedRoles || "No role restriction"
      );
      console.groupEnd();
    }
  }, [user, profile, isAdmin, adminOnly, allowedRoles]);

  // Redirect if not logged in - using useEffect to avoid setState during render
  useEffect(() => {
    if (!isLoading && (!user || !profile)) {
      setIsRedirecting(true);
      router.push("/login");
    }
  }, [isLoading, user, profile, router]);

  // If still loading auth state or redirecting, show loading spinner
  if (isLoading || isRedirecting) {
    return (
      <div className="flex h-full w-full items-center justify-center p-8">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  // Return null if no user/profile (redirect is happening)
  if (!user || !profile) {
    return null;
  }

  // Check admin-only access with better error reporting
  if (adminOnly) {
    // More explicit admin check with detailed logging
    console.log("[DashboardContainer] Checking admin access:", {
      adminOnly,
      isAdmin,
      profileRole: profile?.role,
      userId: user?.id,
    });

    if (!isAdmin) {
      console.error(
        "[DashboardContainer] Access denied: Admin privileges required, but isAdmin is false"
      );
      return (
        <div className="p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
            <svg
              className="h-6 w-6 text-red-600 dark:text-red-400"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
              />
            </svg>
          </div>
          <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-gray-100">
            Access Denied
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            You need administrator privileges to access this page.
          </p>
          <div className="mt-4 text-xs text-gray-400 dark:text-gray-500 text-left p-3 border border-gray-200 dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-800">
            <p>
              <strong>Debug Info:</strong>
            </p>
            <p>User ID: {user?.id || "Unknown"}</p>
            <p>Current role: {profile?.role || "Unknown"}</p>
            <p>Admin check result: {isAdmin ? "true" : "false"}</p>
          </div>
        </div>
      );
    }
  }

  // Check allowed roles with more detailed feedback
  if (
    allowedRoles &&
    profile?.role &&
    !allowedRoles.includes(profile.role as any)
  ) {
    console.error(
      `[DashboardContainer] Access denied: User role ${profile.role} not in allowed roles:`,
      allowedRoles
    );
    return (
      <div className="p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
          <svg
            className="h-6 w-6 text-red-600 dark:text-red-400"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
        </div>
        <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-gray-100">
          Access Denied
        </h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          You do not have the required role to access this page.
        </p>
        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
          Current role: {profile?.role || "Unknown"}
        </p>
      </div>
    );
  }

  return (
    <div>
      {(title || description) && (
        <div className="mb-6">
          {title && (
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {title}
            </h1>
          )}
          {description && (
            <p className="text-gray-600 dark:text-gray-400">{description}</p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
