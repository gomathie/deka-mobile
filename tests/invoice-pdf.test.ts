const mockFolder = { exists: true, delete: jest.fn(), create: jest.fn() };
jest.mock('expo-file-system', () => ({
  Directory: jest.fn(() => mockFolder),
  File: jest.fn(),
  Paths: { cache: 'cache' },
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));

import { clearInvoicePdfs, pdfFileName } from '../src/lib/invoice-pdf';

describe('invoice PDF', () => {
  it('names the file after the invoice, with no path characters', () => {
    expect(pdfFileName('INV/2026/0042')).toBe('INV-2026-0042.pdf');
    expect(pdfFileName('../../etc')).toBe('etc.pdf');
    expect(pdfFileName('///')).toBe('invoice.pdf');
  });

  // Protected decision "401 wipes everything": the PDF folder is part of the cache.
  it('empties the PDF folder when the cache is cleared', async () => {
    await clearInvoicePdfs();
    expect(mockFolder.delete).toHaveBeenCalledTimes(1);
  });
});
