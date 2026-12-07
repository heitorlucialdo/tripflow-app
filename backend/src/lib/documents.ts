import mammoth from "mammoth";

// Roteiro que o grupo já montou (Word ou PDF) vira texto para a IA seguir
export const DOC_MAX_BYTES = 2.5 * 1024 * 1024;
const TEXT_MAX_CHARS = 15000;

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export class DocumentError extends Error {}

// Carregado só quando chega um PDF: se a biblioteca falhar, o resto do servidor continua no ar.
// O módulo "worker" vem antes porque é ele que leva o canvas e o worker para o pacote da Vercel.
async function pdfText(data: Buffer): Promise<string> {
  const { CanvasFactory, getData } = await import("pdf-parse/worker");
  const { PDFParse } = await import("pdf-parse");
  PDFParse.setWorker(getData());
  const parser = new PDFParse({ data, CanvasFactory });
  try { return (await parser.getText()).text; } finally { await parser.destroy(); }
}

export async function documentText(dataUrl: string): Promise<string> {
  const match = dataUrl.match(/^data:([^;]*);base64,(.+)$/);
  if (!match) throw new DocumentError("Arquivo inválido.");
  const [, mime, b64] = match;
  const buffer = Buffer.from(b64, "base64");
  if (buffer.length > DOC_MAX_BYTES) throw new DocumentError("Arquivo grande demais (máx. 2,5 MB).");

  let text: string;
  if (mime === PDF || buffer.subarray(0, 4).toString() === "%PDF") {
    text = await pdfText(buffer);
  } else if (mime === DOCX || buffer.subarray(0, 2).toString() === "PK") {
    text = (await mammoth.extractRawText({ buffer })).value;
  } else {
    throw new DocumentError("Envie um arquivo PDF ou Word (.docx).");
  }

  const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (clean.length < 20) throw new DocumentError("Não encontrei texto nesse arquivo. Se for um PDF escaneado, envie a versão em Word.");
  return clean.slice(0, TEXT_MAX_CHARS);
}
