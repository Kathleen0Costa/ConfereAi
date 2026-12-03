import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { LocationFields } from "@/components/location-fields";
import { conservation } from "@/lib/domain";
import { locations } from "@/lib/data";
import type { Row } from "@/lib/supabase/database.types";
import { saveUnlisted } from "./actions";

export async function UnlistedForm({
  session = null,
  number = null,
  withoutId = false,
  row,
}: {
  session?: string | null;
  number?: string | null;
  withoutId?: boolean;
  row?: Row<"unlisted_assets">;
}) {
  const choices = await locations();
  return (
    <ActionForm
      warnUnsaved
      action={saveUnlisted.bind(
        null,
        row?.id || null,
        session,
        number,
        withoutId,
      )}
      className="card stack"
      label={row ? "Salvar alterações" : "Salvar bem"}
    >
      <div className="form-grid">
        <label>
          Localização onde o bem se encontra
          <input
            name="found"
            required
            maxLength={500}
            defaultValue={row?.found_location}
          />
        </label>
        <label>
          Possui identificação
          <input readOnly value={withoutId ? "Não" : "Sim"} />
        </label>
        <label>
          Número patrimonial
          <input
            name="number"
            readOnly={withoutId || number !== null}
            defaultValue={number || row?.asset_number || ""}
            required={!withoutId}
            maxLength={100}
          />
        </label>
        <label>
          Estado de conservação
          <select
            name="condition"
            required
            defaultValue={row?.conservation_state || ""}
          >
            <option value="">Selecione</option>
            {Object.entries(conservation).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Descrição do bem
        <textarea
          name="description"
          required
          maxLength={3000}
          defaultValue={row?.description}
        />
      </label>
      <LocationFields
        choices={choices}
        initial={
          row
            ? {
                complex: row.complex_id || "",
                room: row.room_id || "",
                employee: row.co_responsible_id || "",
              }
            : undefined
        }
      />
      <label>
        Observações
        <textarea
          name="notes"
          maxLength={3000}
          defaultValue={row?.observations || ""}
        />
      </label>
      {!row && (
        <div className="actions">
          <label className="field-check">
            <input type="checkbox" name="next" value="yes" /> Escanear o próximo
            bem ao salvar
          </label>
          <Link
            className="text-link"
            href={
              session
                ? `/inventarios/${session}/conferencia`
                : "/bens-nao-listados"
            }
          >
            Cancelar
          </Link>
        </div>
      )}
    </ActionForm>
  );
}
