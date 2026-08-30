import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Package, MapPin, CheckCircle, ChevronLeft, Loader, Map as MapIcon, X, Share2, Mail, Eye } from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { createService, updateContainerStatus, uploadFile, addDocument, getService } from '../lib/serviceStore';
import { TRUCKS } from '../lib/masterData';
import { generateAlbaranPDF, sharePDF, formatABNumber } from '../lib/pdfGenerator';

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
import SignaturePad from '../components/SignaturePad';
import { useAuthStore } from '../stores/authStore';
import { sendDocumentEmail } from '../lib/emailService';
import './DeliverContainer.css';

// Fix for default Leaflet markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Default center: Benicarló
const DEFAULT_CENTER = { lat: 40.4165, lng: 0.4271 };

const LocationPicker = ({ position, setPosition }: { position: L.LatLng | null, setPosition: (pos: L.LatLng) => void }) => {
  useMapEvents({
    click(e) {
      setPosition(e.latlng);
    },
  });
  return position ? <Marker position={position} /> : null;
};

const MapUpdater = ({ center }: { center: L.LatLng | { lat: number, lng: number } }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, map.getZoom());
  }, [center, map]);
  return null;
};

const DeliverContainer = () => {
  const { id } = useParams<{ id: string }>(); // public_code like "CONT-0001"
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const taskId = searchParams.get('taskId');
  const [resolvedTaskId, setResolvedTaskId] = useState<string | null>(taskId);

  const { users, profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';
  const conductors = users.filter(u => u.role === 'conductor');

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [mapPickerPos, setMapPickerPos] = useState<L.LatLng | null>(null);
  
  // Form data
  const [customerName, setCustomerName] = useState('');
  const [siteName, setSiteName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [siteCity, setSiteCity] = useState('');
  const [siteProvince, setSiteProvince] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [operatorName, setOperatorName] = useState(profile?.name || conductors[0]?.name || '');
  const [truckPlate, setTruckPlate] = useState(TRUCKS[0]);
  const [clientEmail, setClientEmail] = useState(''); // NEW

  const [pdfDataUrl, setPdfDataUrl] = useState<string | null>(null);
  const [serviceData, setServiceData] = useState<any>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Geolocation
  const [location, setLocation] = useState<{lat: number, lng: number} | null>(null);

  useEffect(() => {
    import('../lib/serviceStore').then(({ getService, getActiveService }) => {
      const loadServiceData = (svc: any) => {
        if (svc) {
          setCustomerName(svc.customer_name || '');
          setSiteName(svc.site_name || '');
          setSiteAddress(svc.site_address || '');
          setSiteCity(svc.site_city || '');
          setSiteProvince(svc.site_province || '');
          setContactName(svc.contact_name || '');
          setContactPhone(svc.contact_phone || '');
          setClientEmail(svc.customer_email || '');
        }
      };

      if (taskId) {
        getService(taskId).then(loadServiceData);
      } else if (id) {
        getActiveService(id).then(svc => {
          if (svc && svc.status === 'PENDIENTE_ENTREGA') {
            loadServiceData(svc);
            setResolvedTaskId(svc.id);
          }
        });
      }
    });
  }, [taskId, id]);

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      const data = await res.json();
      if (data && data.address) {
         const p = data.address;
         const road = p.road || p.pedestrian || p.street || '';
         const house = p.house_number ? ` ${p.house_number}` : '';
         const city = p.city || p.town || p.village || p.county || '';
         const addressStr = `${road}${house}, ${city}`.trim().replace(/^,|,$/g, '').trim();
         setSiteAddress(addressStr || data.display_name);
      } else if (data && data.display_name) {
         setSiteAddress(data.display_name);
      }
    } catch (e) {
      console.error(e);
      setSiteAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      alert("No se pudo obtener el nombre de la calle. Se han guardado las coordenadas exactas.");
    }
  };

  const geocodeAddress = async (address: string, city: string, province: string): Promise<{lat: number, lng: number} | null> => {
    try {
      const query = encodeURIComponent(`${address}, ${city}, ${province}, Spain`);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`);
      const data = await res.json();
      if (data && data.length > 0) {
        return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
      }
    } catch (e) {
      console.error("Geocoding error:", e);
    }
    return null;
  };

  const handleGetLocation = () => {
    setIsLocating(true);
    if (!navigator.geolocation) {
      alert("GPS no soportado en este dispositivo");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setLocation({ lat: latitude, lng: longitude });
        await reverseGeocode(latitude, longitude);
        setIsLocating(false);
      },
      (err) => {
        console.error(err);
        alert("No se pudo obtener el GPS. Verifica los permisos de ubicación o usa el selector manual de mapa.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const handleOpenMap = () => {
    setMapPickerPos(location ? new L.LatLng(location.lat, location.lng) : new L.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng));
    setShowMapModal(true);
  };

  const handleConfirmMap = async () => {
    if (!mapPickerPos) return;
    setLocation({ lat: mapPickerPos.lat, lng: mapPickerPos.lng });
    setShowMapModal(false);
    setIsLocating(true);
    await reverseGeocode(mapPickerPos.lat, mapPickerPos.lng);
    setIsLocating(false);
  };

  const [signatureData, setSignatureData] = useState<string>('');
  const [showSignPad, setShowSignPad] = useState(false);

  const handleConfirm = async () => {
    if (!id) return;
    if (!customerName || !siteAddress) {
      alert('El nombre del cliente y la dirección son obligatorios.');
      return;
    }

    setIsLoading(true);

    let finalLocation = location;
    if (!finalLocation) {
      const geo = await geocodeAddress(siteAddress, siteCity, siteProvince);
      if (geo) {
        finalLocation = geo;
      }
    }

    if (!signatureData) {
      alert('El cliente debe firmar el albarán de entrega.');
      setShowSignPad(true);
      return;
    }

    setIsLoading(true);
    try {
      let svc: any;
      if (resolvedTaskId) {
        const { updateService, getService } = await import('../lib/serviceStore');
        svc = await getService(resolvedTaskId);
        if (!svc) throw new Error('Tarea no encontrada');
        await updateService(resolvedTaskId, {
          contact_name: contactName,
          contact_phone: contactPhone,
          truck_plate: truckPlate,
          delivered_at: new Date().toISOString(),
          delivered_by: operatorName,
          status: 'ACTIVO'
        });
        svc = { ...svc, service_number: svc.service_number }; // ensure service_number exists
      } else {
        svc = await createService({
          container_id: id,
          container_code: id,
          customer_name: customerName,
          site_name: siteName || 'Obra principal',
          site_address: siteAddress,
          contact_name: contactName,
          contact_phone: contactPhone,
          truck_plate: truckPlate,
          delivered_at: new Date().toISOString(),
          delivered_by: operatorName,
        } as any);
      }

      // Generate Albarán PDF
      const albaranData = {
        albaran_number: svc.service_number,
        date: new Date().toISOString(),
        container_code: id,
        client_name: customerName,
        client_cif: svc.customer_cif || '',
        client_address: siteAddress,
        client_phone: contactPhone,
        client_email: clientEmail,
        site_name: siteName || 'Obra',
        site_address: siteAddress,
        site_city: siteCity || '',
        site_province: siteProvince || '',
        service_type: 'Entrega de contenedor',
        signer_name: contactName || customerName,
        signature_dataurl: signatureData,
        operator_name: operatorName,
        truck_plate: truckPlate,
      };

      const pdfDataUrl = generateAlbaranPDF(albaranData);
      
      // Upload PDF and save document
      const fileUrl = await uploadFile(pdfDataUrl, `albaran_entrega_${svc.service_number}.pdf`, svc.id);
      await addDocument({
        service_id: svc.id,
        container_id: id,
        doc_type: 'ALBARAN',
        file_url: fileUrl,
      });

      await updateContainerStatus(id, 'ENTREGADO', finalLocation?.lat, finalLocation?.lng, customerName, siteAddress);
      
      setPdfDataUrl(pdfDataUrl);
      setServiceData({ ...svc, albaranData });
      
    } catch (e) {
      console.error(e);
      alert('Error al registrar la entrega y generar el albarán.');
    } finally {
      setIsLoading(false);
    }
  };

  if (pdfDataUrl && serviceData) {
    return (
      <div className="deliver-container container animate-fade-in" style={{ paddingBottom: '6rem' }}>
        <div className="dc-header">
          <h2>¡Entrega Completada!</h2>
          <p className="dc-subtitle">{id}</p>
        </div>
        <div className="card" style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid #22c55e', textAlign: 'center', marginTop: '1rem' }}>
          <CheckCircle size={48} color="#16a34a" style={{ margin: '0 auto 1rem' }} />
          <h3 style={{ color: '#16a34a', marginBottom: '0.5rem' }}>Albarán generado correctamente</h3>
          <p style={{ color: 'var(--color-text-main)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            El contenedor se ha entregado en {siteAddress}.
          </p>
          
          <div style={{ display: 'grid', gap: '0.75rem', maxWidth: '300px', margin: '0 auto' }}>
            <button className="btn-outline" onClick={() => previewPdf(pdfDataUrl)}>
              <Eye size={18} style={{ marginRight: '0.5rem' }} /> VER ALBARÁN
            </button>
            <button className="btn-outline" onClick={() => sharePDF(pdfDataUrl, `${formatABNumber(serviceData.albaranData.albaran_number as number)}.pdf`)}>
              <Share2 size={18} style={{ marginRight: '0.5rem' }} /> COMPARTIR WHATSAPP
            </button>
            <button 
              className={`btn-outline ${emailSent ? 'success' : ''}`}
              disabled={sendingEmail || emailSent}
              style={emailSent ? { borderColor: 'var(--color-success)', color: 'var(--color-success)' } : {}}
              onClick={async () => {
                setSendingEmail(true);
                try {
                  const josuneEmail = "aplicacionesbenicarlo@gmail.com"; 
                  const cEmail = serviceData.albaranData.client_email?.trim();
                  const destinatarios = cEmail ? `${josuneEmail},${cEmail}` : josuneEmail;
                  
                  await sendDocumentEmail({
                    to_email: destinatarios,
                    subject: `Albarán de entrega ${formatABNumber(serviceData.albaranData.albaran_number as number)}`,
                    message: `Adjunto enviamos enlace al Albarán de entrega del contenedor ${id} en la obra ${siteAddress}.`,
                    document_name: `Albaran_${formatABNumber(serviceData.albaranData.albaran_number as number)}.pdf`
                  });
                  setEmailSent(true);
                } catch (error) {
                  alert("Error al enviar el email. Comprueba la configuración de EmailJS.");
                } finally {
                  setSendingEmail(false);
                }
              }}>
              {sendingEmail ? (
                <>⏳ ENVIANDO CORREOS...</>
              ) : emailSent ? (
                <>✅ ENVIADO A {serviceData.albaranData.client_email ? `CLIENTE Y ADMINISTRACIÓN` : 'ADMINISTRACIÓN'}</>
              ) : (
                <><Mail size={18} style={{ marginRight: '0.5rem' }} /> ENVIAR POR EMAIL</>
              )}
            </button>
          </div>
          
          <button className="btn-primary" onClick={() => navigate(`/containers/${id}`)} style={{ marginTop: '2rem', padding: '1rem' }}>
            Ir al Contenedor
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="deliver-container container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      <div className="dc-header">
        <button className="dc-back" onClick={() => navigate(-1)}>
          <ChevronLeft size={20} /> Volver
        </button>
        <h2>Entregar Contenedor</h2>
        <p className="dc-subtitle">{id}</p>
      </div>

      <div className="card dc-info-banner">
        <Package size={32} color="var(--color-primary)" />
        <div>
          <strong>Fase 1: Entrega al cliente</strong>
          <p>No se requiere documentación en este paso. Solo indica dónde se queda el contenedor.</p>
        </div>
      </div>

      <div className="card dc-form">
        <div className="dc-form-group">
          <label>Cliente / Empresa *</label>
          <input 
            className="input-field" 
            placeholder="Ej: Construcciones López"
            value={customerName} 
            onChange={e => setCustomerName(e.target.value)} 
            disabled={!!taskId}
          />
        </div>

        <div className="dc-form-group">
          <label>Nombre de la obra</label>
          <input 
            className="input-field" 
            placeholder="Ej: Reforma piso 2"
            value={siteName} 
            onChange={e => setSiteName(e.target.value)} 
            disabled={!!taskId}
          />
        </div>

        <div className="dc-form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.25rem' }}>
            <label style={{ marginBottom: 0 }}>Dirección exacta *</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                className="btn-icon" 
                style={{ fontSize: '0.75rem', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.2rem', padding: '0.2rem 0.5rem', background: 'rgba(34,197,94,0.1)', borderRadius: '4px', border: 'none' }}
                onClick={handleGetLocation}
                disabled={isLocating}
                type="button"
              >
                {isLocating ? <Loader size={14} className="animate-spin" /> : <MapPin size={14} />}
                GPS
              </button>
              <button 
                className="btn-icon" 
                style={{ fontSize: '0.75rem', color: '#0ea5e9', display: 'flex', alignItems: 'center', gap: '0.2rem', padding: '0.2rem 0.5rem', background: 'rgba(14,165,233,0.1)', borderRadius: '4px', border: 'none' }}
                onClick={handleOpenMap}
                disabled={isLocating}
                type="button"
              >
                <MapIcon size={14} />
                Mapa
              </button>
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <input 
              className="input-field" 
              placeholder="Calle, número..."
              value={siteAddress} 
              onChange={e => setSiteAddress(e.target.value)} 
              disabled={!!taskId}
              style={{ paddingRight: '2.5rem', marginBottom: '0.5rem' }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: 0 }}>
              <input 
                className="input-field" 
                placeholder="Localidad"
                value={siteCity} 
                onChange={e => setSiteCity(e.target.value)} 
                disabled={!!taskId}
                style={{ marginBottom: 0 }}
              />
              <input 
                className="input-field" 
                placeholder="Provincia"
                value={siteProvince} 
                onChange={e => setSiteProvince(e.target.value)} 
                disabled={!!taskId}
                style={{ marginBottom: 0 }}
              />
            </div>
            {!taskId && location && (
              <CheckCircle 
                size={18} 
                color="var(--color-success)" 
                style={{ position: 'absolute', right: '0.75rem', top: '0.85rem' }}
              />
            )}
          </div>
          {location && (
            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
              Coordenadas: {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
            </span>
          )}
        </div>

        <div className="dc-form-group" style={{ marginTop: '0.5rem' }}>
          <label>Persona de contacto</label>
          <input 
            className="input-field" 
            placeholder="Nombre"
            value={contactName} 
            onChange={e => setContactName(e.target.value)} 
            disabled={!!taskId}
          />
        </div>

        <div className="dc-form-group">
          <label>Teléfono de contacto</label>
          <input 
            className="input-field" 
            type="tel"
            placeholder="Teléfono"
            value={contactPhone} 
            onChange={e => setContactPhone(e.target.value)} 
            disabled={!!taskId}
          />
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
          <div className="dc-form-group" style={{ flex: 1 }}>
            <label>Operario (Chofer) *</label>
            <select 
              className="input-field" 
              value={operatorName} 
              onChange={e => setOperatorName(e.target.value)}
              disabled={!isAdmin}
            >
              {!isAdmin ? (
                <option value={profile?.name || ''}>{profile?.name}</option>
              ) : (
                <>
                  <option value="" disabled>Selecciona operario...</option>
                  {conductors.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </>
              )}
            </select>
          </div>
          <div className="dc-form-group" style={{ flex: 1 }}>
            <label>Matrícula Camión *</label>
            <select 
              className="input-field" 
              value={truckPlate} 
              onChange={e => setTruckPlate(e.target.value)}
            >
              {TRUCKS.map(tr => <option key={tr} value={tr}>{tr}</option>)}
            </select>
          </div>
        </div>

      </div>

      <div className="card dc-form" style={{ marginTop: '1rem', border: !signatureData ? '2px dashed var(--color-error)' : '2px solid var(--color-success)' }}>
        <div className="dc-form-group">
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Firma del cliente (Albarán de Entrega) *</span>
            {signatureData && <span style={{ color: 'var(--color-success)', fontSize: '0.8rem', fontWeight: 'bold' }}>✓ Firmado</span>}
          </label>
          {showSignPad || !signatureData ? (
            <SignaturePad onConfirm={(dataUrl) => { setSignatureData(dataUrl); setShowSignPad(false); }} />
          ) : (
            <div style={{ position: 'relative', marginTop: '0.5rem' }}>
              <img src={signatureData} alt="Firma" style={{ width: '100%', maxWidth: '300px', border: '1px solid var(--color-border)', borderRadius: '8px', background: '#fff' }} />
              <button 
                type="button" 
                onClick={() => setSignatureData('')}
                style={{ position: 'absolute', top: 5, right: 5, background: 'rgba(255,255,255,0.9)', border: '1px solid var(--color-error)', color: 'var(--color-error)', borderRadius: '4px', padding: '0.2rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer' }}
              >
                Borrar
              </button>
            </div>
          )}
        </div>
      </div>

      <button 
        className="btn-primary" 
        style={{ marginTop: '1.5rem' }}
        onClick={handleConfirm}
        disabled={isLoading}
      >
        <CheckCircle size={24} />
        {isLoading ? 'Registrando...' : 'CONFIRMAR ENTREGA'}
      </button>

      {/* MODAL MAPA */}
      {showMapModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ width: '90%', maxWidth: '500px', height: '80vh', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-primary)' }}>Seleccionar ubicación</h3>
              <button onClick={() => setShowMapModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} color="var(--color-text-muted)" /></button>
            </div>
            
            <div style={{ flex: 1, position: 'relative' }}>
              <MapContainer 
                center={mapPickerPos ? [mapPickerPos.lat, mapPickerPos.lng] : [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng]} 
                zoom={16} 
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                <LocationPicker position={mapPickerPos} setPosition={setMapPickerPos} />
                {mapPickerPos && <MapUpdater center={mapPickerPos} />}
              </MapContainer>
              <div style={{ position: 'absolute', top: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 1000, background: 'rgba(255,255,255,0.9)', padding: '0.5rem 1rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 600, boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}>
                Toca el mapa para mover el pin
              </div>
            </div>

            <div style={{ padding: '1rem', borderTop: '1px solid var(--color-border)' }}>
              <button className="btn-primary" onClick={handleConfirmMap} disabled={!mapPickerPos}>
                <CheckCircle size={20} /> Confirmar esta posición
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliverContainer;
