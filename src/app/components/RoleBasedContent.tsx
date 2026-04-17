"use client";

import { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface RoleBasedContentProps {
  /**
   * Content to render for admin users
   */
  adminContent?: ReactNode;

  /**
   * Content to render for electrician users
   */
  electricianContent?: ReactNode;

  /**
   * Content to render for all authenticated users regardless of role
   */
  fallbackContent?: ReactNode;

  /**
   * Optional array of roles that are allowed to see this content
   * If not provided, content is visible to all authenticated users
   */
  allowedRoles?: ("admin" | "electrician" | "supervisor")[];
}

/**
 * Component that conditionally renders content based on user role
 * Use this for role-specific UI elements throughout the dashboard
 */
export default function RoleBasedContent({
  adminContent,
  electricianContent,
  fallbackContent,
  allowedRoles,
}: RoleBasedContentProps) {
  const { profile, isAdmin } = useAuth();

  // If no profile or not authenticated, show nothing
  if (!profile) return null;

  // Check if user role is in allowed roles if provided
  if (allowedRoles && !allowedRoles.includes(profile.role as any)) {
    return null;
  }

  // If user is admin and admin content is provided, show it
  if (isAdmin && adminContent) {
    return <>{adminContent}</>;
  }

  // If user is electrician (or any other role) and electrician content is provided, show it
  if (!isAdmin && electricianContent) {
    return <>{electricianContent}</>;
  }

  // Default fallback content for any authenticated user
  return fallbackContent ? <>{fallbackContent}</> : null;
}
