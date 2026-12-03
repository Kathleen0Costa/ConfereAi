"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";

export type ActionResult = { error?: string; success?: string };
export type FormAction = (
  state: ActionResult,
  form: FormData,
) => Promise<ActionResult>;

export function ActionForm({
  action,
  children,
  label = "Salvar",
  className,
  compact,
  warnUnsaved,
}: {
  action: FormAction;
  children: React.ReactNode;
  label?: string;
  className?: string;
  compact?: boolean;
  warnUnsaved?: boolean;
}) {
  const [result, submit, busy] = useActionState(action, {});
  const dirty = useRef(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (result.success) {
      dirty.current = false;
      toast.success(result.success);
    }
  }, [result]);
  useEffect(() => {
    if (!warnUnsaved) return;
    const blockReload = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault();
    };
    const confirmLink = (event: MouseEvent) => {
      if (
        dirty.current &&
        event.target instanceof Element &&
        event.target.closest("a[href]") &&
        !window.confirm("Descartar as alterações deste formulário?")
      )
        event.preventDefault();
    };
    window.addEventListener("beforeunload", blockReload);
    document.addEventListener("click", confirmLink, true);
    return () => {
      window.removeEventListener("beforeunload", blockReload);
      document.removeEventListener("click", confirmLink, true);
    };
  }, [warnUnsaved]);
  return (
    <form
      action={submit}
      className={className || (compact ? "actions" : "stack")}
      onChange={() => {
        dirty.current = true;
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!navigator.onLine) {
          setOffline(true);
          return;
        }
        setOffline(false);
        const values = new FormData(
          event.currentTarget,
          (event.nativeEvent as SubmitEvent).submitter,
        );
        startTransition(() => submit(values));
      }}
    >
      {children}
      {(offline || result.error) && (
        <p className="notice danger" role="alert">
          {offline
            ? "Sem conexão. O preenchimento continua disponível para tentar salvar novamente."
            : result.error}
        </p>
      )}
      <div>
        <Button disabled={busy} variant={compact ? "outline" : "primary"}>
          {busy ? "Salvando…" : label}
        </Button>
      </div>
    </form>
  );
}
