import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { AppErrorComponent, NotFoundPage } from "@/lib/error-component";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";

function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('tl-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.setAttribute('data-theme','dark');}catch(e){};if('serviceWorker' in navigator && location.protocol.startsWith('http')){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){});});}",
          }}
        />
      </head>
      <body>
        <AuthProvider>
          {children}
          <Toaster richColors position="top-center" closeButton duration={3500} />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Touchline" },
      { name: "description", content: "Touchline — quotations, delivery notes, invoices and receipts." },
      { name: "theme-color", content: "#1c1914" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=Great+Vibes&family=Source+Sans+3:wght@400;500;600;700&display=swap",
      },
      { rel: "manifest", href: "/__app/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__app/icon-180.png" },
    ],
  }),
  errorComponent: (props) => (
    <RootLayout>
      <AppErrorComponent {...props} />
    </RootLayout>
  ),
  notFoundComponent: () => (
    <RootLayout>
      <NotFoundPage />
    </RootLayout>
  ),
  component: () => (
    <RootLayout>
      <Outlet />
    </RootLayout>
  ),
});
