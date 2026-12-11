"use client";

import type { PSM, Worker } from "tesseract.js";

// =====================================================
// CONFIGURAÇÕES
// =====================================================

const CONFIG = {
  minDigits: 6,
  maxDigits: 13,

  highConfidence: 85,
  minConfidence: 65,
  repeatedConfidence: 45,

  targetWidth: 1800,
  maxScale: 4,
  padding: 24,

  enableRotation: true,
  debug: false,
};

type ImageMode = "original" | "grayscale" | "contrast";

type Rotation = 0 | 90 | 180 | 270;

export type ScanCandidate = {
  digits: string;
  confidence: number;
  occurrences: number;
  confirmedPlateFormat?: boolean;
};

export type ScanOptions = {
  preferPrintedDigits?: boolean;
  allowBarcode?: boolean;
  enableRotation?: boolean;
};

type RecognitionPass = {
  mode: ImageMode;
  rotation: Rotation;
  segmentation: "sparse" | "auto" | "block";
  whitelist: boolean;
};

// =====================================================
// ESTADO DO SCANNER
// =====================================================

let workerPromise: Promise<Worker> | null = null;

let isScanning = false;

let isDisposing = false;

// =====================================================
// UTILITÁRIOS
// =====================================================

export const digitsOnly = (value: string): string =>
  value.replace(/[^0-9]/g, "");

function debug(...args: unknown[]) {
  if (CONFIG.debug) {
    console.log("[Scanner patrimonial]", ...args);
  }
}

function isValidLength(value: string): boolean {
  return value.length >= CONFIG.minDigits && value.length <= CONFIG.maxDigits;
}

// =====================================================
// CAPTURA DA ÁREA DELIMITADA
// =====================================================

export function captureScanFrame(
  video: HTMLVideoElement,
  frame: HTMLElement,
): HTMLCanvasElement {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    throw new Error("A câmera ainda não está pronta.");
  }

  const viewport = video.getBoundingClientRect();
  const region = frame.getBoundingClientRect();

  if (!viewport.width || !viewport.height) {
    throw new Error("A área da câmera está indisponível.");
  }

  const style = window.getComputedStyle(video);

  // Suporta object-fit: cover e contain,
  // considerando object-position: center.

  const scale =
    style.objectFit === "contain"
      ? Math.min(
          viewport.width / video.videoWidth,
          viewport.height / video.videoHeight,
        )
      : Math.max(
          viewport.width / video.videoWidth,
          viewport.height / video.videoHeight,
        );

  const renderedWidth = video.videoWidth * scale;
  const renderedHeight = video.videoHeight * scale;

  const offsetX = (viewport.width - renderedWidth) / 2;
  const offsetY = (viewport.height - renderedHeight) / 2;

  const rawX = (region.left - viewport.left - offsetX) / scale;

  const rawY = (region.top - viewport.top - offsetY) / scale;

  const rawWidth = region.width / scale;
  const rawHeight = region.height / scale;

  // Limita a captura às dimensões reais do vídeo.

  const x = Math.max(0, rawX);
  const y = Math.max(0, rawY);

  const right = Math.min(video.videoWidth, rawX + rawWidth);

  const bottom = Math.min(video.videoHeight, rawY + rawHeight);

  const width = Math.floor(right - x);
  const height = Math.floor(bottom - y);

  if (width <= 0 || height <= 0) {
    throw new Error("Enquadramento inválido.");
  }

  const capture = document.createElement("canvas");

  capture.width = width;
  capture.height = height;

  const ctx = capture.getContext("2d");

  if (!ctx) {
    throw new Error("Não foi possível capturar a imagem.");
  }

  ctx.drawImage(video, x, y, width, height, 0, 0, width, height);

  debug("Imagem capturada:", {
    width,
    height,
    x,
    y,
  });

  return capture;
}

// =====================================================
// ROTAÇÃO DA IMAGEM
// =====================================================

function rotateImage(
  source: HTMLCanvasElement,
  degrees: Rotation,
): HTMLCanvasElement {
  if (degrees === 0) {
    return source;
  }

  const canvas = document.createElement("canvas");

  const swapDimensions = degrees === 90 || degrees === 270;

  canvas.width = swapDimensions ? source.height : source.width;

  canvas.height = swapDimensions ? source.width : source.height;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Não foi possível rotacionar a imagem.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);

  ctx.drawImage(source, -source.width / 2, -source.height / 2);

  return canvas;
}

// =====================================================
// PRÉ-PROCESSAMENTO DA IMAGEM
// =====================================================

