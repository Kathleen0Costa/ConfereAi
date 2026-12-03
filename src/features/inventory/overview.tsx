import Link from "next/link";
import {
  Barcode,
  ClipboardText,
  MagnifyingGlass,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Empty, Metrics } from "@/components/sections";
import { dataOrThrow } from "@/lib/data";
import { brl, conservation, dateTime, inventoryStatus } from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";
import type { Row } from "@/lib/supabase/database.types";
import { inventoryTotals } from "./queries";
import { Chart } from "./chart";
import { LiveRefresh } from "./live-refresh";

export async function Overview({
  session,
  global = false,
}: {
  session?: Row<"inventory_sessions">;
  global?: boolean;
}) {
  const { db, unit } = await requireAdmin();
  const totals = session ? await inventoryTotals(session.id) : null;
  const [official, reminders, recent] = await Promise.all([
    global ? db.rpc("asset_totals", { unit_id: unit.id }) : null,
    session
      ? db
          .from("inventory_reminders")
          .select("id,title,due_at,priority")
          .eq("inventory_session_id", session.id)
          .is("completed_at", null)
          .order("due_at")
          .limit(5)
      : null,
    session
      ? db
          .from("inventory_checks")
          .select(
            "id,located,updated_at,profiles!inventory_checks_updated_by_fkey(full_name),inventory_session_assets(asset_number_snapshot)",
          )
          .eq("inventory_session_id", session.id)
          .order("updated_at", { ascending: false })
          .limit(8)
      : null,
  ]);
  const general = official
    ? (dataOrThrow(official) as { total: number; value: number })
    : null;
  const pending = totals ? totals.total - totals.checked : 0;
  const percentage = totals?.total
    ? Math.round((totals.checked * 100) / totals.total)
    : 0;
  const now = new Date().getTime();
  const days = session
    ? Math.ceil((new Date(session.deadline_at).getTime() - now) / 86400000)
    : 0;
  const path = session ? `/inventarios/${session.id}` : "";
  return (
    <>
      {(global || session?.status === "active") && <LiveRefresh />}
      <Metrics
        items={[
          ...(general
            ? [
                { label: "Bens oficiais", value: general.total, color: "blue" },
                {
                  label: "Valor patrimonial",
                  value: brl(general.value),
                  color: "blue",
                },
              ]
            : []),
          ...(totals
            ? [
                { label: "Previstos", value: totals.total, color: "blue" },
                { label: "Conferidos", value: totals.checked, color: "green" },
                { label: "Pendentes", value: pending, color: "sand" },
                { label: "Localizados", value: totals.located, color: "green" },
                {
                  label: "Não localizados",
                  value: totals.missing,
                  color: "red",
                },
                { label: "Em uso", value: totals.in_use, color: "green" },
                {
                  label: "Recolhimento",
                  value: totals.recollection,
                  color: "lavender",
                },
                {
                  label: "Reavaliação",
                  value: totals.reassessment,
                  color: "lavender",
                },
                {
                  label: "Fora da listagem",
                  value: totals.unlisted,
                  color: "blue",
                },
                {
                  label: "Sem identificação",
                  value: totals.unidentified,
                  color: "blue",
                },
              ]
            : []),
        ]}
      />
      {!session || !totals ? (
        <Empty
          title="Nenhuma conferência ativa"
          description="Os indicadores de conferência ficam disponíveis ao iniciar uma sessão."
          href="/inventarios"
          action="Abrir inventários"
        />
      ) : (
        <>
          <section className="card stack">
            <div className="page-heading">
              <div>
                <h2>{session.title}</h2>
                <p>
                  Exercício {session.reference_year} ·{" "}
                  {inventoryStatus[session.status]}
                </p>
              </div>
              <span className="badge">{percentage}% concluído</span>
            </div>
            <progress
              className="progress"
              value={percentage}
              max={100}
              aria-label="Progresso da conferência"
            />
            <p className="muted">
              {totals.checked} de {totals.total} bens oficiais conferidos ·
              Prazo {dateTime(session.deadline_at)}
              {session.status === "active" &&
                (days > 0
                  ? ` · ${days} dia(s) restante(s)`
                  : " · Prazo encerrado")}
            </p>
            <div className="quick-links">
              {session.status === "active" && (
                <Button asChild>
                  <Link href={path + "/conferencia?camera=1"}>
                    <Barcode size={19} /> Escanear bem
                  </Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href={path + "/pendencias"}>
                  <ClipboardText size={19} /> Pendências
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/consulta">
                  <MagnifyingGlass size={19} /> Consulta patrimonial
                </Link>
              </Button>
            </div>
          </section>
          <div className="two-cols">
            <Chart
              title="Situação dos bens previstos"
              data={[
                { name: "Localizados", count: totals.located },
                { name: "Não localizados", count: totals.missing },
                { name: "Pendentes", count: pending },
              ]}
            />
            <Chart
              title="Destinação"
              data={[
                { name: "Em uso", count: totals.in_use },
                { name: "Recolhimento", count: totals.recollection },
              ]}
            />
            <Chart
              title="Estado de conservação"
              data={Object.entries(totals.conditions).map(([key, count]) => ({
                name: conservation[key as keyof typeof conservation] || key,
                count,
              }))}
            />
            <Chart
              title="Localizados por complexo"
              data={Object.entries(totals.complexes).map(([name, count]) => ({
                name,
                count,
              }))}
            />
            <Chart
              title="Localizados por sala"
              data={Object.entries(totals.rooms).map(([name, count]) => ({
                name,
                count,
              }))}
            />
            <Chart
              title="Conferências por dia"
              data={Object.entries(totals.days)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([name, count]) => ({
                  name: name.slice(5).split("-").reverse().join("/"),
                  count,
                }))}
            />
          </div>
          <div className="two-cols">
            <section className="card stack">
              <h2>Lembretes</h2>
              {reminders?.data?.length ? (
                <ul className="record-list">
                  {reminders.data.map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      <span className="badge">
                        {new Date(item.due_at).getTime() < now
                          ? "Vencido"
                          : new Date(item.due_at).getTime() - now < 3 * 86400000
                            ? "Próximo do prazo"
                            : dateTime(item.due_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Sem lembretes pendentes.</p>
              )}
              <Link className="text-link" href={path + "/checklists"}>
                Abrir checklists e lembretes
              </Link>
            </section>
            <section className="card stack">
              <h2>Conferências recentes</h2>
              {recent?.data?.length ? (
                <ul className="record-list">
                  {recent.data.map((item) => (
                    <li key={item.id}>
                      <span>
                        <strong>
                          {item.inventory_session_assets?.asset_number_snapshot}
                        </strong>{" "}
                        · {item.profiles?.full_name || "Administrador"}
                      </span>
                      <span className="muted small">
                        {dateTime(item.updated_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Nenhum registro de conferência.</p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
