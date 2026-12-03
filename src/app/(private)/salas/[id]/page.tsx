import { Catalog } from "@/features/catalog/catalog";

export default async function Page({ params }: PageProps<"/salas/[id]">) {
  return <Catalog kind="salas" id={(await params).id} />;
}