function prepareImage(
  source: HTMLCanvasElement,
  mode: ImageMode,
  rotation: Rotation = 0,
): HTMLCanvasElement {
  const rotated = rotateImage(source, rotation);

  const scale = Math.max(
    1,
    Math.min(
      CONFIG.maxScale,
      CONFIG.targetWidth / Math.max(rotated.width, rotated.height),
    ),
  );

  const width = Math.round(rotated.width * scale);
  const height = Math.round(rotated.height * scale);

  const canvas = document.createElement("canvas");

  canvas.width = width + CONFIG.padding * 2;
  canvas.height = height + CONFIG.padding * 2;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Não foi possível processar a imagem.");
  }

  // Borda branca para auxiliar na segmentação do OCR.

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(rotated, CONFIG.padding, CONFIG.padding, width, height);

  if (mode === "original") {
    return canvas;
  }

  // Processamento direto dos pixels, sem depender
  // do suporte do navegador ao CanvasRenderingContext2D.filter.

  const imageData = ctx.getImageData(
    CONFIG.padding,
    CONFIG.padding,
    width,
    height,
  );

  const pixels = imageData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    let gray =
      pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;

    if (mode === "contrast") {
      gray = (gray - 128) * 1.8 + 128;
      gray = Math.min(255, Math.max(0, gray));
    }

    pixels[i] = gray;
    pixels[i + 1] = gray;
    pixels[i + 2] = gray;
  }

  ctx.putImageData(imageData, CONFIG.padding, CONFIG.padding);

  return canvas;
}

// =====================================================
// EXTRAÇÃO DE SEQUÊNCIAS NUMÉRICAS
// =====================================================

function extractCandidates(text: string): string[] {
  const normalized = text.normalize("NFKC").replace(/[–—−]/g, "-");

  const matches = normalized.match(/\b\d+(?:[ \t]*-[ \t]*\d+)?\b/g) ?? [];

  const candidates = new Set<string>();

  for (const match of matches) {
    const digits = digitsOnly(match);

    if (isValidLength(digits)) {
      candidates.add(digits);
    }
  }

  return [...candidates];
}

// =====================================================
// GERENCIAMENTO DO WORKER
// =====================================================

async function getWorker(): Promise<Worker> {
  if (isDisposing) {
    throw new Error("O scanner está sendo encerrado.");
  }

  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");

      const worker = await createWorker("eng");

      return worker;
    })().catch((error: unknown) => {
      workerPromise = null;
      throw error;
    });
  }

  return workerPromise;
}

// Inicializa o OCR antecipadamente.

export async function initializeScanner(): Promise<void> {
  await getWorker();
}

// Libera os recursos utilizados pelo OCR.

export async function disposeScanner(): Promise<void> {
  if (isScanning) {
    throw new Error("Não é possível encerrar o scanner durante uma leitura.");
  }

  if (!workerPromise || isDisposing) {
    return;
  }

  isDisposing = true;

  const currentWorker = workerPromise;

  try {
    const worker = await currentWorker;

    await worker.terminate();
  } finally {
    workerPromise = null;
    isDisposing = false;
  }
}

// =====================================================
// GERENCIAMENTO DOS CANDIDATOS
// =====================================================

function registerCandidate(
  candidates: Map<string, ScanCandidate>,
  digits: string,
  confidence: number,
) {
  if (!isValidLength(digits)) {
    return;
  }

  const previous = candidates.get(digits);

  candidates.set(digits, {
    digits,

    occurrences: (previous?.occurrences ?? 0) + 1,

    confidence: Math.max(previous?.confidence ?? 0, confidence),
  });
}

function rankCandidates(
  candidates: Map<string, ScanCandidate>,
): ScanCandidate[] {
  return [...candidates.values()].sort((a, b) => {
    const scoreA = a.confidence + Math.min(a.occurrences - 1, 3) * 8;

    const scoreB = b.confidence + Math.min(b.occurrences - 1, 3) * 8;

    return (
      scoreB - scoreA ||
      b.occurrences - a.occurrences ||
      b.confidence - a.confidence
    );
  });
}

function isReliable(candidate: ScanCandidate): boolean {
  return (
    candidate.confirmedPlateFormat === true ||
    candidate.confidence >= CONFIG.minConfidence ||
    (candidate.occurrences >= 2 &&
      candidate.confidence >= CONFIG.repeatedConfidence)
  );
}

