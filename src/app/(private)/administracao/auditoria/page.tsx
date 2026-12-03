import { Logs } from "@/features/audit/logs";

export default async function Page({
  searchParams,
}: PageProps<"/administracao/auditoria">) {
  return <Logs audit page={(await searchParams).page} />;
}
