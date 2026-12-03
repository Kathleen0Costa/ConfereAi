import { Catalog } from "@/features/catalog/catalog";

export default async function Page({ params }: PageProps<"/complexos/[id]">) {
  return <Catalog kind="complexos" id={(await params).id} />;
}
