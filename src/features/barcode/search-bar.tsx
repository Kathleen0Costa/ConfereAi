"use client";

import { useRouter } from "next/navigation";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Scanner } from "./scanner";

export function SearchBar({
  path,
  query = "",
  lookup = false,
  autoOpen = false,
  children,
}: {
  path: string;
  query?: string;
  lookup?: boolean;
  autoOpen?: boolean;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <form action={path} className="card filters">
      <div className="search-line">
        <label htmlFor="asset-search">
          {lookup ? "Número patrimonial" : "Buscar bens"}
          <input
            id="asset-search"
            name="q"
            defaultValue={query}
            autoComplete="off"
            maxLength={120}
            placeholder={
              lookup
                ? "Digite o patrimônio"
                : "Patrimônio atual, anterior ou descrição"
            }
          />
        </label>
        <Button>
          <MagnifyingGlass size={18} /> Buscar
        </Button>
        <Scanner
          autoOpen={autoOpen}
          onCode={(code) => {
            if (
              window.dispatchEvent(
                new Event("patrimony-scan", { cancelable: true }),
              )
            ) {
              router.push(
                `${path}?q=${encodeURIComponent(code.trim())}&scan=1`,
              );
            }
          }}
        />
      </div>
      {children}
    </form>
  );
}
