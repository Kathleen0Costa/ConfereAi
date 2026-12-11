export const digitsOnly = (value: string) => value.replace(/[^0-9]/g, "");

const plateCrops = [
  { left: 0.28, top: 0.56, width: 0.5, height: 0.2 },
  { left: 0.32, top: 0.56, width: 0.4, height: 0.19 },
  { left: 0.4, top: 0.55, width: 0.3, height: 0.19 },
  { left: 0.15, top: 0.52, width: 0.7, height: 0.28 },
  { left: 0, top: 0, width: 1, height: 1 },
];

export function captureScanFrame(video: HTMLVideoElement, frame: HTMLElement) {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight)
    throw new Error("A câmera ainda não está pronta.");

  const viewport = video.getBoundingClientRect();
  const region = frame.getBoundingClientRect();
  const scale = Math.max(
    viewport.width / video.videoWidth,
    viewport.height / video.videoHeight,
  );
  const x =
    (region.left -
      viewport.left +
      (video.videoWidth * scale - viewport.width) / 2) /
    scale;
  const y =
    (region.top -
      viewport.top +
      (video.videoHeight * scale - viewport.height) / 2) /
    scale;
  const width = region.width / scale;
  const height = region.height / scale;
  // Capture one frame so the crops can be compared even if the phone moves.
  const capture = document.createElement("canvas");
  capture.width = Math.round(width);
  capture.height = Math.round(height);
  const source = capture.getContext("2d");
  if (!source || !capture.width || !capture.height) throw new Error();
  source.drawImage(
    video,
    x,
    y,
    width,
    height,
    0,
    0,
    capture.width,
    capture.height,
  );
  return capture;
}

async function recognizePrintedDigits(capture: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error();
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({
      tessedit_char_whitelist: "0123456789-",
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
    });
    const candidates = new Set<string>();
    for (const crop of plateCrops) {
      const cropWidth = capture.width * crop.width;
      const cropHeight = capture.height * crop.height;
      canvas.width = 810;
      canvas.height = Math.round((780 * cropHeight) / cropWidth) + 28;
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.filter = "grayscale(1)";
      context.drawImage(
        capture,
        capture.width * crop.left,
        capture.height * crop.top,
        cropWidth,
        cropHeight,
        15,
        14,
        780,
        canvas.height - 28,
      );
      const { data } = await worker.recognize(canvas);
      const line = data.text.trim();
      if (!/^\d+(?:-\d+)?$/.test(line)) continue;
      const digits = digitsOnly(line);
      if (
        data.confidence >= 75 ||
        (digits.length >= 5 && candidates.has(digits))
      )
        return digits;
      candidates.add(digits);
    }
    return "";
  } finally {
    await worker.terminate();
  }
}

export async function recognizeDigits(capture: HTMLCanvasElement) {
  let printedError: unknown;
  try {
    const printed = await recognizePrintedDigits(capture);
    if (printed) return printed;
  } catch (error) {
    printedError = error;
  }

  // A readable barcode in the same frozen frame can recover the identifier.
  const { BrowserMultiFormatReader } = await import("@zxing/browser");
  try {
    const result = new BrowserMultiFormatReader().decodeFromCanvas(capture);
    return digitsOnly(result.getText());
  } catch {
    if (printedError) throw printedError;
    return "";
  }
}
