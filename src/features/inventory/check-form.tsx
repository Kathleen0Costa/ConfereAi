"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LocationFields } from "@/components/location-fields";
import { conservation, destination, identification } from "@/lib/domain";
import type { Locations } from "@/lib/data";
import type { Row } from "@/lib/supabase/database.types";
import { saveCheck } from "./actions";

export function CheckForm({
  snapshot,
  saved,
  session,
  choices,
  scanned,
}: {
  snapshot: string;
  saved: Row<"inventory_checks"> | null;
  session: string;
  choices: Locations;
  scanned: boolean;
}) {
  const path = `/inventarios/${session}/conferencia`;
  const router = useRouter();
  const [version, setVersion] = useState(saved?.version || 0);
  const [located, setLocated] = useState(
    saved ? (saved.located ? "yes" : "no") : scanned ? "yes" : "",
  );
  const [placement, setPlacement] = useState(saved?.destination || "");
  const [working, setWorking] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [online, setOnline] = useState(true);
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const { register, handleSubmit } = useForm({
    defaultValues: {
      condition: saved?.conservation_state || "",
      identification: saved?.identification_type || "",
      notes: saved?.observations || "",
    },
  });
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    connection();
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    return () => {
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, []);
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    const confirmNavigation = (event: Event) => {
      if (dirty && !window.confirm("Descartar as alterações deste formulário?"))
        event.preventDefault();
    };
    const protectLinks = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]"))
        confirmNavigation(event);
    };
    const protectSearch = (event: Event) => {
      if (
        event.target instanceof HTMLFormElement &&
        event.target.querySelector("#asset-search")
      )
        confirmNavigation(event);
    };
    window.addEventListener("beforeunload", protect);
    document.addEventListener("click", protectLinks, true);
    document.addEventListener("submit", protectSearch, true);
    window.addEventListener("patrimony-scan", confirmNavigation);
    return () => {
      window.removeEventListener("beforeunload", protect);
      document.removeEventListener("click", protectLinks, true);
      document.removeEventListener("submit", protectSearch, true);
      window.removeEventListener("patrimony-scan", confirmNavigation);
    };
  }, [dirty]);

  return (
    <form
      className="card stack"
      onChange={() => {
        setDirty(true);
        setConfirmed(false);
      }}
      onSubmit={(event) => {
        const form = new FormData(event.currentTarget);
        const next =
          (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
            "value",
          ) === "next";
        void handleSubmit(async (fields) => {
          if (!navigator.onLine) {
            setMessage(
              "Sem conexão. Os dados continuam neste formulário. Tente novamente ao reconectar.",
            );
            return;
          }
          setWorking(true);
          setMessage("");
          try {
            const result = await saveCheck({
              snapshot,
              version,
              located,
              condition: fields.condition || null,
              placement: placement || null,
              label: fields.identification || null,
              complex: form.get("complex"),
              room: form.get("room") || null,
              employee: form.get("employee") || null,
              notes: fields.notes,
            });
            if (result.error) {
              setMessage(result.error);
              return;
            }
            setVersion(result.version ?? version);
            setDirty(false);
            setConfirmed(true);
            toast.success("Conferência salva.");
            if (next) router.push(path + "?camera=1");
          } catch {
            setMessage(
              "Falha na comunicação. Os dados permanecem no formulário.",
            );
          } finally {
            setWorking(false);
          }
        })(event);
      }}
    >
      <h2>{saved ? "Revisar conferência" : "Registrar conferência"}</h2>
      <div className="form-grid">
        <label>
          Bem localizado
          <select
            required
            value={located}
            onChange={(event) => setLocated(event.target.value)}
          >
            <option value="">Selecione</option>
            <option value="yes">Sim</option>
            <option value="no">Não</option>
          </select>
        </label>
        {located === "yes" && (
          <>
            <label>
              Estado de conservação
              <select required {...register("condition")}>
                <option value="">Selecione</option>
                {Object.entries(conservation).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destinação
              <select
                required
                value={placement}
                onChange={(event) =>
                  setPlacement(
                    event.target.value as keyof typeof destination | "",
                  )
                }
              >
                <option value="">Selecione</option>
                {Object.entries(destination).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Identificação
              <select required {...register("identification")}>
                <option value="">Selecione</option>
                {Object.entries(identification).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Necessita de reavaliação
              <input
                readOnly
                value={
                  placement
                    ? placement === "RECOLLECTION"
                      ? "Sim"
                      : "Não"
                    : "—"
                }
              />
            </label>
          </>
        )}
      </div>
      <LocationFields
        choices={choices}
        initial={
          saved
            ? {
                complex: saved.complex_id || "",
                room: saved.room_id || "",
                employee: saved.co_responsible_id || "",
              }
            : undefined
        }
      />
      <label>
        Observações
        <textarea maxLength={3000} {...register("notes")} />
      </label>
      {!online && (
        <p className="notice" role="status">
          Sem conexão. Você pode continuar preenchendo e salvar quando
          reconectar.
        </p>
      )}
      {message && (
        <p role="alert" className="notice danger">
          {message}
        </p>
      )}
      {confirmed && (
        <p role="status" className="notice success">
          Conferência salva.
        </p>
      )}
      <div className="actions mobile-sticky">
        <Button disabled={working || !online}>
          {working ? "Salvando…" : "Salvar conferência"}
        </Button>
        <Button variant="outline" value="next" disabled={working || !online}>
          Salvar e escanear próximo
        </Button>
        <Button
          variant="ghost"
          type="button"
          onClick={() => {
            if (
              !dirty ||
              window.confirm("Descartar as alterações deste formulário?")
            )
              router.push(path);
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
