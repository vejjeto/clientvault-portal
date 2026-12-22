import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClientVault Portal — Multi-Tenant White-Label Client Portal",
  description:
    "Portal multi-tenant white-label con Magic Links sin contraseña, checklists documentales mensuales, RBAC y auditoría inmutable.",
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('cv-theme');var d=s?s==='dark':true;document.documentElement.classList.toggle('dark',d);}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static zero-FOUC theme bootstrap */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased dark:bg-[#09090b] dark:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
