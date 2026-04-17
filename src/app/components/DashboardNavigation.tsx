"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslations } from 'next-intl';
import {
  HomeIcon,
  DocumentTextIcon,
  ChatBubbleLeftRightIcon,
  DocumentPlusIcon,
  UserCircleIcon,
  Cog6ToothIcon,
  ArrowRightOnRectangleIcon,
  BuildingOffice2Icon,
  DocumentDuplicateIcon,
  ClipboardDocumentListIcon,
} from "@heroicons/react/24/outline";

interface NavigationItem {
  name: string;
  href: string;
  icon: React.ForwardRefExoticComponent<any>;
  roles?: string[];
  adminOnly?: boolean;
}

interface DashboardNavigationProps {
  onNavigate?: () => void;
}

/**
 * Dynamic dashboard navigation component that shows navigation items based on user role
 */
export default function DashboardNavigation({
  onNavigate,
}: DashboardNavigationProps = {}) {
  const { profile, isAdmin, signOut, user, isLoading } = useAuth();
  const pathname = usePathname();
  const t = useTranslations('nav');

  // More graceful handling of missing profile
  useEffect(() => {
    if (!isLoading && !profile && user) {
      console.warn(
        "[DashboardNav] User authenticated but profile missing - this should not happen"
      );
      // This could indicate a database issue or a new user without a profile
    }
  }, [isLoading, profile, user]);

  // Don't return null right away which can cause flash of no navigation
  // Instead rely on the parent component's authentication check

  const navigationItems: NavigationItem[] = [
    {
      name: t('dashboard'),
      href: "/dashboard",
      icon: HomeIcon,
    },
    {
      name: t('library'),
      href: "/dashboard/library",
      icon: DocumentTextIcon,
    },
    {
      name: t('aiAssistant'),
      href: "/dashboard/assistant",
      icon: ChatBubbleLeftRightIcon,
    },
    // Admin-only navigation items
    {
      name: t('clientManagement'),
      href: "/dashboard/admin/clients",
      icon: BuildingOffice2Icon,
      adminOnly: true,
    },
    {
      name: t('categories'),
      href: "/dashboard/admin/categories",
      icon: ClipboardDocumentListIcon,
      adminOnly: true,
    },
  ];

  // Add console log to help debug navigation filtering
  console.log("[DashboardNav] Navigation filtering:", {
    isAdmin,
    profileRole: profile?.role,
  });

  const filteredNavigation = navigationItems.filter((item) => {
    // Admin-only items
    if (item.adminOnly && !isAdmin) {
      console.log(`[DashboardNav] Filtering out admin-only item: ${item.name}`);
      return false;
    }

    // Role-restricted items
    if (item.roles && profile?.role && !item.roles.includes(profile.role)) {
      console.log(
        `[DashboardNav] Filtering out role-restricted item: ${item.name}`
      );
      return false;
    }

    return true;
  });

  // Ensure there are always basic navigation items available
  console.log(
    "[DashboardNav] Filtered navigation items:",
    filteredNavigation.map((n) => n.name)
  );

  const isActive = (path: string) => {
    if (path === "/dashboard") {
      return pathname === path;
    }
    return pathname?.startsWith(path);
  };

  return (
    <nav className="flex-1">
      <ul role="list" className="space-y-1">
        {filteredNavigation.map((item) => (
          <li key={item.name}>
            <Link
              href={item.href}
              className={`
                group flex gap-x-3 rounded-md p-2 text-sm font-semibold leading-6
                ${
                  isActive(item.href)
                    ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-blue-600 dark:hover:text-blue-400"
                }
              `}
              onClick={() => onNavigate?.()}
            >
              <item.icon
                className={`h-6 w-6 shrink-0 ${
                  isActive(item.href)
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-gray-400 dark:text-gray-500 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                }`}
                aria-hidden="true"
              />
              {item.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
