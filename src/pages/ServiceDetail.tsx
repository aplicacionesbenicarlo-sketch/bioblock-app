import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Camera, RotateCcw, CheckCircle, FileText, Share2, Printer } from 'lucide-react';
import {
  getService, getDocuments, addDocument, uploadFile, updateService, updateContainerStatus,
  type Service, type ServiceDocument,
} from '../lib/serviceStore';
import { resolveFileUrl } from '../lib/serviceStore';
import { sharePDF } from '../lib/pdfGenerator';
import './ServiceDetail.css';

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const fmtDateShort = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const ServiceDetail = () => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();

  const [service, setService] = useState<Service | null>(null);
  const [docs, setDocs] = useState<ServiceDocument[]>([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Ticket foto
  const [ticketPreview, setTicketPreview] = useState<string | null>(null);
  const [ticketSaved, setTicketSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    if (!serviceId) return;
    setIsLoading(true);
    const [svc, d] = await Promise.all([
      getService(serviceId),
      getDocuments(serviceId),
    ]);
    setService(svc);
    setDocs(d);
    setTicketSaved(d.some(x => x.doc_type === 'TICKET_BASCULA'));
    setIsLoading(false);
  };

  useEffect(() => { load(); }, [serviceId]);

  // Foto ticket
  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setTicketPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const [finalWeight, setFinalWeight] = useState<string>('');
  const [gestorDestino, setGestorDestino] = useState<string>('TRAIMED 21 S.L.');

  const handleSaveTicket = async () => {
    if (!ticketPreview || !service) return;
    if (!finalWeight) {
      alert('Debes indicar el peso real (kg).');
      return;
    }
    setIsSaving(true);
    try {
      const ts = Date.now();
      const fileUrl = await uploadFile(ticketPreview, `ticket-${ts}.jpg`, service.id);
      await addDocument({
        service_id:   service.id,
        container_id: service.container_id,
        doc_type:     'TICKET_BASCULA',
        file_url:     fileUrl,
        metadata: { captured_at: new Date().toISOString() },
      });
      await updateService(service.id, {
        final_weight: parseFloat(finalWeight),
        pickup_destination: gestorDestino,
        status: 'EN_TRANSITO', // Envía al conductor a "Descargado en Gestor"
      });
      await updateContainerStatus(service.container_id, 'EN_TRANSITO_GESTOR');
      setTicketSaved(true);
      await load();
    } catch (e) {
      console.error(e);
      alert('Error guardando la foto. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloseService = async () => {
    if (!service) return;
    const hasDI     = docs.some(d => d.doc_type === 'DI');
    const hasAlb    = docs.some(d => d.doc_type === 'ALBARAN');
    const hasTicket = ticketSaved || docs.some(d => d.doc_type === 'TICKET_BASCULA');

    if (!hasDI || !hasAlb || !hasTicket) {
      alert('Faltan documentos. Necesitas: DI ✅ + Albarán ✅ + Ticket báscula ✅');
      return;
    }

    if (!confirm('¿Cerrar el servicio y devolver el contenedor a DISPONIBLE?')) return;

    setIsSaving(true);
    try {
      await updateService(service.id, {
        closed_at: new Date().toISOString(),
        closed_by: 'Operario',
        status: 'CERRADO',
      });
      await updateContainerStatus(service.container_id, 'DISPONIBLE');
      await load();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleViewDoc = async (doc: ServiceDocument) => {
    if (!doc.file_url) return;
    const url = await resolveFileUrl(doc.file_url);
    if (url.startsWith('data:')) {
      if (doc.doc_type === 'TICKET_BASCULA') {
        const w = window.open('', '_blank');
        if (w) w.document.write(`<img src="${url}" style="max-width:100%" />`);
      } else {
        try {
          const arr = url.split(',');
          const mime = arr[0].match(/:(.*?);/)![1];
          const bstr = atob(arr[1]);
          let n = bstr.length;
          const u8arr = new Uint8Array(n);
          while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
          }
          const blob = new Blob([u8arr], { type: mime });
          const blobUrl = URL.createObjectURL(blob);
          window.open(blobUrl, '_blank');
        } catch (e) {
          console.error(e);
          alert('Error abriendo el documento.');
        }
      }
    } else {
      window.open(url, '_blank');
    }
  };

  if (isLoading) {
    return (
      <div className="sd-container container" style={{ textAlign: 'center', paddingTop: '4rem' }}>
        <div className="loading-spinner" />
        <p>Cargando servicio...</p>
      </div>
    );
  }

  if (!service) {
    return <div className="container" style={{ paddingTop: '2rem' }}>Servicio no encontrado.</div>;
  }

  const hasDI     = docs.some(d => d.doc_type === 'DI');
  const hasAlb    = docs.some(d => d.doc_type === 'ALBARAN');
  const hasTicket = ticketSaved || docs.some(d => d.doc_type === 'TICKET_BASCULA');
  const docDI     = docs.find(d => d.doc_type === 'DI');
  const docAlb    = docs.find(d => d.doc_type === 'ALBARAN');
  const docTicket = docs.find(d => d.doc_type === 'TICKET_BASCULA');
  const isClosed  = service.status === 'CERRADO';
  const canClose  = hasDI && hasAlb && hasTicket && !isClosed;

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          body { background: white; margin: 0; padding: 0; }
          .sd-container { padding: 0 !important; max-width: 100% !important; margin: 0 !important; }
          .card { border: 1px solid #ccc !important; box-shadow: none !important; padding: 1rem !important; margin-bottom: 1rem !important; }
          .print-header { border-bottom: 2px solid #166534; padding-bottom: 1rem; margin-bottom: 1.5rem; }
          .sd-doc-btn { display: none !important; }
          .sd-close-section { display: none !important; }
        }
      `}</style>

      <div className="sd-container container animate-fade-in" style={{ paddingBottom: '7rem' }}>

        {/* PRINT ONLY HEADER */}
        <div className="print-only" style={{ display: 'none' }}>
          <div className="print-header">
            <h1 style={{ color: '#166534', margin: '0 0 0.5rem 0' }}>BIOBLOCK</h1>
            <h2 style={{ margin: '0 0 0.25rem 0' }}>Gestión #{String(service.service_number).padStart(6, '0')}</h2>
            <p style={{ margin: 0, color: '#666' }}>
              Generado el: {fmtDate(new Date().toISOString())}
            </p>
          </div>
        </div>

        {/* Cabecera */}
        <div className="sd-header no-print">
          <button className="sd-back" onClick={() => navigate(-1)}>
            <ChevronLeft size={20} /> Volver
          </button>
          <button className="btn-outline" onClick={() => window.print()} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
            <Printer size={16} /> Imprimir Resumen
          </button>
        </div>
        
        <div className="sd-title-row no-print" style={{ marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', color: 'var(--color-primary)' }}>Servicio #{String(service.service_number).padStart(6, '0')}</h2>
            <p className="sd-subtitle" style={{ color: 'var(--color-text-muted)' }}>{service.container_code || service.container_id}</p>
          </div>
          <span className={`sd-status-badge ${isClosed ? 'closed' : 'active'}`}>
            {isClosed ? '✅ Cerrada' : '🔵 Activa'}
          </span>
        </div>

        <h3 className="print-only" style={{ display: 'none', marginBottom: '0.5rem', color: 'var(--color-primary)' }}>Datos Generales</h3>
        
        {/* Info del servicio */}
        <div className="card sd-info">
          <div className="sd-info-row">
            <span className="sd-info-label">Contenedor</span>
            <span className="sd-info-value" style={{ fontWeight: 'bold' }}>{service.container_code || service.container_id}</span>
          </div>
          <div className="sd-info-row">
            <span className="sd-info-label">Cliente (Procedencia)</span>
            <span className="sd-info-value">{service.customer_name || '—'}</span>
          </div>
          <div className="sd-info-row">
            <span className="sd-info-label">Obra</span>
            <span className="sd-info-value">{service.site_name || '—'}</span>
          </div>
          <div className="sd-info-row">
            <span className="sd-info-label">Dirección</span>
            <span className="sd-info-value">{service.site_address || '-'}{service.site_city ? `, ${service.site_city}` : ''}{service.site_province ? ` (${service.site_province})` : ''}</span>
          </div>
          <div className="sd-info-row">
            <span className="sd-info-label">Fecha de Entrega</span>
            <span className="sd-info-value">{fmtDateShort(service.delivered_at)}</span>
          </div>
          {service.pickup_started_at && (
            <div className="sd-info-row">
              <span className="sd-info-label">Fecha Recogido</span>
              <span className="sd-info-value">{fmtDateShort(service.pickup_started_at)}</span>
            </div>
          )}
          {isClosed && (
            <div className="sd-info-row">
              <span className="sd-info-label" style={{ fontWeight: 'bold', color: '#059669' }}>Entregado a Traimed</span>
              <span className="sd-info-value">{fmtDate(service.closed_at)}</span>
            </div>
          )}
          <div className="sd-info-row print-only" style={{ display: 'none' }}>
            <span className="sd-info-label">Estado de la Gestión</span>
            <span className="sd-info-value">{isClosed ? 'Cerrada (Entregado a Traimed)' : 'Activa'}</span>
          </div>
        </div>

        {/* Documentación */}
        <h3 className="sd-section-title" style={{ marginTop: '2rem' }}>📋 Documentación</h3>

      {/* DI */}
      <div className={`sd-doc-card card ${hasDI ? 'done' : 'pending'}`}>
        <div className="sd-doc-header">
          <div className="sd-doc-title">
            <span className="sd-doc-icon">{hasDI ? '✅' : '⏳'}</span>
            <div>
              <strong>Documento de Identificación (DI)</strong>
              {docDI && <p className="sd-doc-meta">Generado: {fmtDate(docDI.generated_at)}</p>}
            </div>
          </div>
          <div className="sd-doc-actions">
            {docDI && (
              <button className="sd-doc-btn" onClick={() => handleViewDoc(docDI)}>
                <FileText size={16} /> VER
              </button>
            )}
            {docDI?.file_url && !docDI.file_url.startsWith('mock://') && (
              <button className="sd-doc-btn" onClick={() => sharePDF(docDI.file_url!, 'DI.pdf')}>
                <Share2 size={16} /> Compartir
              </button>
            )}
          </div>
        </div>
        {!hasDI && !isClosed && (
          <p className="sd-doc-pending-msg">Pendiente — Se genera durante la recogida.</p>
        )}
      </div>

      {/* Albarán */}
      <div className={`sd-doc-card card ${hasAlb ? 'done' : 'pending'}`}>
        <div className="sd-doc-header">
          <div className="sd-doc-title">
            <span className="sd-doc-icon">{hasAlb ? '✅' : '⏳'}</span>
            <div>
              <strong>Albarán firmado</strong>
              {docAlb && (
                <p className="sd-doc-meta">
                  Firmado por: {docAlb.signed_name || '—'} · {fmtDate(docAlb.generated_at)}
                </p>
              )}
            </div>
          </div>
          <div className="sd-doc-actions">
            {docAlb && (
              <button className="sd-doc-btn" onClick={() => handleViewDoc(docAlb)}>
                <FileText size={16} /> VER
              </button>
            )}
          </div>
        </div>
        {!hasAlb && !isClosed && (
          <p className="sd-doc-pending-msg">Pendiente — Se genera durante la recogida.</p>
        )}
      </div>

      {/* Ticket báscula */}
      <div className={`sd-doc-card card ${hasTicket ? 'done' : 'pending'}`}>
        <div className="sd-doc-header">
          <div className="sd-doc-title">
            <span className="sd-doc-icon">{hasTicket ? '✅' : '⚖️'}</span>
            <div>
              <strong>Ticket de báscula</strong>
              {docTicket && <p className="sd-doc-meta">Fotografiado: {fmtDate(docTicket.generated_at)}</p>}
            </div>
          </div>
          {hasTicket && docTicket && (
            <button className="sd-doc-btn" onClick={() => handleViewDoc(docTicket)}>
              <Camera size={16} /> VER FOTO
            </button>
          )}
        </div>

        {/* Captura de foto del ticket */}
        {!hasTicket && !isClosed && (
          <div className="sd-ticket-section">
            {!ticketPreview ? (
              <>
                <p className="sd-ticket-hint">
                  El contenedor ha llegado a BIOBLOCK. Fotografía el ticket de la báscula.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  style={{ display: 'none' }}
                />
                <button className="btn-primary sd-ticket-btn" onClick={() => fileInputRef.current?.click()}>
                  <Camera size={22} /> 📷 HACER FOTO DEL TICKET
                </button>
              </>
            ) : (
              <div className="sd-ticket-preview">
                <img src={ticketPreview} alt="Vista previa ticket" className="sd-ticket-img" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem', textAlign: 'left' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 'bold' }}>Peso Real (kg) *</label>
                  <input type="number" className="input-field" value={finalWeight} onChange={e => setFinalWeight(e.target.value)} placeholder="Ej: 4500" />
                  
                  <label style={{ fontSize: '0.85rem', fontWeight: 'bold', marginTop: '0.5rem' }}>Gestor de Destino</label>
                  <select className="input-field" value={gestorDestino} onChange={e => setGestorDestino(e.target.value)}>
                    <option value="TRAIMED 21 S.L.">TRAIMED 21 S.L.</option>
                    <option value="Reciclajes Collet">Reciclajes Collet</option>
                    <option value="Planta Externa">Planta Externa (Otro)</option>
                  </select>
                </div>
                <div className="sd-ticket-btns">
                  <button className="btn-outline" onClick={() => { setTicketPreview(null); fileInputRef.current?.value && (fileInputRef.current.value = ''); }}>
                    <RotateCcw size={18} /> Repetir foto
                  </button>
                  <button className="btn-primary" onClick={handleSaveTicket} disabled={isSaving}>
                    {isSaving ? 'Guardando...' : '✅ CONFIRMAR PESAJE'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cerrar servicio */}
      {!isClosed && (
        <div className="sd-close-section">
          <div className={`sd-close-checklist card ${canClose ? 'ready' : ''}`}>
            <p className="sd-close-title">{canClose ? '🎉 Todo listo para cerrar el servicio' : '⏳ Documentación pendiente'}</p>
            <div className="sd-mini-checklist">
              <span>{hasDI     ? '✅' : '⭕'} DI</span>
              <span>{hasAlb    ? '✅' : '⭕'} Albarán</span>
              <span>{hasTicket ? '✅' : '⭕'} Ticket báscula</span>
            </div>
          </div>

          {canClose && (
            <button className="btn-success" onClick={handleCloseService} disabled={isSaving}
              style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
              <CheckCircle size={22} />
              {isSaving ? 'Cerrando...' : 'CERRAR SERVICIO'}
            </button>
          )}
        </div>
      )}

      {isClosed && (
        <div className="sd-closed-banner card">
          <CheckCircle size={32} color="var(--color-success)" />
          <div>
            <strong>Servicio cerrado</strong>
            <p>Cerrado el {fmtDateShort(service.closed_at)} · por {service.closed_by || '—'}</p>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
              El contenedor está de nuevo disponible en BIOBLOCK.
            </p>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default ServiceDetail;
