import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ClientOnly,
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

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

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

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
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MAGNETOSPHERE / EARTH NOW" },
      { name: "description", content: "Inspect NOAA live solar wind, IGRF-14 magnetic poles and South Atlantic Anomaly, NASA EPIC Earth photographs, GOES satellite imagery and X-ray activity." },
      { name: "author", content: "Magnetosphere Observatory" },
      { property: "og:title", content: "MAGNETOSPHERE / EARTH NOW" },
      { property: "og:description", content: "Real Earth observations, space-weather measurements, magnetic models and clear scientific provenance." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://svyable.github.io/magnetosphere/" },
      { property: "og:image", content: "https://svyable.github.io/magnetosphere/social/magnetosphere-earth-v2.jpg" },
      { property: "og:image:secure_url", content: "https://svyable.github.io/magnetosphere/social/magnetosphere-earth-v2.jpg" },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Earth with turquoise schematic magnetic field lines, a purple South Atlantic low-field overlay and a marked north dip pole, based on the IGRF-14 2025 model and historical NASA-origin textures." },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "MAGNETOSPHERE / EARTH NOW" },
      { name: "twitter:description", content: "See the invisible. Explore live space weather and Earth's magnetic environment." },
      { name: "twitter:image", content: "https://svyable.github.io/magnetosphere/social/magnetosphere-earth-v2.jpg" },
      { name: "twitter:image:alt", content: "Earth with turquoise schematic magnetic field lines, a purple South Atlantic low-field overlay and a marked north dip pole, based on the IGRF-14 2025 model and historical NASA-origin textures." },
    ],
    links: [
      { rel: "canonical", href: "https://svyable.github.io/magnetosphere/" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Barlow:wght@400;500&display=swap" },
      { rel: "icon", href: import.meta.env.BASE_URL + "favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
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

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {/* Keep the static Pages shell and first client render identical across deep links. */}
      <ClientOnly><Outlet /></ClientOnly>
    </QueryClientProvider>
  );
}