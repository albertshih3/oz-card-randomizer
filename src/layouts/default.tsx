import { Navbar } from "@/components/navbar";
import { PageTransition } from "@/components/page-transition";

export default function DefaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--md-sys-color-background)] text-[var(--md-sys-color-on-background)]">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl grow px-4 pt-4 sm:px-6 md:pt-8">
        <PageTransition>{children}</PageTransition>
      </main>
      <footer className="flex w-full items-center justify-center px-4 py-5">
        <p className="text-label-medium text-[var(--md-sys-color-on-surface-variant)]">
          © {new Date().getFullYear()} Oakland Zoo. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
