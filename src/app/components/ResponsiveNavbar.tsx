"use client";

import { Fragment, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useTranslations } from 'next-intl';
import DashboardNavigation from "./DashboardNavigation";
import LanguageSwitcher from "./LanguageSwitcher";
import {
  Bars3Icon,
  XMarkIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
  MoonIcon,
  SunIcon,
} from "@heroicons/react/24/outline";

export default function ResponsiveNavbar() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const t = useTranslations('auth');

  // Debug logging
  console.log("[ResponsiveNavbar] Auth state:", {
    hasUser: !!user,
    hasProfile: !!profile,
    userEmail: user?.email,
    profileRole: profile?.role,
    profileData: profile,
  });

  const handleThemeToggle = () => {
    console.log("Toggle button clicked! Current theme:", theme);
    toggleTheme();
  };

  if (!user) {
    return null;
  }

  return (
    <>
      {/* Mobile sidebar */}
      <Transition.Root show={sidebarOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50 lg:hidden"
          onClose={setSidebarOpen}
        >
          <Transition.Child
            as={Fragment}
            enter="transition-opacity ease-linear duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-300"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-gray-900/80 dark:bg-gray-950/90" />
          </Transition.Child>

          <div className="fixed inset-0 flex">
            <Transition.Child
              as={Fragment}
              enter="transition ease-in-out duration-300 transform"
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave="transition ease-in-out duration-300 transform"
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <Dialog.Panel className="relative mr-12 sm:mr-16 flex w-full max-w-[280px] sm:max-w-xs flex-1">
                <div className="absolute left-full top-0 flex w-12 sm:w-16 justify-center pt-5">
                  <button
                    type="button"
                    className="-m-2.5 p-2.5"
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className="sr-only">Close sidebar</span>
                    <XMarkIcon
                      className="h-6 w-6 text-white"
                      aria-hidden="true"
                    />
                  </button>
                </div>
                <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white dark:bg-gray-900 px-4 sm:px-6 pb-4 ring-1 ring-gray-200 dark:ring-gray-700">
                  <div className="flex h-14 sm:h-16 shrink-0 items-center">
                    <Link
                      href="/dashboard"
                      className="flex items-center"
                      onClick={() => setSidebarOpen(false)}
                    >
                      <img
                        src="/vfd.png"
                        alt="VFD Logo"
                        className="h-8 sm:h-10 w-auto"
                      />
                    </Link>
                  </div>
                  <nav className="flex flex-1 flex-col">
                    <DashboardNavigation
                      onNavigate={() => setSidebarOpen(false)}
                    />
                    <div className="mt-auto border-t border-gray-200 dark:border-gray-700 pt-4">
                      <div className="flex items-center gap-x-3 px-2 py-2">
                        <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
                          {profile?.avatar_url ? (
                            <img
                              src={profile.avatar_url}
                              alt={profile.full_name || "User"}
                              className="h-7 w-7 sm:h-8 sm:w-8 rounded-full"
                            />
                          ) : (
                            <UserCircleIcon className="h-5 w-5 sm:h-6 sm:w-6 text-gray-500 dark:text-gray-400" />
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs sm:text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                            {profile?.full_name || "User"}
                          </span>
                          <span className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 truncate">
                            {profile?.role
                              ? `${profile.role
                                  .charAt(0)
                                  .toUpperCase()}${profile.role.slice(1)}`
                              : "No Role"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          console.log("[Mobile Sidebar] Logout clicked");
                          signOut();
                        }}
                        className="mt-2 flex w-full items-center gap-x-2 sm:gap-x-3 rounded-md p-2 text-xs sm:text-sm font-semibold leading-6 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <ArrowRightOnRectangleIcon
                          className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-gray-400 dark:text-gray-500"
                          aria-hidden="true"
                        />
                        {t('signOut')}
                      </button>
                    </div>
                  </nav>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition.Root>

      {/* Static sidebar for desktop */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-10 lg:flex lg:w-60 xl:w-64 lg:flex-col">
        <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 lg:px-5 xl:px-6">
          <div className="flex h-16 shrink-0 items-center justify-between">
            <Link href="/dashboard" className="flex items-center">
              <img src="/vfd.png" alt="VFD Logo" className="h-10 w-auto" />
            </Link>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <button
                onClick={handleThemeToggle}
                className="rounded-md p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                title={
                  theme === "dark"
                    ? "Switch to light mode"
                    : "Switch to dark mode"
                }
              >
                {theme === "dark" ? (
                  <SunIcon className="h-5 w-5" />
                ) : (
                  <MoonIcon className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
          <nav className="flex flex-1 flex-col">
            <ul role="list" className="flex flex-1 flex-col gap-y-7">
              <li>
                <DashboardNavigation />
              </li>
            </ul>
            <div className="mt-auto border-t border-gray-200 dark:border-gray-700 pt-4 pb-4">
              <div className="flex items-center gap-x-3 px-2 py-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.full_name || "User"}
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <UserCircleIcon className="h-6 w-6 text-gray-500 dark:text-gray-400" />
                  )}
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    {profile?.full_name ?? "User"}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {profile?.role
                      ? `${profile.role
                          .charAt(0)
                          .toUpperCase()}${profile.role.slice(1)}`
                      : "No Role"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  console.log("[Desktop Sidebar] Logout clicked");
                  signOut();
                }}
                className="mt-2 flex w-full items-center gap-x-3 rounded-md p-2 text-sm font-semibold leading-6 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
              >
                <ArrowRightOnRectangleIcon
                  className="h-6 w-6 shrink-0 text-gray-400 dark:text-gray-500"
                  aria-hidden="true"
                />
                {t('signOut')}
              </button>
            </div>
          </nav>
        </div>
      </div>
    </>
  );
}

