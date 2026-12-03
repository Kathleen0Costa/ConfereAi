import { AssetSearch } from "@/features/assets/asset-search";

export default async function Page({ searchParams }: PageProps<"/patrimonio">) {
  return <AssetSearch params={await searchParams} path="/patrimonio" />;
}