async function recognizePlateLine(
  capture: HTMLCanvasElement,
  worker: Worker,
  singleLine: PSM,
) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;

  await worker.setParameters({
    tessedit_pageseg_mode: singleLine,
    tessedit_char_whitelist: "0123456789-",
  });
  const matches = new Map<string, number>();
  const crops = [
    { left: 0.28, top: 0.56, width: 0.5, height: 0.2 },
    { left: 0.32, top: 0.56, width: 0.4, height: 0.19 },
    { left: 0.4, top: 0.55, width: 0.3, height: 0.19 },
  ];
  for (const crop of crops) {
    const width = capture.width * crop.width;
    const height = capture.height * crop.height;
    canvas.width = 810;
    canvas.height = Math.round((780 * height) / width) + 28;
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.filter = "grayscale(1)";
    context.drawImage(
      capture,
      capture.width * crop.left,
      capture.height * crop.top,
      width,
      height,
      15,
      14,
      780,
      canvas.height - 28,
    );
    const { data } = await worker.recognize(canvas);
    const line = data.text.trim();
    if (!/^\d{7}-\d$/.test(line)) continue;
    const previous = matches.get(line);
    if (previous !== undefined) {
      return {
        digits: digitsOnly(line),
        confidence: Math.max(previous, data.confidence),
        occurrences: 2,
        confirmedPlateFormat: true,
      };
    }
    matches.set(line, data.confidence);
  }
}

// =====================================================
// RECONHECIMENTO DOS NÚMEROS IMPRESSOS
// =====================================================

async function recognizePrintedCandidates(
  capture: HTMLCanvasElement,
  enableRotation = CONFIG.enableRotation,
): Promise<ScanCandidate[]> {
  const { PSM } = await import("tesseract.js");

  const worker = await getWorker();

  const plateLine = await recognizePlateLine(capture, worker, PSM.SINGLE_LINE);
  if (plateLine) return [plateLine];

  const candidates = new Map<string, ScanCandidate>();

  // As primeiras tentativas são as mais comuns.
  // As rotações são utilizadas somente se necessário.

  const passes: RecognitionPass[] = [
    {
      mode: "grayscale",
      rotation: 0,
      segmentation: "sparse",
      whitelist: false,
    },
    {
      mode: "contrast",
      rotation: 0,
      segmentation: "sparse",
      whitelist: false,
    },
    {
      mode: "original",
      rotation: 0,
      segmentation: "auto",
      whitelist: false,
    },
    {
      mode: "contrast",
      rotation: 0,
      segmentation: "sparse",
      whitelist: true,
    },
    {
      mode: "grayscale",
      rotation: 0,
      segmentation: "block",
      whitelist: true,
    },
  ];

  if (enableRotation) {
    for (const rotation of [90, 180, 270] as const) {
      passes.push({
        mode: "grayscale",
        rotation,
        segmentation: "sparse",
        whitelist: false,
      });

      passes.push({
        mode: "contrast",
        rotation,
        segmentation: "sparse",
        whitelist: true,
      });
    }
  }

  for (const pass of passes) {
    const image = prepareImage(capture, pass.mode, pass.rotation);

    const segmentation =
      pass.segmentation === "sparse"
        ? PSM.SPARSE_TEXT
        : pass.segmentation === "auto"
          ? PSM.AUTO
          : PSM.SINGLE_BLOCK;

    await worker.setParameters({
      tessedit_pageseg_mode: segmentation,

      tessedit_char_whitelist: pass.whitelist ? "0123456789-" : "",

      preserve_interword_spaces: "1",

      user_defined_dpi: "300",
    });

    const { data } = await worker.recognize(
      image,
      {},
      {
        text: true,
        blocks: true,
      },
    );

    debug("Tentativa OCR:", {
      ...pass,
      text: data.text,
      confidence: data.confidence,
    });

    // Garante que um número seja contabilizado apenas
    // uma vez por tentativa, mesmo que apareça em
    // diferentes níveis da estrutura do OCR.

    const passCandidates = new Map<string, number>();

    const addMatches = (text: string, confidence: number) => {
      for (const digits of extractCandidates(text)) {
        const previous = passCandidates.get(digits) ?? 0;

        passCandidates.set(digits, Math.max(previous, confidence));
      }
    };

    // Prioriza a confiança individual de cada linha.

    for (const block of data.blocks ?? []) {
      for (const paragraph of block.paragraphs ?? []) {
        for (const line of paragraph.lines ?? []) {
          addMatches(line.text, line.confidence);

          // Uma linha pode conter outros elementos.
          // Também verifica palavras individualmente.

          for (const word of line.words ?? []) {
            addMatches(word.text, word.confidence);
          }
        }
      }
    }

    // Alternativa caso a versão do Tesseract
    // não disponibilize a estrutura de blocos.

    if (passCandidates.size === 0) {
      addMatches(data.text, data.confidence);
    }

    for (const [digits, confidence] of passCandidates) {
      registerCandidate(candidates, digits, confidence);
    }

    const ranked = rankCandidates(candidates);

    const best = ranked[0];
    const second = ranked[1];

    // Encerra antecipadamente quando duas tentativas
    // independentes concordam e não há outro
    // candidato considerado confiável.

    if (
      best &&
      best.occurrences >= 2 &&
      best.confidence >= CONFIG.highConfidence &&
      (!second || !isReliable(second))
    ) {
      return ranked;
    }
  }

  return rankCandidates(candidates);
}

