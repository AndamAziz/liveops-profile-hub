import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { LevelInfoHost } from "@/components/kt/level-info-host";
import { NetworkStatus } from "@/components/kt/network-status";
import { IosInstallHint } from "@/components/kt/ios-install-hint";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { APP_LOGIN_INTERCEPT } from "@/lib/app-login";
import { screenshotAllowed, useSecureScreen } from "@/lib/secure-screen";
import { registerServiceWorker } from "@/lib/push";
import { onSessionSaved } from "@/lib/clock-skew";

const NATIVE_SHELL_CLASS =
  "(function(){var c=document.documentElement.classList,n=navigator;if(window.KurdTikNative||/KurdTikAndroid\\//.test(n.userAgent))c.add('kt-native');if(/KurdTikPlay\\b/.test(n.userAgent))c.add('kt-play');if(/iP(hone|ad|od)/.test(n.userAgent)||(n.platform==='MacIntel'&&n.maxTouchPoints>1))c.add('kt-ios');if(n.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))c.add('kt-standalone')})()";

/** CSS width, height and pixel ratio of each iPhone with a launch picture in public/splash. */
const IPHONE_SPLASH: [number, number, number][] = [
  [440, 956, 3],
  [430, 932, 3],
  [428, 926, 3],
  [414, 896, 3],
  [414, 896, 2],
  [414, 736, 3],
  [402, 874, 3],
  [393, 852, 3],
  [390, 844, 3],
  [375, 812, 3],
  [375, 667, 2],
  [320, 568, 2],
];

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * A tab opened before a deploy still asks for the previous build's page files, which are gone.
 * Those load errors are fixed by loading the current build, so the page reloads itself once.
 */
const STALE_BUILD =
  /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError|Loading chunk|Unable to preload CSS|Failed to fetch module|reading 'component'/i;
const RELOADED_AT = "kurd-tik-stale-reload-at";
function reloadForNewBuild() {
  if (typeof window === "undefined") return false;
  const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0);
  if (Date.now() - last < 30_000) return false; // already tried: show the error instead of looping
  sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  window.location.reload();
  return true;
}

const RETRIED_AT = "kurd-tik-error-retry-at";
/** True when the page already retried itself in the last 20 seconds (then the error shows). */
function retriedRecently() {
  if (typeof window === "undefined") return true;
  const last = Number(sessionStorage.getItem(RETRIED_AT) ?? 0);
  if (Date.now() - last < 20_000) return true;
  sessionStorage.setItem(RETRIED_AT, String(Date.now()));
  return false;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const stale = STALE_BUILD.test(error instanceof Error ? error.message : String(error));
  useEffect(() => {
    if (stale && reloadForNewBuild()) return undefined;
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    // A passing failure (the phone just woke up, the server was busy for a moment): try the
    // page again by itself once, a second later, before asking the person to.
    if (!retriedRecently()) {
      const timer = setTimeout(() => {
        void router.invalidate();
        reset();
      }, 1200);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [error, stale, router, reset]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (stale) return window.location.reload();
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
      },
      { name: "theme-color", content: "#0b0b10" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Kurd Tik" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "format-detection", content: "telephone=no" },
      { title: "Kurd Tik" },
      {
        name: "description",
        content: "Kurd Tik — short videos, LIVE and PK battles from Kurdish creators.",
      },
      { name: "author", content: "Kurd Tik" },
      { property: "og:title", content: "Kurd Tik" },
      { property: "og:description", content: "Kurd Tik community and live entertainment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico?v=2", type: "image/x-icon" },
      { rel: "icon", href: "/icon-192.png?v=2", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=2" },
      { rel: "manifest", href: "/manifest.webmanifest?v=3" },
      // iPhone home-screen app: launch pictures (iOS shows a blank screen without one).
      ...IPHONE_SPLASH.map(([w, h, d]) => ({
        rel: "apple-touch-startup-image",
        href: `/splash/iphone-${w * d}x${h * d}.png`,
        media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)`,
      })),
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Vazirmatn:wght@400;500;600;700;800;900&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        {/* The Android app already keeps the page clear of the system bars; without this the
            WebView's own safe-area insets would add that space a second time. */}
        <script dangerouslySetInnerHTML={{ __html: NATIVE_SHELL_CLASS }} />
        {/* Must run before any app code: a Google sign-in started by the Android app returns
            here with the session in the URL, which belongs to the app, not this browser. */}
        <script dangerouslySetInnerHTML={{ __html: APP_LOGIN_INTERCEPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const lastIdentity = useRef<string | null>(null);
  // Screenshots and screen recording are allowed everywhere (SCREEN_PROTECTION is off).
  const pathname = useRouterState({ select: (st) => st.location.pathname });
  useSecureScreen(!screenshotAllowed(pathname));
  // Browsers cannot block screenshots; at least videos and LIVE pictures refuse "Save video" there.
  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.("video, .kt-room, .kt-live-pk") && !screenshotAllowed(location.pathname))
        e.preventDefault();
    };
    document.addEventListener("contextmenu", onMenu);
    return () => document.removeEventListener("contextmenu", onMenu);
  }, []);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // A phone with a wrong clock: keep the stored expiry in its own terms (src/lib/clock-skew.ts).
      onSessionSaved(event, session?.access_token ?? null);
      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.setItem("kurd-tik-recovery-at", String(Date.now()));
        return;
      }
      if (event === "INITIAL_SESSION") {
        lastIdentity.current = session?.user.id ?? null;
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      const nextIdentity = session?.user.id ?? null;
      if (event === "SIGNED_OUT" || nextIdentity !== lastIdentity.current) {
        void queryClient.cancelQueries();
        queryClient.clear();
        void supabase.removeAllChannels();
      }
      lastIdentity.current = nextIdentity;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);
  // Push notifications: the service worker shows them; a tapped one opens its page in this tab.
  useEffect(() => {
    registerServiceWorker();
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | null;
      if (d?.type === "kt-open" && typeof d.url === "string" && d.url.startsWith("/"))
        router.history.push(d.url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);
  // Vite reports a page file it could not preload (usually a deploy happened): load the new build.
  useEffect(() => {
    const onPreloadError = (e: Event) => {
      if (reloadForNewBuild()) e.preventDefault();
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <I18nProvider>
        <Outlet />
        <LevelInfoHost />
        <NetworkStatus />
        <IosInstallHint pathname={pathname} />
      </I18nProvider>
    </QueryClientProvider>
  );
}
