import { AssetSearch } from "@/features/assets/asset-search";

export default async function Page({ searchParams }: PageProps<"/consulta">) {
  return <AssetSearch params={await searchParams} path="/consulta" />;
}
