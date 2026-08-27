import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Camera, RotateCcw, CheckCircle, Scale } from 'lucide-react';

import { getService, updateService, updateContainerStatus, addDocument, uploadFile, type Service } from '../lib/serviceStore';

const WeighFlow = () => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();
  const [service, setService] = useState<Service | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ticketPreview, setTicketPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [finalWeight, setFinalWeight] = useState<string>('');
  const [gestorDestino, setGestorDestino] = useState<string>('TRAIMED 21 S.L.');


  useEffect(() => {
    if (!serviceId) return;
    getService(serviceId).then(s => {
      setService(s);
      setIsLoading(false);
    });
  }, [serviceId]);

  const simulateScanner = () => {
    setIsOcrLoading(true);
    // Simular un escaneo de 1.5 segundos por el efecto visual que pedías
    setTimeout(() => {
      setIsOcrLoading(false);
    }, 1500);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setTicketPreview(result);
      simulateScanner();
    };
    reader.readAsDataURL(file);
  };

  const handleSaveWeighing = async () => {
    if (!service) return;
    if (!ticketPreview) {
      alert('Debes fotografiar el ticket de báscula.');
      return;
    }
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
      navigate('/');
    } catch (e) {
      console.error(e);
      alert('Error guardando la información. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>Cargando...</div>;
  if (!service) return null;

  return (
    <div className="container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      <header style={{ padding: '1rem 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: 'var(--color-primary)' }}>
          <ChevronLeft size={24} />
        </button>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Pesaje en Base</h2>
      </header>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: '#1e40af', fontWeight: 700 }}>
          <Scale size={24} />
          REGISTRAR PESO BÁSCULA
        </div>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
          El contenedor <strong>{service.container_code || service.container_id}</strong> ha llegado a la base. Escanea el ticket y anota el peso.
        </p>

        {!ticketPreview ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem', background: '#f1f5f9', borderRadius: '8px', border: '2px dashed #cbd5e1' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              style={{ display: 'none' }}
            />
            <button className="btn-primary" onClick={() => fileInputRef.current?.click()} style={{ width: '100%', padding: '1rem' }}>
              <Camera size={24} style={{ marginRight: '0.5rem' }} /> FOTO AL TICKET
            </button>
          </div>
        ) : (
          <div>
            <style>{`
              @keyframes scanline {
                0% { top: 0%; opacity: 0; }
                10% { opacity: 1; }
                90% { opacity: 1; }
                100% { top: 100%; opacity: 0; }
              }
              @keyframes spin {
                to { transform: rotate(360deg); }
              }
              .scanner-container {
                position: relative;
                overflow: hidden;
                border-radius: 8px;
                margin-bottom: 1rem;
                border: 2px solid ${isOcrLoading ? '#3b82f6' : '#e2e8f0'};
                box-shadow: ${isOcrLoading ? '0 0 15px rgba(59, 130, 246, 0.5)' : 'none'};
                transition: all 0.3s ease;
              }
              .scanner-laser {
                position: absolute;
                left: 0;
                right: 0;
                height: 4px;
                background: #3b82f6;
                box-shadow: 0 0 10px #3b82f6, 0 0 20px #3b82f6;
                animation: scanline 2s linear infinite;
                z-index: 10;
              }
              .scanner-overlay {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(59, 130, 246, 0.1);
                z-index: 5;
                animation: pulse 1s infinite alternate;
              }
            `}</style>
            
            <div className="scanner-container">
              {isOcrLoading && <div className="scanner-overlay"></div>}
              {isOcrLoading && <div className="scanner-laser"></div>}
              <img 
                src={ticketPreview} 
                alt="Ticket" 
                style={{ 
                  width: '100%', 
                  display: 'block',
                  filter: isOcrLoading ? 'contrast(1.2) brightness(1.1)' : 'none',
                  transition: 'filter 0.3s ease'
                }} 
              />
              {isOcrLoading && (
                <div style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  background: 'rgba(0,0,0,0.7)',
                  color: 'white',
                  padding: '0.5rem 1rem',
                  borderRadius: '20px',
                  fontWeight: 'bold',
                  zIndex: 20,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.9rem'
                }}>
                  <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid white', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                  ANALIZANDO IA...
                </div>
              )}
            </div>
            <button className="btn-outline" onClick={() => setTicketPreview(null)} style={{ width: '100%', padding: '0.75rem', marginBottom: '1.5rem' }}>
              <RotateCcw size={18} style={{ marginRight: '0.5rem' }} /> Repetir foto
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.9rem', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                <span>Peso Real Neto (kg) *</span>
                {isOcrLoading && <span style={{ color: '#3b82f6', fontSize: '0.8rem' }}>Escaneando ticket...</span>}
              </label>
              <input 
                type="number" 
                className="input-field" 
                value={finalWeight} 
                onChange={e => setFinalWeight(e.target.value)} 
                placeholder="Ej: 470" 
                style={{ fontSize: '1.2rem', padding: '1rem', borderColor: isOcrLoading ? '#3b82f6' : '#e2e8f0' }}
                disabled={isOcrLoading}
              />
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <label style={{ fontSize: '0.9rem', fontWeight: 700 }}>Gestor de Destino Final</label>
              <select 
                className="input-field" 
                value={gestorDestino} 
                onChange={e => setGestorDestino(e.target.value)}
                style={{ fontSize: '1.1rem', padding: '1rem' }}
              >
                <option value="TRAIMED 21 S.L.">TRAIMED 21 S.L.</option>
                <option value="Reciclajes Collet">Reciclajes Collet</option>
                <option value="Planta Externa">Planta Externa (Otro)</option>
              </select>
            </div>

            <button 
              className="btn-primary" 
              style={{ width: '100%', padding: '1.25rem', fontSize: '1.1rem' }}
              onClick={handleSaveWeighing}
              disabled={isSaving}
            >
              <CheckCircle size={24} style={{ marginRight: '0.5rem' }} />
              {isSaving ? 'GUARDANDO...' : 'CONFIRMAR PESAJE'}
            </button>


          </div>
        )}
      </div>
    </div>
  );
};

export default WeighFlow;
