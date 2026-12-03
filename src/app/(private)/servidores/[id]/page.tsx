import { Catalog } from "@/features/catalog/catalog";

export default async function Page({ params }: PageProps<"/servidores/[id]">) {
  return <Catalog kind="servidores" id={(await params).id} />;
}
