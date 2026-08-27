import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { MockContainer } from './mockData';

const formatStatus = (s: string) => s.replace('_', ' ');

export const exportContainersToPDF = (containers: MockContainer[]) => {
  const doc = new jsPDF();
  
  doc.setFontSize(18);
  doc.text('Listado de Contenedores - BIOBLOCK', 14, 22);
  
  doc.setFontSize(11);
  doc.text(`Fecha: ${new Date().toLocaleDateString('es-ES')}`, 14, 30);
  
  const tableData = containers.map(c => [
    c.public_code,
    formatStatus(c.status),
    c.customer || '—',
    c.address || '—',
    c.last_update ? new Date(c.last_update).toLocaleDateString('es-ES') : '—'
  ]);

  autoTable(doc, {
    startY: 35,
    head: [['Código', 'Estado', 'Cliente / Empresa', 'Ubicación', 'Últ. Act.']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [22, 101, 52] }, // Verde BIOBLOCK
  });

  doc.save('Listado_Contenedores_Bioblock.pdf');
};

export const exportContainersToExcel = (containers: MockContainer[]) => {
  const worksheetData = containers.map(c => ({
    'Código Contenedor': c.public_code,
    'Estado': formatStatus(c.status),
    'Cliente / Empresa': c.customer || '',
    'Ubicación / Dirección': c.address || '',
    'Fecha Última Actualización': c.last_update ? new Date(c.last_update).toLocaleString('es-ES') : '',
    'Latitud': c.latitude,
    'Longitud': c.longitude
  }));

  const worksheet = XLSX.utils.json_to_sheet(worksheetData);
  const workbook = XLSX.utils.book_new();
  
  // Ajustar anchos de columna
  worksheet['!cols'] = [
    { wch: 15 }, // Código
    { wch: 20 }, // Estado
    { wch: 30 }, // Cliente
    { wch: 40 }, // Ubicación
    { wch: 20 }, // Fecha
    { wch: 15 }, // Latitud
    { wch: 15 }, // Longitud
  ];

  XLSX.utils.book_append_sheet(workbook, worksheet, "Contenedores");
  XLSX.writeFile(workbook, "Listado_Contenedores_Bioblock.xlsx");
};
