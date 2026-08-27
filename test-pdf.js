import { generateDIPDF } from './src/lib/pdfGenerator.js';

const mockDi = {
  di_number: 1234,
  date: new Date().toISOString(),
  container_code: 'CONT-123',
  producer_name: 'Test',
  producer_address: 'Test Addr',
  site_name: 'Site',
  site_address: 'Site Addr',
  waste_ler_code: '123',
  waste_description: 'Waste',
};

try {
  const result = generateDIPDF(mockDi);
  console.log("SUCCESS. Length:", result.length);
} catch (e) {
  console.error("ERROR:", e);
}
