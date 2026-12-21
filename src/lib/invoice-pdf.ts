import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * An invoice PDF is customer data, so it lives in one folder of the phone's
 * cache that holds at most one file and is emptied with the rest of the
 * cached data on a 401 or a sign-out (protected decision "401 wipes
 * everything"). It is never put anywhere public: Share hands the file to the
 * phone's share sheet, never a link (lead, 13:10, screen 07).
 */
function folder() {
  return new Directory(Paths.cache, 'invoices');
}

/** "INV/2026/0042" → "INV-2026-0042.pdf": the invoice name is the file name the customer sees. */
export function pdfFileName(invoiceName: string) {
  const safe = invoiceName.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return (safe || 'invoice') + '.pdf';
}

export async function clearInvoicePdfs() {
  const dir = folder();
  if (dir.exists) dir.delete();
}

async function save(bytes: ArrayBuffer, invoiceName: string) {
  await clearInvoicePdfs();
  const dir = folder();
  dir.create({ idempotent: true, intermediates: true });
  const file = new File(dir, pdfFileName(invoiceName));
  await file.write(new Uint8Array(bytes));
  return file;
}

/** Opens the PDF in the phone's own viewer (Quick Look on iOS, a PDF app on Android). */
export async function viewPdf(bytes: ArrayBuffer, invoiceName: string) {
  const file = await save(bytes, invoiceName);
  if (await file.canPreview()) return file.preview();
  // No PDF viewer installed: the share sheet still lets the person open or send it.
  return sharePdf(bytes, invoiceName, file);
}

export async function sharePdf(bytes: ArrayBuffer, invoiceName: string, saved?: File) {
  const file = saved ?? (await save(bytes, invoiceName));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: invoiceName });
}
