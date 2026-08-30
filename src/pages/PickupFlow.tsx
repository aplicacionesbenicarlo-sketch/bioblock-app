import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FileText, PenTool, CheckCircle, ChevronLeft, Share2, Mail } from 'lucide-react';
import {
  getService, updateService, addDocument, uploadFile, updateContainerStatus,
  createTransportDocument, calculateSHA256,
  type Service, type ServiceDocument,
} from '../lib/serviceStore';
import { getDocuments } from '../lib/serviceStore';
import {
  generateDIPDF, generateAlbaranPDF, sharePDF,
  formatDINumber, formatABNumber, type DIData, type AlbaranData,
} from '../lib/pdfGenerator';
import { sendDocumentEmail } from '../lib/emailService';
import { BIOBLOC_DATA, TRUCKS } from '../lib/masterData';
import { useLerStore } from '../stores/lerStore';
import { useAuthStore } from '../stores/authStore';
import SignaturePad from '../components/SignaturePad';
import './PickupFlow.css';

// ── Tipos locales ──────────────────────────────────────────
type Step = 'DI' | 'ALBARAN';

const STEPS: { id: Step; emoji: string; label: string }[] = [
  { id: 'DI',      emoji: '📄', label: 'DI' },
  { id: 'ALBARAN', emoji: '✍️', label: 'Albarán' }
];

// ── Helpers ────────────────────────────────────────────────
const todayISO = () => new Date().toISOString().split('T')[0];
const nowISO   = () => new Date().toISOString();
const nextDINum   = () => Math.floor(Math.random() * 90000) + 10000; // mock; en prod usar sequence
const nextABNum   = () => Math.floor(Math.random() * 90000) + 10000;

export const previewPdf = (dataUrl: string) => {
  try {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    const blob = new Blob([u8arr], { type: mime });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  } catch (e) {
    console.error("Error previewing PDF", e);
    alert('No se pudo abrir la vista previa.');
  }
};

