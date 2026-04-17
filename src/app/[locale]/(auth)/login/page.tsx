"use client";

import { useState, useEffect } from "react";
import { Auth } from "@supabase/auth-ui-react";
import { ThemeSupa } from "@supabase/auth-ui-shared";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useTranslations, useLocale } from "next-intl";
import Image from "next/image";

export default function Login() {
  const router = useRouter();
  const t = useTranslations();
  const locale = useLocale();
  const [redirectUrl, setRedirectUrl] = useState("");
  const [checking, setChecking] = useState(true);

  // Set redirect URL on client-side only
  useEffect(() => {
    let mounted = true;

    setRedirectUrl(`${window.location.origin}/dashboard`);

    // Check if user is already signed in
    const checkSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!mounted) return;

        if (session?.user) {
          console.log("[Login] User already authenticated");
          // Verify session is valid by checking expiry
          const expiresAt = session.expires_at ? session.expires_at * 1000 : 0;
          const now = Date.now();

          if (expiresAt > now) {
            // Valid session, redirect to dashboard
            router.replace("/dashboard");
            return;
          } else {
            // Session expired, sign out
            console.log("[Login] Session expired, signing out");
            await supabase.auth.signOut();
          }
        }
      } catch (error) {
        console.error("[Login] Error checking session:", error);
      } finally {
        if (mounted) setChecking(false);
      }
    };

    checkSession();

    // Auth state change listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      console.log(`[Login] Auth event: ${event}`);

      if (event === "SIGNED_IN" && session) {
        // Small delay to ensure profile is created
        setTimeout(() => {
          router.replace("/dashboard");
        }, 500);
      }

      if (event === "SIGNED_OUT") {
        setChecking(false);
      }
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [router]);

  // Show loading while checking session
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div
      key="vfd-login-page"
      className="flex min-h-screen flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 py-6 px-4 sm:py-12 sm:px-6 lg:px-8"
    >
      <div className="w-full sm:mx-auto sm:w-full sm:max-w-md">
        <div className="mx-auto flex justify-center">
          <Image
            src="/vfd.png"
            alt="VFD Solutions Documentation Platform"
            width={200}
            height={60}
            priority
          />
        </div>
        <p className="mt-2 text-center text-xs sm:text-sm text-gray-600 dark:text-gray-400">
          {locale === 'fr' ? 'Connectez-vous pour accéder à la documentation' : 'Sign in to access documentation and troubleshooting'}
        </p>
      </div>

      <div className="mt-6 sm:mt-8 w-full sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-gray-800 py-6 px-4 shadow sm:rounded-lg sm:py-8 sm:px-10">
          <style jsx global>{`
            .supabase-auth-ui_ui-input {
              color: #111827 !important;
            }
            .dark .supabase-auth-ui_ui-input {
              color: #f3f4f6 !important;
              background-color: #1f2937 !important;
              border-color: #4b5563 !important;
            }
            .dark .supabase-auth-ui_ui-input::placeholder {
              color: #9ca3af !important;
            }
            .dark .supabase-auth-ui_ui-label {
              color: #d1d5db !important;
            }
            .dark .supabase-auth-ui_ui-anchor {
              color: #60a5fa !important;
            }
            .dark .supabase-auth-ui_ui-anchor:hover {
              color: #93c5fd !important;
            }
          `}</style>
          <Auth
            supabaseClient={supabase}
            appearance={{
              theme: ThemeSupa,
              variables: {
                default: {
                  colors: {
                    brand: "#3b82f6",
                    brandAccent: "#2563eb",
                  },
                },
              },
            }}
            providers={[]}
            redirectTo={redirectUrl}
            onlyThirdPartyProviders={false}
            magicLink={true}
            localization={{
              variables: {
                sign_in: {
                  email_label: locale === 'fr' ? "Adresse email" : "Email address",
                  password_label: locale === 'fr' ? "Mot de passe" : "Password",
                  email_input_placeholder: locale === 'fr' ? "Votre adresse email professionnelle" : "Your work email address",
                  password_input_placeholder: locale === 'fr' ? "Votre mot de passe" : "Your secure password",
                  button_label: locale === 'fr' ? "Se connecter" : "Sign in to account",
                  loading_button_label: locale === 'fr' ? "Connexion en cours..." : "Signing in ...",
                },
                sign_up: {
                  email_label: locale === 'fr' ? "Adresse email" : "Email address",
                  password_label: locale === 'fr' ? "Créer un mot de passe" : "Create a password",
                  email_input_placeholder: locale === 'fr' ? "Votre adresse email professionnelle" : "Your work email address",
                  password_input_placeholder: locale === 'fr' ? "Créer un mot de passe sécurisé" : "Create a strong password",
                  button_label: locale === 'fr' ? "Créer un compte" : "Create account",
                  loading_button_label: locale === 'fr' ? "Création du compte..." : "Creating account ...",
                },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
