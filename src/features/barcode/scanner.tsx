"use client";

import { useEffect, useRef, useState } from "react";
import { Barcode } from "@phosphor-icons/react";
import type { IScannerControls } from "@zxing/browser";
import { Button } from "@/components/ui/button";
import { digitsOnly, recognizeDigits } from "./read-digits";

export function Scanner({
  onCode,
  label = "Escanear",
  autoOpen = false,
}: {
  onCode: (code: string) => void;
  label?: string;
  autoOpen?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const printedMode = useRef(false);
  const [printed, setPrinted] = useState(false);
  const [reading, setReading] = useState(false);
  const controls = useRef<IScannerControls | null>(null);
  const callback = useRef(onCode);
  useEffect(() => {
    callback.current = onCode;
  }, [onCode]);
  const [open, setOpen] = useState(autoOpen);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = useState("");
  const [message, setMessage] = useState("");
  const [torch, setTorch] = useState(false);
  const [lit, setLit] = useState(false);
  const [vibration, setVibration] = useState(true);
  const vibrate = useRef(vibration);
  useEffect(() => {
    vibrate.current = vibration;
  }, [vibration]);

  useEffect(() => {
    if (!open) return;
    const modal = dialog.current;
    const preview = video.current;
    if (!modal || !preview) return;
    modal.showModal();
    return () => {
      if (modal.open) modal.close();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !video.current) return;
    const preview = video.current;
    let closed = false;
    let scanned = false;
    async function start() {
      setMessage("");
      setTorch(false);
      setLit(false);
      try {
        if (!navigator.mediaDevices) throw new Error();
        const { BrowserMultiFormatReader, BrowserCodeReader } =
          await import("@zxing/browser");
        if (closed) return;
        const reader = new BrowserMultiFormatReader(undefined, {
          delayBetweenScanAttempts: 160,
          delayBetweenScanSuccess: 900,
        });
        const active = await reader.decodeFromConstraints(
          {
            audio: false,
            video: device
              ? { deviceId: { exact: device } }
              : { facingMode: { ideal: "environment" } },
          },
          preview,
          (result, _, session) => {
            if (!result || closed || scanned || printedMode.current) return;
            const digits = digitsOnly(result.getText());
            if (!digits) return;
            scanned = true;
            session.stop();
            if (vibrate.current) navigator.vibrate?.(90);
            setOpen(false);
            callback.current(digits);
          },
        );
        if (closed || scanned) {
          active.stop();
          return;
        }
        controls.current = active;
        setTorch(Boolean(active.switchTorch));
        const found = await BrowserCodeReader.listVideoInputDevices();
        if (!closed) setDevices(found);
      } catch {
        if (!closed && !scanned)
          setMessage(
            "Câmera indisponível. Confira a permissão ou digite o patrimônio manualmente.",
          );
      }
    }
    void start();
    return () => {
      closed = true;
      controls.current?.stop();
      controls.current = null;
    };
  }, [open, device]);

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Barcode size={19} />
        {label}
      </Button>
      {open && (
        <dialog
          ref={dialog}
          className="scanner-dialog"
          aria-labelledby="scanner-heading"
          onCancel={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
        >
          <div className="stack">
            <div className="page-heading">
              <h2 id="scanner-heading">Escanear patrimônio</h2>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Fechar
              </Button>
            </div>
            <p className="muted">
              {printed
                ? "Enquadre a plaqueta inteira na faixa, com os números abaixo do código de barras."
                : "Centralize o código de barras na faixa horizontal."}
            </p>
            <div className="camera">
              <video ref={video} muted playsInline />
              <div className="camera-frame" ref={frame} />
            </div>
            {message && (
              <p role="alert" className="notice danger">
                {message}
              </p>
            )}
            {devices.length > 1 && (
              <label>
                Câmera
                <select
                  value={device}
                  onChange={(event) => setDevice(event.target.value)}
                >
                  <option value="">Seleção automática</option>
                  {devices.map((item, index) => (
                    <option key={item.deviceId} value={item.deviceId}>
                      {item.label || `Câmera ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="actions">
              <label className="field-check">
                <input
                  type="checkbox"
                  checked={printed}
                  disabled={reading}
                  onChange={(event) => {
                    printedMode.current = event.target.checked;
                    setPrinted(printedMode.current);
                    setMessage("");
                  }}
                />
                Números impressos
              </label>
              {printed && (
                <Button
                  type="button"
                  disabled={reading}
                  onClick={async () => {
                    const preview = video.current;
                    const region = frame.current;
                    if (!preview || !region) return;
                    setReading(true);
                    setMessage("");
                    try {
                      const digits = await recognizeDigits(preview, region);
                      if (!preview.isConnected) return;
                      if (digits) {
                        setOpen(false);
                        callback.current(digits);
                      } else {
                        setMessage(
                          "Não foi possível identificar os números com confiança. Ajuste a distância ou digite manualmente.",
                        );
                      }
                    } catch {
                      if (preview.isConnected)
                        setMessage(
                          "A leitura dos números está indisponível. Use o código de barras ou digite manualmente.",
                        );
                    } finally {
                      setReading(false);
                    }
                  }}
                >
                  {reading ? "Lendo números…" : "Ler números"}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOpen(false);
                  document
                    .querySelector<HTMLInputElement>("#asset-search")
                    ?.focus();
                }}
              >
                Digitar manualmente
              </Button>
              {torch && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await controls.current?.switchTorch?.(!lit);
                      setLit(!lit);
                    } catch {
                      setMessage("A lanterna não pôde ser acionada.");
                    }
                  }}
                >
                  {lit ? "Desligar lanterna" : "Ligar lanterna"}
                </Button>
              )}
              <label className="field-check">
                <input
                  type="checkbox"
                  checked={vibration}
                  onChange={(e) => setVibration(e.target.checked)}
                />{" "}
                Vibração
              </label>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
