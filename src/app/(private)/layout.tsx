import { Toaster } from "sonner";
import { Navigation } from "@/components/layout/navigation";
import { requireAdmin } from "@/lib/supabase/server";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { name, unit } = await requireAdmin();
  return (
    <Navigation name={name} unit={unit.name}>
      {children}
      <Toaster richColors closeButton position="bottom-right" />
    </Navigation>
  );
}
