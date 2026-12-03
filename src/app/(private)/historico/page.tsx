import { Logs } from "@/features/audit/logs";

export default async function Page({ searchParams }: PageProps<"/historico">) {
  return <Logs page={(await searchParams).page} />;
}
