import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, Metrics, PageHeading } from "@/components/sections";
import { SearchBar } from "@/features/barcode/search-bar";
import { dataOrThrow, locations } from "@/lib/data";
import {
  assetStatus,
  brl,
  conservation,
  destination,
  identification,
} from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";
import { assetQuery, filterParams, filtersSchema } from "./queries";
import { AssetTable } from "./asset-table";
import { unlistedQuery } from "@/features/unlisted/queries";

export async function AssetSearch({
  params,
  path,
}: {
  params: Record<string, string | string[] | undefined>;
  path: string;
}) {
  const filters = filtersSchema.parse(params);
  const { db, unit } = await requireAdmin();
  const page = filters.page || 1;
  const pageSize = 25;
  const query = await assetQuery(filters);
  const showUnlisted =
    filters.status === "unlisted" || Boolean(filters.unidentified);
  const extrasQuery = showUnlisted ? await unlistedQuery(filters) : null;
  const [options, result, totalsResult, extras] = await Promise.all([
    locations(),
    query((page - 1) * pageSize, page * pageSize - 1, true),
    db.rpc("asset_totals", { unit_id: unit.id }),
    extrasQuery
      ? extrasQuery((page - 1) * pageSize, page * pageSize - 1)
      : null,
  ]);
  const rows = dataOrThrow(result);
  const totals = dataOrThrow(totalsResult) as { total: number; value: number };
  const values = result.totals!;
  const found = extras ? extras.count || 0 : values.count;
  const queryString = filterParams({ ...filters, page: undefined });
  const exportUrl =
    "/api/exportar?kind=" +
    (showUnlisted ? "unlisted" : "assets") +
    "&" +
    queryString;
  function pageLink(index: number) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(index));
    return path + "?" + params;
  }

  return (
    <>
      <PageHeading
        title={path === "/consulta" ? "Consulta patrimonial" : "Patrimônio"}
        description="Consulte a listagem oficial e os dados atuais de cada bem."
      />
      <SearchBar path={path} query={filters.q} key={queryString.toString()}>
        <div className="form-grid">
          <label>
            Complexo
            <select name="complex" defaultValue={filters.complex}>
              <option value="">Todos</option>
              {options.complexes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sala
            <select name="room" defaultValue={filters.room}>
              <option value="">Todas</option>
              {options.rooms.map((item) => (
                <option key={item.id} value={item.id}>
                  {
                    options.complexes.find(
                      (complex) => complex.id === item.complex_id,
                    )?.name
                  }{" "}
                  · {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Corresponsável
            <select name="employee" defaultValue={filters.employee}>
              <option value="">Todos</option>
              {options.employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.full_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Situação
            <select name="status" defaultValue={filters.status}>
              <option value="">Todas</option>
              <option value="located">Localizado</option>
              <option value="missing">Não localizado</option>
              <option value="pending">Pendente</option>
              <option value="unlisted">Fora da listagem</option>
            </select>
          </label>
        </div>
        <details
          open={Boolean(
            filters.condition ||
            filters.placement ||
            filters.min !== undefined ||
            filters.year,
          )}
        >
          <summary>Filtros avançados</summary>
          <div className="form-grid" style={{ marginTop: ".8rem" }}>
            <label>
              Patrimônio
              <input name="number" defaultValue={filters.number} />
            </label>
            <label>
              Descrição
              <input name="description" defaultValue={filters.description} />
            </label>
            <label>
              Conservação no SIAD
              <input name="original" defaultValue={filters.original} />
            </label>
            <label>
              Conservação atual
              <select name="condition" defaultValue={filters.condition}>
                <option value="">Todas</option>
                {Object.entries(conservation).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destinação
              <select name="placement" defaultValue={filters.placement}>
                <option value="">Todas</option>
                {Object.entries(destination).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Identificação
              <select name="label" defaultValue={filters.label}>
                <option value="">Todas</option>
                {Object.entries(identification).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Valor mínimo
              <input
                name="min"
                type="number"
                min="0"
                step=".01"
                defaultValue={filters.min}
              />
            </label>
            <label>
              Valor máximo
              <input
                name="max"
                type="number"
                min="0"
                step=".01"
                defaultValue={filters.max}
              />
            </label>
            <label>
              Conferido a partir de
              <input name="since" type="date" defaultValue={filters.since} />
            </label>
            <label>
              Conferido até
              <input name="until" type="date" defaultValue={filters.until} />
            </label>
            <label>
              Exercício
              <input
                name="year"
                type="number"
                min="1900"
                max="2200"
                defaultValue={filters.year}
              />
            </label>
            <label>
              Ordenar por
              <select name="sort" defaultValue={filters.sort}>
                <option value="asset_number">Patrimônio</option>
                <option value="description">Descrição</option>
                <option value="acquisition_value">Valor</option>
                <option value="last_verified_at">Última conferência</option>
              </select>
            </label>
            <label>
              Ordem
              <select name="order" defaultValue={filters.order}>
                <option value="asc">Crescente</option>
                <option value="desc">Decrescente</option>
              </select>
            </label>
            <label className="field-check">
              <input
                type="checkbox"
                name="noRoom"
                value="1"
                defaultChecked={!!filters.noRoom}
              />{" "}
              Sem sala
            </label>
            <label className="field-check">
              <input
                type="checkbox"
                name="noEmployee"
                value="1"
                defaultChecked={!!filters.noEmployee}
              />{" "}
              Sem corresponsável
            </label>
            <label className="field-check">
              <input
                type="checkbox"
                name="reassess"
                value="1"
                defaultChecked={!!filters.reassess}
              />{" "}
              Necessita reavaliação
            </label>
            <label className="field-check">
              <input
                type="checkbox"
                name="unidentified"
                value="1"
                defaultChecked={!!filters.unidentified}
              />{" "}
              Sem identificação patrimonial
            </label>
          </div>
        </details>
        <div className="actions">
          <Button type="submit" variant="outline">
            Aplicar filtros
          </Button>
          <Link className="text-link" href={path}>
            Limpar
          </Link>
        </div>
      </SearchBar>
      {extras ? (
        <>
          <Metrics
            items={[
              {
                label: "Bens fora da listagem encontrados",
                value: found,
                color: "blue",
              },
            ]}
          />
          <div className="actions">
            {["xlsx", "csv", "pdf"].map((format) => (
              <Button key={format} asChild variant="outline">
                <a href={`${exportUrl}&format=${format}`}>
                  {format.toUpperCase()}
                </a>
              </Button>
            ))}
          </div>
          {extras.data?.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Patrimônio</th>
                    <th>Descrição</th>
                    <th>Complexo</th>
                    <th>Sala</th>
                    <th>Corresponsável</th>
                    <th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {extras.data.map((row) => (
                    <tr key={row.id} data-color="blue">
                      <td>
                        <Link href={`/bens-nao-listados/${row.id}`}>
                          {row.asset_number || "Sem identificação"}
                        </Link>
                      </td>
                      <td>{row.description}</td>
                      <td>{row.complexes?.name || "—"}</td>
                      <td>{row.rooms?.name || "—"}</td>
                      <td>{row.employees?.full_name || "—"}</td>
                      <td>
                        <span className="badge" data-color="blue">
                          Fora da listagem
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty description="Ajuste a busca ou os filtros para encontrar um bem." />
          )}
        </>
      ) : (
        <>
          <Metrics
            items={[
              { label: "Total geral", value: totals.total, color: "blue" },
              { label: "Total filtrado", value: found, color: "sand" },
              { label: "Localizados", value: values.located, color: "green" },
              { label: "Não localizados", value: values.missing, color: "red" },
              { label: "Em uso", value: values.inUse, color: "green" },
              {
                label: "Recolhimento / reavaliação",
                value: values.recollection,
                color: "lavender",
              },
              {
                label: "Valor filtrado",
                value: brl(values.value),
                color: "blue",
              },
            ]}
          />
          {filters.scan && found > 1 && (
            <p className="notice" role="status">
              O patrimônio anterior corresponde a mais de um bem. Confira as
              descrições antes de selecionar.
            </p>
          )}
          {rows.length ? (
            <>
              <div className="pager">
                <span className="muted small">
                  {rows.length} registro(s) nesta página · {found} filtrado(s)
                </span>
                <div className="actions">
                  {["xlsx", "csv", "pdf"].map((format) => (
                    <Button key={format} asChild variant="outline">
                      <a href={`${exportUrl}&format=${format}`}>
                        {format.toUpperCase()}
                      </a>
                    </Button>
                  ))}
                </div>
              </div>
              <AssetTable
                key={pageLink(page)}
                exportUrl={exportUrl}
                rows={rows.map((row) => ({
                  id: row.id,
                  number: row.asset_number,
                  description: row.description,
                  location:
                    [row.complex_name, row.room_name]
                      .filter(Boolean)
                      .join(" · ") || "—",
                  responsible: row.employee_name || "—",
                  value: brl(row.acquisition_value),
                  color: assetStatus(row.last_located, row.current_destination)
                    .color,
                  status: assetStatus(row.last_located, row.current_destination)
                    .label,
                }))}
              />
            </>
          ) : (
            <Empty description="Ajuste a busca ou os filtros para encontrar um bem." />
          )}
        </>
      )}
      {(page > 1 || found > pageSize) && (
        <div className="pager">
          <span>Página {page}</span>
          <div className="actions">
            {page > 1 && (
              <Button asChild variant="outline">
                <Link href={pageLink(page - 1)}>Anterior</Link>
              </Button>
            )}
            {page * pageSize < found && (
              <Button asChild variant="outline">
                <Link href={pageLink(page + 1)}>Próxima</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