// =====================================================
// RECONHECIMENTO DO CÓDIGO DE BARRAS
// =====================================================

async function recognizeBarcode(capture: HTMLCanvasElement): Promise<string> {
  const { BrowserMultiFormatReader } = await import("@zxing/browser");

  const reader = new BrowserMultiFormatReader();

  const attempts = [
    capture,
    prepareImage(capture, "grayscale"),
    prepareImage(capture, "contrast"),
  ];

  for (const image of attempts) {
    try {
      const result = reader.decodeFromCanvas(image);

      const raw = result.getText().trim();

      // Evita transformar códigos de barras alfanuméricos
      // não patrimoniais em números aparentemente válidos.

      if (!/^\d+(?:-\d+)?$/.test(raw)) {
        continue;
      }

      const digits = digitsOnly(raw);

      if (isValidLength(digits)) {
        debug("Código de barras encontrado:", digits);

        return digits;
      }
    } catch {
      // Nenhum código reconhecido nesta tentativa.
    }
  }

  return "";
}

// =====================================================
// RECONHECIMENTO PRINCIPAL
// =====================================================

export async function recognizeDigits(
  capture: HTMLCanvasElement,
  options: ScanOptions = {},
): Promise<string> {
  if (isScanning || isDisposing) {
    throw new Error("Já existe uma operação do scanner em andamento.");
  }

  if (!capture.width || !capture.height) {
    throw new Error("Imagem inválida.");
  }

  const {
    preferPrintedDigits = true,
    allowBarcode = true,
    enableRotation = CONFIG.enableRotation,
  } = options;

  isScanning = true;

  let recognitionError: unknown;

  try {
    // Mantém a preferência pelos números impressos,
    // preservando o comportamento da interface atual.

    if (!preferPrintedDigits && allowBarcode) {
      try {
        const barcode = await recognizeBarcode(capture);

        if (barcode) {
          return barcode;
        }
      } catch (error) {
        recognitionError = error;
      }
    }

    try {
      const candidates = await recognizePrintedCandidates(
        capture,
        enableRotation,
      );

      const reliable = candidates.filter(isReliable);

      debug("Candidatos encontrados:", candidates);

      // Retorna somente quando existe um único
      // candidato considerado confiável.

      if (reliable.length === 1) {
        return reliable[0].digits;
      }

      // Não escolhe automaticamente entre patrimônios
      // diferentes quando existe ambiguidade.
    } catch (error) {
      recognitionError = error;
    }

    // Caso o OCR não obtenha um resultado confiável,
    // tenta recuperar o número pelo código de barras.

    if (preferPrintedDigits && allowBarcode) {
      try {
        const barcode = await recognizeBarcode(capture);

        if (barcode) {
          return barcode;
        }
      } catch (error) {
        recognitionError ??= error;
      }
    }

    if (recognitionError) {
      throw recognitionError;
    }

    return "";
  } finally {
    isScanning = false;
  }
}

// =====================================================
// RECONHECIMENTO COM RETORNO DE TODOS OS CANDIDATOS
// =====================================================

export async function recognizeAllCandidates(
  capture: HTMLCanvasElement,
  enableRotation = CONFIG.enableRotation,
): Promise<ScanCandidate[]> {
  if (isScanning || isDisposing) {
    throw new Error("Já existe uma operação do scanner em andamento.");
  }

  if (!capture.width || !capture.height) {
    throw new Error("Imagem inválida.");
  }

  isScanning = true;

  try {
    return await recognizePrintedCandidates(capture, enableRotation);
  } finally {
    isScanning = false;
  }
}

// =====================================================
// ESTADO DA LEITURA
// =====================================================

export function isScannerBusy(): boolean {
  return isScanning || isDisposing;
}