// ── Componente principal ───────────────────────────────────
const PickupFlow = () => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();
  const { users, profile } = useAuthStore();
  const { lerCodes: LER_CODES } = useLerStore();
  const conductors = users.filter(u => u.role === 'conductor');
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const [service, setService] = useState<Service | null>(null);

  useEffect(() => {
    if (isAdmin) {
      alert("Acceso denegado: Los administradores no pueden iniciar recogidas.");
      navigate('/pickups');
    }
  }, [isAdmin, navigate]);
  const [docs, setDocs] = useState<ServiceDocument[]>([]);
  const [step, setStep] = useState<Step>('DI');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // DI form state
  const [diData, setDiData] = useState<DIData>({
    di_number: nextDINum(),
    date: todayISO(),
    container_code: '',
    producer_name: '',
    producer_cif: '',
    producer_address: '',
    producer_city: '',
    producer_cp: '',
    site_name: '',
    site_address: '',
    site_city: '',
    site_province: '',
    contact_name: '',
    contact_phone: '',
    waste_ler_code: '17 09 04',
    waste_description: 'Mezclas de residuos de construcción y demolición',
    waste_quantity: '',
    waste_unit: 'toneladas',
    truck_plate: '',
    driver_name: '',
    notes: '',
    client_email: '',
  });
  const [diPdfUrl, setDiPdfUrl] = useState<string | null>(null);
  const [diSaved, setDiSaved] = useState(false);

  // Albarán form state
  const [abData, setAbData] = useState<AlbaranData>({
    albaran_number: nextABNum(),
    date: todayISO(),
    container_code: '',
    client_name: '',
    client_cif: '',
    client_address: '',
    client_phone: '',
    client_email: '',
    site_name: '',
    site_address: '',
    site_city: '',
    site_province: '',
    service_type: 'Recogida de contenedor',
    description: '',
    signer_name: '',
    signature_dataurl: '',
    operator_name: 'Operario BIOBLOC',
    notes: '',
  });
  const [abPdfUrl, setAbPdfUrl] = useState<string | null>(null);
  const [abSaved, setAbSaved] = useState(false);
  const [showSignPad, setShowSignPad] = useState(false);

  // Email simulation states
  const [sendingEmailDI, setSendingEmailDI] = useState(false);
  const [emailSentDI, setEmailSentDI] = useState(false);
  const [sendingEmailAB, setSendingEmailAB] = useState(false);
  const [emailSentAB, setEmailSentAB] = useState(false);

  // Sync DI data to Albarán data
  useEffect(() => {
    setAbData(prev => ({
      ...prev,
      date: diData.date || prev.date,
      client_name: diData.producer_name || prev.client_name,
      client_cif: diData.producer_cif || prev.client_cif,
      client_address: diData.producer_address || prev.client_address,
      client_phone: diData.contact_phone || diData.contact_name || prev.client_phone,
      client_email: diData.client_email || prev.client_email,
      site_name: diData.site_name || prev.site_name,
      site_address: diData.site_address || prev.site_address,
      operator_name: diData.driver_name || prev.operator_name,
      signer_name: prev.signer_name || diData.contact_name || diData.producer_name || '',
      waste_ler_code: diData.waste_ler_code,
      waste_description: diData.waste_description,
      truck_plate: diData.truck_plate,
    }));
  }, [diData]);

  // ── Cargar servicio ──────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      if (!serviceId) return;
      setIsLoading(true);
      const svc = await getService(serviceId);
      if (!svc) { navigate('/pickups'); return; }
      setService(svc);
      const d = await getDocuments(serviceId);
      setDocs(d);

      // Autocompletar campos del DI
      setDiData(prev => ({
        ...prev,
        container_code: svc.container_code || svc.container_id,
        producer_name:    svc.customer_name || '',
        producer_cif:     svc.customer_cif  || '',
        producer_address: svc.site_address  || '',
        producer_city:    svc.site_city     || '',
        producer_cp:      '', // We can map this if needed, but for now leave empty
        site_name:        svc.site_name     || '',
        site_address:     svc.site_address  || '',
        site_city:        svc.site_city     || '',
        site_province:    svc.site_province || '',
        contact_name:     svc.contact_name  || '',
        contact_phone:    svc.contact_phone || '',
        client_email:     (svc as any).customer_email || '', // Add mapping
        truck_plate:      svc.truck_plate   || '',
        driver_name:      profile?.name     || '',
      }));

      // Autocompletar campos del Albarán
      setAbData(prev => ({
        ...prev,
        container_code:  svc.container_code || svc.container_id,
        client_name:     svc.customer_name  || '',
        client_cif:      svc.customer_cif   || '',
        client_phone:    svc.contact_phone  || '',
        site_name:       svc.site_name      || '',
        site_address:    svc.site_address   || '',
        site_city:       svc.site_city      || '',
        site_province:   svc.site_province  || '',
      }));

      // Ver si ya hay docs guardados
      const hasDI = d.some(x => x.doc_type === 'DI');
      const hasAB = d.some(x => x.doc_type === 'ALBARAN');
      if (hasDI) setStep('ALBARAN');

      setIsLoading(false);
    };
    load();
  }, [serviceId, navigate]);

  const handleGenerateAndSaveDI = async () => {
    if (isAdmin) {
      alert("Error: Los administradores no tienen permisos para iniciar una recogida ni generar su documentación.");
      return;
    }

    // 1. Validar los datos
    if (!diData.waste_description) {
      alert('Debes indicar la descripción del residuo.');
      return;
    }
    if (!diData.producer_name || !diData.producer_cif || !diData.site_address) {
      alert('Debes completar los datos del Productor (Nombre, CIF/NIF y Dirección).');
      return;
    }
    if (!diData.contact_phone && !diData.contact_name) {
      alert('Debes indicar un teléfono o persona de contacto.');
      return;
    }
    if (!diData.truck_plate || !diData.driver_name) {
      alert('Debes seleccionar el camión y el conductor (operario).');
      return;
    }

    if (!service) return;
    setIsSaving(true);
    
    try {
      // 2. Generar número/token
      const qrToken = diData.qr_token || crypto.randomUUID();
      const newData = { ...diData, qr_token: qrToken };
      setDiData(newData);
      
      // 3. Generar PDF
      const url = await generateDIPDF(newData);
      setDiPdfUrl(url);

      // 4. Subir archivo
      const filename = `${formatDINumber(Number(newData.di_number))}.pdf`;
      const fileUrl  = await uploadFile(url, filename, service.id);
      
      // 5. Calcular Hash
      let pdfHash = '';
      try {
        const arr = url.split(',');
        const mime = arr[0].match(/:(.*?);/)![1];
        const bstr = atob(arr[1]);
        const u8arr = new Uint8Array(bstr.length);
        for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
        const blob = new Blob([u8arr], { type: mime });
        pdfHash = await calculateSHA256(blob);
      } catch(e) { console.error("Error calculating hash", e); }

      // 6. Crear documento de transporte (DeCA)
      await createTransportDocument({
        qr_token: qrToken,
        document_number: formatDINumber(Number(newData.di_number)),
        container_id: service.container_id,
        customer_name: service.customer_name || '',
        producer_name: newData.producer_name,
        transporter_name: 'BIOBLOC S.L.',
        destination_name: 'TRAIMED 21, S.L.U.',
        ler_code: newData.waste_ler_code,
        waste_description: newData.waste_description,
        estimated_weight: newData.waste_quantity ? parseFloat(newData.waste_quantity) : undefined,
        vehicle_plate: newData.truck_plate,
        transport_date: newData.date,
        transport_start_time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        status: 'EN TRANSPORTE',
        pdf_url: fileUrl,
        pdf_hash: pdfHash,
        created_by: newData.driver_name || 'Operario'
      });

      // Guardar también en el histórico viejo para compatibilidad
      await addDocument({
        service_id:   service.id,
        container_id: service.container_id,
        doc_type:     'DI',
        file_url:     fileUrl,
        metadata: { di_number: newData.di_number, waste_ler: newData.waste_ler_code, qr_token: qrToken },
      });

      // 7. Marcar pickup_started
      await updateService(service.id, {
        pickup_started_at: nowISO(),
        pickup_started_by: newData.driver_name || 'Operario',
      });
      await updateContainerStatus(service.container_id, 'EN_BASE_BASCULA', 40.416, 0.427, '', 'Base Biobloc (Pol. Collet)');
      
      // 8. Mostrar pantalla de éxito
      setDiSaved(true);
    } catch (e) {
      console.error(e);
      alert('Error generando o guardando el DI / DeCA. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  // ── Albarán: firma ───────────────────────────────────────
  const handleSignatureConfirm = (dataUrl: string) => {
    setAbData(prev => ({ ...prev, signature_dataurl: dataUrl }));
    setShowSignPad(false);
    // Regenerar PDF con firma
    const url = generateAlbaranPDF({ ...abData, signature_dataurl: dataUrl });
    setAbPdfUrl(url);
  };

  const handleGenerateAB = () => {
    if (!abData.signature_dataurl) {
      alert('El cliente debe firmar el albarán antes de generarlo.');
      return;
    }
    const url = generateAlbaranPDF(abData);
    setAbPdfUrl(url);
  };

  const handleSaveAB = async () => {
    if (!abPdfUrl || !service) return;
    setIsSaving(true);
    try {
      const filename = `${formatABNumber(abData.albaran_number)}.pdf`;
      const fileUrl  = await uploadFile(abPdfUrl, filename, service.id);
      await addDocument({
        service_id:   service.id,
        container_id: service.container_id,
        doc_type:     'ALBARAN',
        file_url:     fileUrl,
        signed_name:  abData.signer_name,
        metadata: { albaran_number: abData.albaran_number, signer: abData.signer_name },
      });
      setAbSaved(true);
    } catch (e) {
      console.error(e);
      alert('Error guardando el albarán. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };


  // ── Render ───────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="pickup-flow container" style={{ textAlign: 'center', paddingTop: '4rem' }}>
        <div className="loading-spinner" />
        <p>Cargando servicio...</p>
      </div>
    );
  }

  if (!service) return null;

  const containerCode = service.container_code || service.container_id;

  return (
    <div className="pickup-flow container animate-fade-in" style={{ paddingBottom: '7rem' }}>

      {/* Cabecera */}
      <div className="pf-header">
        <button className="pf-back" onClick={() => navigate('/pickups')}>
          <ChevronLeft size={20} /> Recogidas
        </button>
        <div>
          <h2 className="pf-title">Recogida {containerCode}</h2>
          <p className="pf-subtitle">{service.customer_name} · {service.site_name}</p>
        </div>
      </div>

      {/* Indicador de pasos */}
      <div className="pf-steps card">
        {STEPS.map((s, i) => {
          const idx   = STEPS.findIndex(x => x.id === step);
          const done  = i < idx || (s.id === 'DI' && diSaved) || (s.id === 'ALBARAN' && abSaved);
          const active = s.id === step;
          return (
            <React.Fragment key={s.id}>
              <div className={`pf-step ${active ? 'active' : ''} ${done ? 'done' : ''}`}>
                <div className="pf-step__icon">{done ? '✅' : s.emoji}</div>
                <span className="pf-step__label">{s.label}</span>
              </div>
              {i < STEPS.length - 1 && <div className={`pf-step-arrow ${done ? 'done' : ''}`}>›</div>}
            </React.Fragment>
          );
        })}
      </div>

      {/* ── PASO 1: DI ──────────────────────────────────── */}
      {step === 'DI' && (
        <div className="pf-section">
          <h3 className="pf-section-title">📄 Paso 1 — Documento de Identificación (DI)</h3>
          <p className="pf-section-sub">Revisa los datos. Los campos marcados con * son obligatorios.</p>

          <div className="card pf-form">
            <div className="pf-form-grid">
              {/* Residuo */}
              <div className="pf-form-group full">
                <label>Código LER *</label>
                <select
                  className="input-field"
                  value={`${diData.waste_ler_code}::${diData.waste_description}`}
                  onChange={e => {
                    const [code, desc] = e.target.value.split('::');
                    setDiData(p => ({
                      ...p,
                      waste_ler_code: code,
                      waste_description: desc || p.waste_description,
                    }));
                  }}
                >
                  {(() => {
                    const grouped = LER_CODES.reduce((acc, ler) => {
                      const clientName = ler.client || 'VARIOS';
                      if (!acc[clientName]) acc[clientName] = [];
                      acc[clientName].push(ler);
                      return acc;
                    }, {} as Record<string, typeof LER_CODES>);
                    
                    const sortedClients = Object.keys(grouped).sort((a, b) => {
                      if (a === 'VARIOS') return 1;
                      if (b === 'VARIOS') return -1;
                      return a.localeCompare(b);
                    });

                    return sortedClients.map(client => (
                      <optgroup key={client} label={client}>
                        {grouped[client].map((l, index) => {
                          const val = `${l.code}::${l.description}`;
                          return (
                            <option key={`${client}-${l.code}-${index}`} value={val}>
                              {l.code} — {l.description.substring(0, 50)}
                            </option>
                          );
                        })}
                      </optgroup>
                    ));
                  })()}
                </select>
              </div>

              <div className="pf-form-group full">
                <label>Descripción del residuo *</label>
                <input className="input-field" value={diData.waste_description}
                  onChange={e => setDiData(p => ({ ...p, waste_description: e.target.value }))} />
              </div>

              {/* Productor */}
              <div className="pf-form-group full pf-section-divider">
                <span className="pf-form-section-label">📍 Productor / Poseedor del residuo</span>
              </div>
              <div className="pf-form-group full">
                <label>Nombre / Empresa *</label>
                <input className="input-field" value={diData.producer_name}
                  onChange={e => setDiData(p => ({ ...p, producer_name: e.target.value }))} />
              </div>
              <div className="pf-form-group">
                <label>CIF/NIF</label>
                <input className="input-field" value={diData.producer_cif || ''}
                  onChange={e => setDiData(p => ({ ...p, producer_cif: e.target.value }))} />
              </div>
              <div className="pf-form-group">
                <label>Contacto</label>
                <input className="input-field" value={diData.contact_name || ''}
                  onChange={e => setDiData(p => ({ ...p, contact_name: e.target.value }))} />
              </div>
              <div className="pf-form-group">
                <label>Teléfono</label>
                <input className="input-field" type="tel" value={diData.contact_phone || ''}
                  onChange={e => setDiData(p => ({ ...p, contact_phone: e.target.value }))} />
              </div>
              <div className="pf-form-group full">
                <label>Email del cliente (Para envío de PDF)</label>
                <input className="input-field" type="email" placeholder="ejemplo@empresa.com" value={diData.client_email || ''}
                  onChange={e => setDiData(p => ({ ...p, client_email: e.target.value }))} />
              </div>
              <div className="pf-form-group full">
                <label>Domicilio / Dirección de recogida *</label>
                <input className="input-field" value={diData.site_address}
                  onChange={e => setDiData(p => ({ ...p, site_address: e.target.value, producer_address: e.target.value }))} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.5rem' }}>
                  <input className="input-field" placeholder="Localidad *" value={diData.site_city}
                    onChange={e => setDiData(p => ({ ...p, site_city: e.target.value, producer_city: e.target.value }))} />
                  <input className="input-field" placeholder="Provincia *" value={diData.site_province}
                    onChange={e => setDiData(p => ({ ...p, site_province: e.target.value }))} />
                </div>
              </div>

              {/* Datos de control */}
              <div className="pf-form-group full pf-section-divider">
                <span className="pf-form-section-label">🕒 Datos de Control</span>
              </div>
              <div className="pf-form-group">
                <label>Fecha del servicio *</label>
                <input className="input-field" type="date" value={diData.date}
                  onChange={e => setDiData(p => ({ ...p, date: e.target.value }))} />
              </div>
              
              {/* Transporte */}
              <div className="pf-form-group full pf-section-divider">
                <span className="pf-form-section-label">🚛 Transporte (BIOBLOC)</span>
              </div>
              <div className="pf-form-group">
                <label>Matrícula vehículo</label>
                <select className="input-field" value={diData.truck_plate || ''}
                  onChange={e => setDiData(p => ({ ...p, truck_plate: e.target.value }))}>
                  <option value="">Selecciona matrícula...</option>
                  {TRUCKS.map(tr => <option key={tr} value={tr}>{tr}</option>)}
                </select>
              </div>
              <div className="pf-form-group">
                <label>Conductor (Operario)</label>
                <select className="input-field" value={diData.driver_name || ''}
                  onChange={e => setDiData(p => ({ ...p, driver_name: e.target.value }))}>
                  <option value="">Selecciona conductor...</option>
                  {conductors.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>

              {/* Datos fijos — solo lectura */}
              <div className="pf-form-group full pf-section-divider">
                <span className="pf-form-section-label">🏭 Destinatario (dato fijo — TRAIMED)</span>
              </div>
              <div className="pf-readonly-block">
                <p><strong>TRAIMED S.L.</strong> — Destinatario de la gestión del residuo</p>
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                  Este campo es un dato maestro y no puede modificarse aquí.
                </p>
              </div>

              <div className="pf-form-group full">
                <label>Observaciones</label>
                <textarea className="input-field" rows={2} value={diData.notes || ''}
                  onChange={e => setDiData(p => ({ ...p, notes: e.target.value }))} />
              </div>
            </div>
          </div>

          {/* Botón de Generar y Guardar */}
          <button className="btn-primary" onClick={handleGenerateAndSaveDI} disabled={isSaving} style={{ padding: '1rem', marginTop: '1rem' }}>
            {isSaving ? 'GENERANDO...' : 'GENERAR DI / DeCA'}
          </button>
        </div>
      )}

      {/* Pantalla de éxito tras generar DI */}
      {step === 'DI' && diSaved && (
        <div className="pf-section animate-fade-in" style={{ textAlign: 'center' }}>
          <div className="card" style={{ padding: '2rem' }}>
            <h3 style={{ color: 'var(--color-success)', marginBottom: '1.5rem' }}>
              ✅ DOCUMENTO GENERADO CORRECTAMENTE
            </h3>
            
            <div style={{ textAlign: 'left', background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem' }}>
              <p><strong>DI:</strong> DI-2026-{diData.qr_token?.split('-')[0].toUpperCase()}</p>
              <p><strong>Contenedor:</strong> {diData.container_code}</p>
              <p><strong>Cliente:</strong> {diData.producer_name}</p>
              <p><strong>Residuo:</strong> {diData.waste_description}</p>
              <p><strong>LER:</strong> {diData.waste_ler_code}</p>
              <p><strong>Estado:</strong> <span style={{ color: 'var(--color-warning)', fontWeight: 'bold' }}>EN TRANSPORTE</span></p>
            </div>

            <div style={{ margin: '2rem 0' }}>
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/d/${diData.qr_token}`)}`} 
                alt="QR Code" 
                style={{ width: '200px', height: '200px', border: '1px solid #ccc', borderRadius: '8px' }}
              />
              <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#666' }}>
                Escanea el código para acceder al documento oficial
              </p>
            </div>

            <div className="pf-share-btns" style={{ display: 'grid', gap: '0.5rem' }}>
              <button className="btn-outline" onClick={() => diPdfUrl && previewPdf(diPdfUrl)}>
                👁 VER DOCUMENTO
              </button>
              <button className="btn-outline" onClick={() => diPdfUrl && sharePDF(diPdfUrl, `${formatDINumber(diData.di_number as number)}.pdf`)}>
                <Share2 size={18} style={{ marginRight: '0.5rem' }} /> COMPARTIR WHATSAPP
              </button>
              <button 
                className={`btn-outline ${emailSentDI ? 'success' : ''}`}
                disabled={sendingEmailDI || emailSentDI}
                style={emailSentDI ? { borderColor: 'var(--color-success)', color: 'var(--color-success)' } : {}}
                onClick={async () => {
                  setSendingEmailDI(true);
                  try {
                    const josuneEmail = "aplicacionesbenicarlo@gmail.com"; 
                    const clientEmail = diData.client_email?.trim();
                    const destinatarios = clientEmail ? `${josuneEmail},${clientEmail}` : josuneEmail;
                    
                    await sendDocumentEmail({
                      to_email: destinatarios,
                      subject: `DI ${formatDINumber(diData.di_number as number)}`,
                      message: `Enlace directo al Documento de Identificación: ${window.location.origin}/d/${diData.qr_token}`,
                      document_url: `${window.location.origin}/d/${diData.qr_token}`,
                      document_name: `DI_${formatDINumber(diData.di_number as number)}.pdf`
                    });
                    setEmailSentDI(true);
                  } catch (error) {
                    alert("Error al enviar el email.");
                  } finally {
                    setSendingEmailDI(false);
                  }
                }}>
                {sendingEmailDI ? (
                  <>⏳ ENVIANDO CORREOS...</>
                ) : emailSentDI ? (
                  <>✅ ENVIADO A {diData.client_email ? `CLIENTE Y ADMINISTRACIÓN` : 'ADMINISTRACIÓN'}</>
                ) : (
                  <><Mail size={18} style={{ marginRight: '0.5rem' }} /> ENVIAR POR EMAIL</>
                )}
              </button>
            </div>
          </div>

          <button className="btn-primary" onClick={() => setStep('ALBARAN')} style={{ marginTop: '1.5rem', padding: '1rem' }}>
            Siguiente: Albarán ›
          </button>
        </div>
      )}

      {/* ── PASO 2: ALBARÁN ─────────────────────────────── */}
      {step === 'ALBARAN' && (
        <div className="pf-section">
          <h3 className="pf-section-title">✍️ Paso 2 — Albarán + Firma del cliente</h3>
          <p className="pf-section-sub">Revisa los datos y recoge la firma del cliente en pantalla.</p>

          <div className="card pf-form">
            <div className="pf-form-grid">
              <div className="pf-form-group">
                <label>Fecha de ejecución *</label>
                <input className="input-field" type="date" value={abData.date}
                  onChange={e => setAbData(p => ({ ...p, date: e.target.value }))} />
              </div>
              <div className="pf-form-group full">
                <label>Cliente / Empresa *</label>
                <input className="input-field" value={abData.client_name}
                  onChange={e => setAbData(p => ({ ...p, client_name: e.target.value }))} />
              </div>
              <div className="pf-form-group">
                <label>CIF/NIF</label>
                <input className="input-field" value={abData.client_cif || ''}
                  onChange={e => setAbData(p => ({ ...p, client_cif: e.target.value }))} />
              </div>
              <div className="pf-form-group">
                <label>Teléfono</label>
                <input className="input-field" type="tel" value={abData.client_phone || ''}
                  onChange={e => setAbData(p => ({ ...p, client_phone: e.target.value }))} />
              </div>
              <div className="pf-form-group full">
                <label>Obra / Ubicación</label>
                <input className="input-field" value={abData.site_name}
                  onChange={e => setAbData(p => ({ ...p, site_name: e.target.value }))} />
              </div>
              <div className="pf-form-group full">
                <label>Dirección</label>
                <input className="input-field" value={abData.site_address}
                  onChange={e => setAbData(p => ({ ...p, site_address: e.target.value }))} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.5rem' }}>
                  <input className="input-field" placeholder="Localidad" value={abData.site_city}
                    onChange={e => setAbData(p => ({ ...p, site_city: e.target.value }))} />
                  <input className="input-field" placeholder="Provincia" value={abData.site_province}
                    onChange={e => setAbData(p => ({ ...p, site_province: e.target.value }))} />
                </div>
              </div>
              <div className="pf-form-group">
                <label>Tipo de servicio</label>
                <select className="input-field" value={abData.service_type}
                  onChange={e => setAbData(p => ({ ...p, service_type: e.target.value }))}>
                  <option>Recogida de contenedor</option>
                  <option>Entrega de contenedor</option>
                  <option>Cambio de contenedor</option>
                  <option>Servicio especial</option>
                </select>
              </div>
              <div className="pf-form-group">
                <label>Operario (Conductor)</label>
                <select className="input-field" value={abData.operator_name}
                  onChange={e => setAbData(p => ({ ...p, operator_name: e.target.value }))}>
                  <option value="" disabled>Selecciona operario...</option>
                  {conductors.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div className="pf-form-group full">
                <label>Nombre del firmante *</label>
                <input className="input-field" placeholder="Nombre y DNI del representante"
                  value={abData.signer_name}
                  onChange={e => setAbData(p => ({ ...p, signer_name: e.target.value }))} />
              </div>
              <div className="pf-form-group full">
                <label>Observaciones</label>
                <textarea className="input-field" rows={2} value={abData.notes || ''}
                  onChange={e => setAbData(p => ({ ...p, notes: e.target.value }))} />
              </div>
            </div>
          </div>

          {/* Zona de firma */}
          <div className="card">
            {abData.signature_dataurl ? (
              <div className="pf-signature-preview">
                <p className="pf-sig-label">✅ Firma capturada — {abData.signer_name}</p>
                <img src={abData.signature_dataurl} alt="Firma" className="pf-sig-img" />
                <button className="btn-outline" onClick={() => {
                  setAbData(p => ({ ...p, signature_dataurl: '' }));
                  setAbPdfUrl(null);
                  setShowSignPad(true);
                }}>
                  🔄 Volver a firmar
                </button>
              </div>
            ) : showSignPad ? (
              <SignaturePad
                onConfirm={handleSignatureConfirm}
                onCancel={() => setShowSignPad(false)}
              />
            ) : (
              <div className="pf-signature-prompt">
                <PenTool size={32} color="var(--color-primary)" />
                <h4>Firma del cliente</h4>
                <p>El cliente firmará directamente en la pantalla.</p>
                <button className="btn-primary" onClick={() => setShowSignPad(true)}>
                  ✍️ ABRIR ZONA DE FIRMA
                </button>
              </div>
            )}
          </div>

          {abData.signature_dataurl && !abPdfUrl && (
            <button className="btn-primary" onClick={handleGenerateAB}>
              <FileText size={20} /> GENERAR ALBARÁN CON FIRMA
            </button>
          )}

          {abPdfUrl && !abSaved && (
            <div className="pf-pdf-actions card">
              <p className="pf-pdf-ready">✅ Albarán generado con firma</p>
              <button onClick={() => previewPdf(abPdfUrl)} className="btn-outline" style={{ marginBottom: '0.5rem' }}>
                👁 Ver Albarán
              </button>
              <div className="pf-share-btns">
                <button className="btn-outline pf-share-btn"
                  onClick={() => sharePDF(abPdfUrl, `${formatABNumber(abData.albaran_number as number)}.pdf`)}>
                  <Share2 size={18} /> Compartir / WhatsApp
                </button>
                <button 
                  className="btn-outline pf-share-btn" 
                  disabled={sendingEmailAB || emailSentAB}
                  style={emailSentAB ? { borderColor: 'var(--color-success)', color: 'var(--color-success)' } : {}}
                  onClick={async () => {
                    setSendingEmailAB(true);
                    try {
                      const josuneEmail = "aplicacionesbenicarlo@gmail.com"; 
                      const clientEmail = abData.client_email?.trim();
                      const destinatarios = clientEmail ? `${josuneEmail},${clientEmail}` : josuneEmail;
                      
                      await sendDocumentEmail({
                        to_email: destinatarios,
                        subject: `Albarán de Recogida ${formatABNumber(abData.albaran_number as number)}`,
                        message: `Adjunto enviamos el enlace al Albarán firmado.`,
                        document_name: `Albaran_${formatABNumber(abData.albaran_number as number)}.pdf`
                      });
                      setEmailSentAB(true);
                    } catch (error) {
                      alert("Error al enviar el email.");
                    } finally {
                      setSendingEmailAB(false);
                    }
                  }}>
                  {sendingEmailAB ? '⏳ Enviando...' : emailSentAB ? '✅ Correos Enviados' : <><Mail size={18} /> ENVIAR POR EMAIL</>}
                </button>
              </div>
              <button className="btn-primary" onClick={handleSaveAB} disabled={isSaving}>
                {isSaving ? 'Guardando...' : '💾 CONFIRMAR ALBARÁN'}
              </button>
            </div>
          )}

          {abSaved && (
            <div className="card" style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid #22c55e', marginTop: '1.5rem', textAlign: 'center' }}>
              <h3 style={{ color: '#16a34a', marginBottom: '0.5rem' }}>¡Documentación completada!</h3>
              <p style={{ color: 'var(--color-text-main)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                El albarán y el DI se han guardado correctamente. Ya puedes llevar el contenedor a la base. 
                El administrador confirmará la recogida cuando llegues.
              </p>
              <button className="btn-primary" onClick={() => navigate('/pickups')}>
                Volver a Recogidas
              </button>
            </div>
          )}

          {!abSaved && (
            <button className="btn-outline" onClick={() => setStep('DI')} style={{ marginTop: '0.5rem' }}>
              ‹ Volver al DI
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default PickupFlow;
