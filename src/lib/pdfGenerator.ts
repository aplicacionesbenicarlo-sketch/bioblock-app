// ============================================================
// pdfGenerator.ts — Generación de PDF para DI y Albarán
// Usa jsPDF (sin html2canvas). Layout programático en A4.
// ============================================================

import { jsPDF } from 'jspdf';
import { BIOBLOC_DATA, TRAIMED_DATA } from './masterData';

// Auxiliar: texto con fallback
const t = (v?: string | null) => v || '—';

// Auxiliar: fecha formateada
const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

// Auxiliar: dibujar línea separadora
const hr = (doc: jsPDF, y: number, color = [200, 200, 200]) => {
  doc.setDrawColor(...(color as [number, number, number]));
  doc.line(15, y, 195, y);
};

// Auxiliar: dibujar un bloque de sección
const sectionTitle = (doc: jsPDF, y: number, text: string): number => {
  doc.setFillColor(22, 101, 52); // verde oscuro BIOBLOC
  doc.rect(15, y, 180, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(text, 18, y + 5);
  doc.setTextColor(0, 0, 0);
  return y + 10;
};

// Auxiliar: campo etiqueta + valor
const field = (doc: jsPDF, x: number, y: number, label: string, value: string, maxW = 80) => {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(label.toUpperCase(), x, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(t(value), x, y + 4.5, { maxWidth: maxW });
};

// ── Número formateado ───────────────────────────────────────
export const formatDINumber = (n: number | string) => `DI-${String(n).padStart(6, '0')}`;
export const formatABNumber = (n: number | string) => `AB-${String(n).padStart(6, '0')}`;

// ============================================================
// DI Data
// ============================================================
export interface DIData {
  di_number: number | string;
  qr_token?: string; // Token unico para el DeCA
  date: string;
  // Contenedor
  container_code: string;
  // Productor (cliente en cuya obra está el contenedor)
  producer_name: string;
  producer_cif?: string;
  producer_address: string;
  producer_city?: string;
  producer_cp?: string;
  // Punto de recogida
  site_name: string;
  site_address: string;
  site_city?: string;
  site_province?: string;
  contact_name?: string;
  contact_phone?: string;
  client_email?: string;
  // Residuo
  waste_ler_code: string;
  waste_description: string;
  waste_quantity?: string;
  waste_unit?: string;
  // Transportista (BIOBLOC)
  truck_plate?: string;
  driver_name?: string;
  // Observaciones
  notes?: string;
}

// ============================================================
// Generar PDF del DI
// ============================================================
import QRCode from 'qrcode';

export const generateDIPDF = async (data: DIData): Promise<string> => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // ── CABECERA ──────────────────────────────────────────────
  // Bloque verde cabecera
  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, 210, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('BIOBLOC', 15, 12);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`${BIOBLOC_DATA.address} · ${BIOBLOC_DATA.cp} ${BIOBLOC_DATA.city} (${BIOBLOC_DATA.province})`, 15, 18);
  if (BIOBLOC_DATA.phone) doc.text(`Tel: ${BIOBLOC_DATA.phone}  ·  ${BIOBLOC_DATA.email || ''}`, 15, 22.5);

  // Número DI y fecha en cabecera
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const diNum = typeof data.di_number === 'number' ? formatDINumber(data.di_number) : data.di_number;
  doc.text(diNum, 195, 10, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Fecha: ${fmtDate(data.date)}`, 195, 16, { align: 'right' });
  doc.text(`Contenedor: ${data.container_code}`, 195, 21, { align: 'right' });

  // Título del documento
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('DOCUMENTO DE IDENTIFICACION', 105, 36, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text('Transporte de residuos no peligrosos — RD 553/2020', 105, 41, { align: 'center' });

  hr(doc, 44, [34, 197, 94]);

  // ── CAJA DE CONTROL ELECTRÓNICO (QR) ─────────────────────
  let y_start = 47;
  if (data.qr_token) {
    // Caja para el QR (Parte superior derecha)
    doc.setDrawColor(22, 101, 52);
    doc.setFillColor(240, 253, 244);
    doc.roundedRect(130, 48, 65, 35, 2, 2, 'FD');
    
    doc.setTextColor(22, 101, 52);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text('DOCUMENTO ELECTRÓNICO DE CONTROL', 162.5, 52, { align: 'center' });
    
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(6);
    doc.text(`ID: DI-2026-${data.qr_token.split('-')[0].toUpperCase()}`, 162.5, 56, { align: 'center' });
    
    // Generar e insertar QR
    // Asumimos un dominio base para la URL del documento
    // En produccion se puede usar una env var.
    const baseUrl = window.location.origin;
    const qrUrl = `${baseUrl}/d/${data.qr_token}`;
    try {
      const qrDataUrl = await QRCode.toDataURL(qrUrl, { margin: 1, scale: 5 });
      doc.addImage(qrDataUrl, 'PNG', 152.5, 58, 20, 20);
    } catch (err) {
      console.error("Error generating QR for PDF", err);
    }
    
    doc.setFontSize(5);
    doc.setTextColor(100, 100, 100);
    doc.text('Escanee este código para', 162.5, 80, { align: 'center' });
    doc.text('consultar el documento original', 162.5, 82, { align: 'center' });
  }

  // ── SECCIÓN 1: PRODUCTOR ─────────────────────────────────
  let y = sectionTitle(doc, data.qr_token ? y_start + 40 : y_start, '1. PRODUCTOR / POSEEDOR DEL RESIDUO');
  field(doc, 15, y, 'Razon Social / Nombre', data.producer_name, 90);
  field(doc, 115, y, 'CIF/NIF', data.producer_cif || '—', 80);
  y += 12;
  field(doc, 15, y, 'Domicilio', data.producer_address, 90);
  field(doc, 115, y, 'CP y Municipio', `${data.producer_cp || ''} ${data.producer_city || ''}`.trim(), 80);
  y += 12;

  // ── SECCIÓN 2: PUNTO DE RECOGIDA ─────────────────────────
  y = sectionTitle(doc, y, '2. PUNTO DE RECOGIDA');
  field(doc, 15, y, 'Obra / Instalacion', data.site_name, 90);
  field(doc, 115, y, 'Contenedor No.', data.container_code, 80);
  y += 12;
  field(doc, 15, y, 'Direccion de recogida', data.site_address, 90);
  field(doc, 115, y, 'Contacto', `${t(data.contact_name)}  ${t(data.contact_phone)}`, 80);
  y += 12;

  // ── SECCIÓN 3: RESIDUO ───────────────────────────────────
  y = sectionTitle(doc, y, '3. IDENTIFICACION DEL RESIDUO');
  field(doc, 15, y, 'Codigo LER', data.waste_ler_code, 45);
  field(doc, 65, y, 'Descripcion del residuo', data.waste_description, 100);
  y += 12;
  field(doc, 15, y, 'Cantidad estimada', data.waste_quantity || '—', 45);
  field(doc, 65, y, 'Unidad', data.waste_unit || 'toneladas', 45);
  y += 12;

  // ── SECCIÓN 4: TRANSPORTISTA (BIOBLOC) ──────────────────
  y = sectionTitle(doc, y, '4. TRANSPORTISTA');
  field(doc, 15, y, 'Razon Social', BIOBLOC_DATA.name, 90);
  field(doc, 115, y, 'CIF/NIF', BIOBLOC_DATA.cif, 80);
  y += 12;
  field(doc, 15, y, 'Domicilio', `${BIOBLOC_DATA.address}, ${BIOBLOC_DATA.cp} ${BIOBLOC_DATA.city}`, 90);
  field(doc, 115, y, 'No. Autorizacion Transporte', BIOBLOC_DATA.auth_transport || '—', 80);
  y += 12;
  field(doc, 15, y, 'Matricula Vehiculo', data.truck_plate || '—', 45);
  field(doc, 65, y, 'Conductor', data.driver_name || '—', 80);
  field(doc, 115, y, 'NIMA', BIOBLOC_DATA.nima || '—', 80);
  y += 12;

  // ── SECCIÓN 5: DESTINATARIO (TRAIMED) ────────────────────
  y = sectionTitle(doc, y, '5. DESTINATARIO / INSTALACION DE GESTION');
  field(doc, 15, y, 'Razon Social', TRAIMED_DATA.name, 90);
  field(doc, 115, y, 'CIF/NIF', TRAIMED_DATA.cif, 80);
  y += 12;
  field(doc, 15, y, 'Domicilio', `${TRAIMED_DATA.address}, ${TRAIMED_DATA.cp} ${TRAIMED_DATA.city}`, 90);
  field(doc, 115, y, 'No. Autorizacion Gestora', TRAIMED_DATA.auth_gestora || '—', 80);
  y += 12;
  field(doc, 15, y, 'NIMA', TRAIMED_DATA.nima || '—', 90);
  y += 12;

  // ── OBSERVACIONES ─────────────────────────────────────────
  if (data.notes) {
    y = sectionTitle(doc, y, '6. OBSERVACIONES');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(data.notes, 15, y, { maxWidth: 180 });
    y += 12;
  }

  // ── FIRMA / ACEPTACION ────────────────────────────────────
  hr(doc, y + 2, [100, 100, 100]);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('Fecha de aceptacion:', 15, y);
  doc.text('Firma del poseedor / representante:', 105, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(fmtDate(data.date), 15, y + 8);

  // Recuadro firma
  doc.setDrawColor(150, 150, 150);
  doc.rect(105, y + 2, 90, 22);
  doc.setFontSize(7);
  doc.setTextColor(150, 150, 150);
  doc.text('Firma y sello del productor', 107, y + 4);

  // ── PIE ───────────────────────────────────────────────────
  const pageH = 297;
  doc.setFillColor(22, 101, 52);
  doc.rect(0, pageH - 10, 210, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.text(`${diNum} · ${BIOBLOC_DATA.name} · Generado el ${fmtDate(new Date().toISOString())}`, 105, pageH - 4, { align: 'center' });

  return doc.output('datauristring');
};

// ============================================================
// Albarán Data
// ============================================================
export interface AlbaranData {
  albaran_number: number | string;
  date: string;
  container_code: string;
  client_name: string;
  client_cif: string;
  client_address: string;
  client_phone: string;
  client_email?: string;
  site_name: string;
  site_address: string;
  site_city: string;
  site_province: string;
  service_type: string;    // ej: "Recogida de contenedor"
  waste_ler_code?: string;
  waste_description?: string;
  truck_plate?: string;
  description?: string;
  // Firma
  signer_name: string;
  signature_dataurl: string;   // PNG data URL del canvas
  // Operario
  operator_name: string;
  notes?: string;
}

// ============================================================
// Generar PDF del Albarán
// ============================================================
export const generateAlbaranPDF = (data: AlbaranData): string => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // ── CABECERA ──────────────────────────────────────────────
  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, 210, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('BIOBLOC', 15, 12);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`${BIOBLOC_DATA.address} · ${BIOBLOC_DATA.cp} ${BIOBLOC_DATA.city} (${BIOBLOC_DATA.province})`, 15, 18);
  doc.text(`Tel: ${BIOBLOC_DATA.phone || ''}  ·  ${BIOBLOC_DATA.email || ''}`, 15, 22.5);

  const abNum = formatABNumber(data.albaran_number);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(abNum, 195, 10, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Fecha: ${fmtDate(data.date)}`, 195, 16, { align: 'right' });
  doc.text(`Contenedor: ${data.container_code}`, 195, 21, { align: 'right' });

  // Título
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const titleText = data.service_type.includes('Entrega') ? 'ALBARAN DE ENTREGA' : 'ALBARAN DE RECOGIDA';
  doc.text(titleText, 105, 36, { align: 'center' });
  hr(doc, 40, [34, 197, 94]);

  // ── DATOS DEL CLIENTE ─────────────────────────────────────
  let y = sectionTitle(doc, 43, 'DATOS DEL CLIENTE');
  field(doc, 15, y, 'Nombre / Empresa', data.client_name, 90);
  field(doc, 115, y, 'CIF/NIF', data.client_cif || '—', 80);
  y += 12;
  field(doc, 15, y, 'Domicilio', data.client_address || '—', 90);
  field(doc, 115, y, 'Telefono', data.client_phone || '—', 80);
  y += 12;

  // ── DATOS DE LA OBRA ──────────────────────────────────────
  y = sectionTitle(doc, y, 'OBRA / UBICACION');
  field(doc, 15, y, 'Nombre de la obra', data.site_name, 90);
  field(doc, 115, y, 'Contenedor No.', data.container_code, 80);
  y += 12;
  field(doc, 15, y, 'Direccion', data.site_address, 180);
  y += 12;

  // ── DESCRIPCION DEL SERVICIO ──────────────────────────────
  y = sectionTitle(doc, y, 'DESCRIPCION DEL SERVICIO');
  field(doc, 15, y, 'Tipo de servicio', data.service_type, 90);
  field(doc, 115, y, 'Conductor', data.operator_name, 80);
  y += 12;
  field(doc, 15, y, 'Camion / Matricula', data.truck_plate || '—', 90);
  field(doc, 115, y, 'Codigo LER', data.waste_ler_code || '—', 80);
  y += 12;

  if (data.waste_description) {
    field(doc, 15, y, 'Tipo Residuo', data.waste_description, 180);
    y += 12;
  }

  if (data.description) {
    field(doc, 15, y, 'Descripcion', data.description, 180);
    y += 12;
  }

  if (data.notes) {
    field(doc, 15, y, 'Observaciones', data.notes, 180);
    y += 12;
  }

  // ── CONFORMIDAD / FIRMA ───────────────────────────────────
  y = sectionTitle(doc, y + 2, 'CONFORMIDAD DEL CLIENTE');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(60, 60, 60);
  doc.text(
    'El cliente declara haber recibido el servicio descrito en conformidad con las condiciones acordadas.',
    15, y, { maxWidth: 180 }
  );
  y += 8;

  // Bloque izquierdo: fecha + nombre firmante
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('FECHA', 15, y);
  doc.text('NOMBRE Y DNI DEL FIRMANTE', 80, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(fmtDate(data.date), 15, y + 6);
  doc.text(t(data.signer_name), 80, y + 6);
  y += 14;

  // Firma (imagen del canvas)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('FIRMA DEL CLIENTE:', 15, y);

  if (data.signature_dataurl && data.signature_dataurl.startsWith('data:image')) {
    doc.addImage(data.signature_dataurl, 'PNG', 15, y + 2, 80, 30);
    doc.setDrawColor(180, 180, 180);
    doc.rect(15, y + 2, 80, 30);
  } else {
    doc.setDrawColor(180, 180, 180);
    doc.rect(15, y + 2, 80, 30);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text('Sin firma', 55, y + 18, { align: 'center' });
  }

  // Conforme empresa (derecha)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('CONFORME BIOBLOC:', 115, y);
  doc.setDrawColor(180, 180, 180);
  doc.rect(115, y + 2, 80, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(60, 60, 60);
  doc.text(data.operator_name, 117, y + 12);

  // ── PIE ───────────────────────────────────────────────────
  const pageH = 297;
  doc.setFillColor(22, 101, 52);
  doc.rect(0, pageH - 10, 210, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.text(
    `${abNum} · ${BIOBLOC_DATA.name} · Generado el ${fmtDate(new Date().toISOString())}`,
    105, pageH - 4, { align: 'center' }
  );

  return doc.output('datauristring');
};

// ============================================================
// Compartir / Descargar PDF
// ============================================================
export const sharePDF = async (dataUrl: string, filename: string): Promise<void> => {
  let blob: Blob;
  try {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    blob = new Blob([u8arr], { type: mime });
  } catch (e) {
    console.error("Error procesando PDF", e);
    return;
  }

  // Intentar Web Share API
  if (navigator.share) {
    try {
      const file = new File([blob], filename, { type: 'application/pdf' });
      if ((navigator as any).canShare?.({ files: [file] })) {
        await navigator.share({ title: filename, files: [file] });
        return;
      }
    } catch (e) {
      console.log("Web Share cancelado o falló, cayendo a descarga local");
    }
  }

  // Fallback: descarga directa segura usando Blob URL
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
};
