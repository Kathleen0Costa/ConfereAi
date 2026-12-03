"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/domain";
import { processSiad } from "./actions";

export function ImportForm({
  sessions,
}: {
  sessions: { id: string; title: string }[];
}) {
  type Result = Awaited<ReturnType<typeof processSiad>>;
  const [state, setState] = useState<{ [Key in keyof Result]?: Result[Key] }>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState("");
  const preview = state.preview;
  return (
    <form
      className="card stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(
          event.currentTarget,
          (event.nativeEvent as SubmitEvent).submitter,
        );
        setBusy(true);
        try {
          const next = await processSiad(form);
          setState((previous) =>
            next.error ? { ...previous, error: next.error } : next,
          );
          if (next.summary) toast.success("Importação processada.");
        } catch {
          setState((previous) => ({
            ...previous,
            error: "Falha na comunicação. Tente novamente.",
          }));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Selecionar arquivo SIAD</h2>
      <label>
        Arquivo CSV ou XLSX
        <input
          type="file"
          name="file"
          accept=".csv,.xlsx"
          required
          onChange={() => {
            setState({});
            setChoice("");
          }}
        />
      </label>
      <p className="muted small">
        Limite de 4 MB e 15.000 linhas. Use CSV em UTF-8 ou a aba Listagem SIAD.
      </p>
      {!preview && (
        <div>
          <Button disabled={busy}>
            {busy ? "Analisando…" : "Analisar arquivo"}
          </Button>
        </div>
      )}
      {state.error && (
        <p role="alert" className="notice danger">
          {state.error}
        </p>
      )}
      {state.summary && (
        <p role="status" className="notice success">
          {state.summary.inserted_rows} inserido(s) ·{" "}
          {state.summary.updated_rows} atualizado(s) ·{" "}
          {state.summary.skipped_rows} sem alteração ·{" "}
          {state.summary.invalid_rows} inválido(s).
        </p>
      )}
      {preview && (
        <>
          <input name="hash" type="hidden" value={preview.hash} />
          <h2>Prévia da importação</h2>
          <p>
            {preview.inserted} novo(s) · {preview.updated} com divergência ·{" "}
            {preview.skipped} sem alteração
          </p>
          <p>
            {preview.total} linha(s) válida(s) · {preview.invalid} inválida(s) ·{" "}
            {preview.resultRows} com resultado de conferência
          </p>
          {preview.rows.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Patrimônio</th>
                    <th>Descrição</th>
                    <th>Conservação no SIAD</th>
                    <th>Valor</th>
                    <th>Comparação</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.asset_number}>
                      <td>{row.asset_number}</td>
                      <td>{row.description}</td>
                      <td>{row.original_conservation_state}</td>
                      <td>{brl(Number(row.acquisition_value))}</td>
                      <td>{row.change}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {preview.errors.length > 0 && (
            <ul className="record-list">
              {preview.errors.map((item) => (
                <li key={item.line}>
                  Linha {item.line} · {item.message}
                </li>
              ))}
            </ul>
          )}
          {preview.resultRows > 0 && (
            <div className="form-grid">
              <label>
                Resultados de conferência
                <select
                  name="results"
                  value={choice}
                  onChange={(event) => setChoice(event.target.value)}
                  required
                >
                  <option value="">Selecione</option>
                  <option value="ignore">
                    Importar somente dados oficiais
                  </option>
                  <option
                    value="include"
                    disabled={!sessions.length || !!preview.invalidResults}
                  >
                    Incluir resultados em uma conferência ativa
                  </option>
                </select>
              </label>
              {choice === "include" && (
                <label>
                  Conferência
                  <select name="session" required>
                    <option value="">Selecione</option>
                    {sessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          {preview.invalidResults > 0 && (
            <p className="notice">
              {preview.invalidResults} resultado(s) inconsistente(s). Corrija o
              arquivo para incluí-los.
            </p>
          )}
          <div>
            <Button name="commit" value="yes" disabled={busy || !preview.total}>
              {busy ? "Importando…" : "Confirmar importação"}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
