import { SiteHeader } from "@/components/dipp/site-header";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 pt-8 pb-18 sm:px-6 sm:pt-10">
        {children}
      </main>
    </>
  );
}