// Export mobile header as a separate component
export function MobileHeader() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const t = useTranslations('auth');

  const handleThemeToggle = () => {
    console.log("Mobile toggle button clicked! Current theme:", theme);
    toggleTheme();
  };

  return (
    <>
      {/* Mobile sidebar overlay - triggered from header */}
      <Transition.Root show={sidebarOpen} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50 lg:hidden"
          onClose={setSidebarOpen}
        >
          <Transition.Child
            as={Fragment}
            enter="transition-opacity ease-linear duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-300"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-gray-900/80" />
          </Transition.Child>

          <div className="fixed inset-0 flex">
            <Transition.Child
              as={Fragment}
              enter="transition ease-in-out duration-300 transform"
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave="transition ease-in-out duration-300 transform"
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <Dialog.Panel className="relative mr-12 sm:mr-16 flex w-full max-w-[280px] sm:max-w-xs flex-1">
                <div className="absolute left-full top-0 flex w-12 sm:w-16 justify-center pt-5">
                  <button
                    type="button"
                    className="-m-2.5 p-2.5"
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className="sr-only">Close sidebar</span>
                    <XMarkIcon
                      className="h-6 w-6 text-white"
                      aria-hidden="true"
                    />
                  </button>
                </div>
                <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white dark:bg-gray-900 px-4 sm:px-6 pb-4 ring-1 ring-gray-200 dark:ring-gray-700">
                  <div className="flex h-14 sm:h-16 shrink-0 items-center">
                    <Link
                      href="/dashboard"
                      className="flex items-center"
                      onClick={() => setSidebarOpen(false)}
                    >
                      <img
                        src="/vfd.png"
                        alt="VFD Logo"
                        className="h-8 sm:h-10 w-auto"
                      />
                    </Link>
                  </div>
                  <nav className="flex flex-1 flex-col">
                    <DashboardNavigation
                      onNavigate={() => setSidebarOpen(false)}
                    />

                    {/* User profile section in mobile sidebar */}
                    <div className="mt-auto border-t border-gray-200 dark:border-gray-700 pt-4">
                      <div className="flex items-center gap-x-3 px-2 py-2">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
                          {profile?.avatar_url ? (
                            <img
                              src={profile.avatar_url}
                              alt={profile.full_name || user?.email || "User"}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                          ) : (
                            <UserCircleIcon className="h-6 w-6 text-gray-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate block">
                            {profile?.full_name || user?.email || "User"}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400 truncate block">
                            {profile?.role
                              ? `${profile.role
                                  .charAt(0)
                                  .toUpperCase()}${profile.role.slice(1)}`
                              : "No Role"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          console.log("[Mobile Header Sidebar] Logout clicked");
                          setSidebarOpen(false);
                          signOut();
                        }}
                        className="mt-2 flex w-full items-center gap-x-3 rounded-md p-2 text-sm font-semibold leading-6 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <ArrowRightOnRectangleIcon
                          className="h-6 w-6 shrink-0 text-gray-400 dark:text-gray-500"
                          aria-hidden="true"
                        />
                        {t('signOut')}
                      </button>
                    </div>
                  </nav>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition.Root>

      {/* Mobile sticky header */}
      <div className="sticky top-0 z-40 flex h-14 sm:h-16 shrink-0 items-center gap-x-3 sm:gap-x-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 sm:px-4 shadow-sm lg:hidden">
        <button
          type="button"
          className="-m-2 p-2 text-gray-700 dark:text-gray-300"
          onClick={() => setSidebarOpen(true)}
        >
          <span className="sr-only">Open sidebar</span>
          <Bars3Icon className="h-6 w-6" aria-hidden="true" />
        </button>

        <div className="flex flex-1 items-center justify-between gap-x-3 sm:gap-x-6 min-w-0">
          <div className="flex items-center gap-x-2 sm:gap-x-4 min-w-0">
            <Link href="/dashboard" className="flex items-center">
              <img
                src="/vfd.png"
                alt="VFD Logo"
                className="h-8 sm:h-9 w-auto"
              />
            </Link>
          </div>
          <div className="flex items-center gap-x-2 sm:gap-x-3">
            <LanguageSwitcher />
            <button
              onClick={handleThemeToggle}
              className="rounded-md p-1.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
              title={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {theme === "dark" ? (
                <SunIcon className="h-5 w-5" />
              ) : (
                <MoonIcon className="h-5 w-5" />
              )}
            </button>
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || "User"}
                  className="h-7 w-7 sm:h-8 sm:w-8 rounded-full object-cover"
                />
              ) : (
                <UserCircleIcon className="h-5 w-5 sm:h-6 sm:w-6 text-gray-500" />
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
