import type { ReactNode } from "react";

import { ThemeSwitcher } from "./_components/header/theme-switcher";

export default function Layout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="[--dashboard-header-height:--spacing(12)] flex min-h-svh min-w-0 flex-col">
      <header className="flex h-12 shrink-0 items-center justify-end border-b px-4 lg:px-6">
        <ThemeSwitcher />
      </header>
      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden p-4 has-data-[content-padding=false]:p-0 md:p-6 md:has-data-[content-padding=false]:p-0">
        {children}
      </div>
    </div>
  );
}
