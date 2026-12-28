export async function readDocument(file: File) {
  if (file.size > 5 * 1024 * 1024)
    throw new Error("Choose a file smaller than 5 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  let text: string;
  if (ext === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
    });
    const pdf = await task.promise;
    try {
      if (pdf.numPages > 30)
        throw new Error("Choose a PDF with 30 pages or fewer.");
      const pages = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        const content = await (await pdf.getPage(p)).getTextContent();
        pages.push(
          content.items
            .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : ""))
            .join(""),
        );
      }
      text = pages.join("\n\n").trim();
    } finally {
      await task.destroy();
    }
    if (!text)
      throw new Error(
        "No selectable text found. For a scanned page, use screenshot transcription.",
      );
  } else if (["txt", "md", "eml"].includes(ext || "")) text = await file.text();
  else throw new Error("Supported documents: PDF, TXT, MD and EML.");
  if (text.length > 5000)
    throw new Error(
      "This file contains more than 5,000 characters. Paste the relevant passage instead.",
    );
  return text;
}
