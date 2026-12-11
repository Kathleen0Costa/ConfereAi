export const digitsOnly = (value: string) => value.replace(/[^0-9]/g, "");

export async function recognizeDigits(
  video: HTMLVideoElement,
  frame: HTMLElement,
) {
  if (!video.videoWidth || !video.videoHeight) throw new Error();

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
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = Math.round((canvas.width * region.height) / region.width);
  const context = canvas.getContext("2d");
  if (!context) throw new Error();
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const margin = 12;
  context.drawImage(
    video,
    x,
    y,
    region.width / scale,
    region.height / scale,
    margin,
    margin,
    canvas.width - 2 * margin,
    canvas.height - 2 * margin,
  );

  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({
      tessedit_char_whitelist: "0123456789",
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
    });
    const { data } = await worker.recognize(canvas);
    return data.confidence >= 60 ? digitsOnly(data.text) : "";
  } finally {
    await worker.terminate();
  }
}
