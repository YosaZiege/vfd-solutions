"use client";

import { useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function NotFound() {
  // Check if the session is still valid on the 404 page
  useEffect(() => {
    const checkSession = async () => {
      try {
        // This just refreshes the session state without trying to log the user out
        const { data } = await supabase.auth.getSession();
        console.log(
          "[NotFound] Session status:",
          data.session ? "Active" : "None"
        );
      } catch (error) {
        console.error("[NotFound] Error checking session:", error);
      }
    };

    checkSession();
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 px-6 py-24 sm:py-32 lg:px-8">
      <div className="rounded-lg bg-white dark:bg-gray-800 p-8 shadow-md">
        <div className="sm:mx-auto sm:w-full sm:max-w-sm">
          <h1 className="mt-10 text-center text-2xl font-bold leading-9 tracking-tight text-gray-900 dark:text-gray-100">
            404 - Page Not Found
          </h1>
          <div className="mt-4 text-center text-sm text-gray-500 dark:text-gray-400">
            Sorry, we couldn&apos;t find the page you&apos;re looking for.
          </div>
        </div>

        <div className="mt-8 flex justify-center">
          <Link
            href="/dashboard"
            className="rounded-md bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
