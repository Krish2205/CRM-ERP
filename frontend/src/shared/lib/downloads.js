import api from "@/shared/api/httpClient.js";
import { showMessage } from "@/shared/lib/errors.js";

function parseFilename(contentDisposition) {
  if (!contentDisposition || typeof contentDisposition !== "string") {
    return null;
  }

  // RFC 5987: filename*=UTF-8''encoded-name.pdf
  const utfMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // Fall through to basic filename parsing.
    }
  }

  const asciiMatch = contentDisposition.match(/filename=([^;]+)/i);
  if (asciiMatch?.[1]) {
    return asciiMatch[1].trim().replace(/^"|"$/g, "");
  }

  return null;
}

export async function downloadPdf(path, fallbackFilename) {
  showMessage("PDF download started.", { type: "info" });

  let response;
  try {
    response = await api.get(path, {
      responseType: "blob",
      timeout: 60000,
    });
  } catch (error) {
    const blobData = error?.response?.data;
    if (blobData instanceof Blob) {
      try {
        const text = await blobData.text();
        const parsed = JSON.parse(text);
        const message =
          parsed?.error?.message ||
          parsed?.message ||
          parsed?.detail;
        if (typeof message === "string" && message.trim()) {
          error.message = message.trim();
        }
      } catch {
        // Ignore parse errors and keep original error.
      }
    }
    throw error;
  }

  const blob = response.data instanceof Blob
    ? response.data
    : new Blob([response.data], { type: "application/pdf" });
  const objectUrl = window.URL.createObjectURL(blob);

  try {
    const disposition = response.headers?.["content-disposition"];
    const filename = parseFilename(disposition) || fallbackFilename || "download.pdf";

    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showMessage(`PDF downloaded successfully: ${filename}`, { type: "success" });
  } finally {
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
  }
}

export async function downloadElementAsPdf(element, fallbackFilename) {
  if (!element) {
    throw new Error("Preview is not ready yet.");
  }

  showMessage("Preview PDF download started.", { type: "info" });

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  const existingExportId = element.getAttribute("data-pdf-export-id");
  const exportId = existingExportId || `pdf-${Date.now()}`;
  if (!existingExportId) {
    element.setAttribute("data-pdf-export-id", exportId);
  }

  let canvas;
  try {
    canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      windowWidth: element.scrollWidth || element.clientWidth,
      windowHeight: element.scrollHeight || element.clientHeight,
      onclone: (clonedDoc) => {
        const clonedRoot = clonedDoc.querySelector(`[data-pdf-export-id="${exportId}"]`);
        if (clonedRoot) {
          // Capture the canonical A4 layout without viewport-fit transforms/shadows.
          clonedRoot.style.transform = "none";
          clonedRoot.style.transformOrigin = "top left";
          clonedRoot.style.boxShadow = "none";
          clonedRoot.style.filter = "none";

          // Fit only table sections to keep content on one page, while preserving other text sizes.
          const tableBlocks = Array.from(clonedRoot.querySelectorAll("[data-pdf-fit-table]"));
          if (tableBlocks.length > 0) {
            const minHeight = Number.parseFloat(clonedDoc.defaultView?.getComputedStyle(clonedRoot).minHeight || "0");
            const targetHeight = minHeight > 0 ? minHeight : clonedRoot.clientHeight;
            let overflow = clonedRoot.scrollHeight - targetHeight;
            const allCells = Array.from(clonedRoot.querySelectorAll("[data-pdf-fit-table] th, [data-pdf-fit-table] td"));
            const allTables = Array.from(clonedRoot.querySelectorAll("[data-pdf-fit-table] table"));
            let scale = 1;
            let pass = 0;

            while (overflow > 0 && pass < 8) {
              scale = Math.max(0.78, scale - 0.04);

              tableBlocks.forEach((block) => {
                block.style.fontSize = `${Math.round(scale * 100)}%`;
                block.style.lineHeight = "1.15";
              });

              allTables.forEach((table) => {
                table.style.lineHeight = "1.15";
              });

              allCells.forEach((cell) => {
                cell.style.paddingTop = `${Math.max(1, Math.round(4 * scale))}px`;
                cell.style.paddingBottom = `${Math.max(1, Math.round(4 * scale))}px`;
                cell.style.paddingLeft = `${Math.max(2, Math.round(8 * scale))}px`;
                cell.style.paddingRight = `${Math.max(2, Math.round(8 * scale))}px`;
              });

              overflow = clonedRoot.scrollHeight - targetHeight;
              pass += 1;
              if (scale <= 0.78) break;
            }
          }
        }
      },
    });
  } finally {
    if (!existingExportId) {
      element.removeAttribute("data-pdf-export-id");
    }
  }

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const canvasRatio = canvas.width / canvas.height;
  const pageRatio = pageWidth / pageHeight;

  let renderWidth = pageWidth;
  let renderHeight = pageHeight;
  let x = 0;
  let y = 0;

  if (Math.abs(canvasRatio - pageRatio) > 0.002) {
    if (canvasRatio > pageRatio) {
      renderWidth = pageWidth;
      renderHeight = pageWidth / canvasRatio;
      y = (pageHeight - renderHeight) / 2;
    } else {
      renderHeight = pageHeight;
      renderWidth = pageHeight * canvasRatio;
      x = (pageWidth - renderWidth) / 2;
    }
  }

  // Always export as a single-page PDF.
  pdf.addImage(imgData, "PNG", x, y, renderWidth, renderHeight, undefined, "FAST");

  const filename = fallbackFilename || "preview.pdf";
  pdf.save(filename);
  showMessage(`PDF downloaded successfully: ${filename}`, { type: "success" });
}
