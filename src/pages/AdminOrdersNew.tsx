import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Truck, Check, Package } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { getContainers, createService, updateService, getActiveService, type Service } from '../lib/serviceStore';

const AdminOrdersNew = () => {
  const [searchParams] = useSearchParams();
  const preSelectedContainer = searchParams.get('container') || '';
  const navigate = useNavigate();
  const { users, profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const [containerCode, setContainerCode] = useState(preSelectedContainer);
  const [actionType, setActionType] = useState<'ENTREGA' | 'RECOGIDA'>('ENTREGA');
  
  // Delivery fields
  const [customer, setCustomer] = useState('');
  const [customerCif, setCustomerCif] = useState('');
  const [customerEmail, setCustomerEmail] = useState(''); // NEW
  const [siteName, setSiteName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [siteCity, setSiteCity] = useState('');
  const [siteProvince, setSiteProvince] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [assignedDriver, setAssignedDriver] = useState('');
  
  // Pickup fields
  const [pickupDestination, setPickupDestination] = useState<'TRAIMED' | 'BASE'>('TRAIMED');

  const [isLoading, setIsLoading] = useState(false);
  const [containers, setContainers] = useState<any[]>([]);
  const [activeService, setActiveService] = useState<Service | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      navigate('/');
      return;
    }
    getContainers().then(setContainers);
  }, [isAdmin, navigate]);

  useEffect(() => {
    if (containerCode) {
      const c = containers.find(x => x.public_code === containerCode);
      if (c && (c.status === 'ENTREGADO' || c.status === 'PENDIENTE_RECOGIDA')) {
        setActionType('RECOGIDA');
        getActiveService(containerCode).then(setActiveService);
      } else {
        setActionType('ENTREGA');
        setActiveService(null);
      }
    }
  }, [containerCode, containers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!containerCode) return alert('Selecciona un contenedor');
    if (!assignedDriver) return alert('Selecciona un conductor');

    setIsLoading(true);
    try {
      if (actionType === 'ENTREGA') {
        if (!customer || !siteAddress || !siteCity || !siteProvince) {
          alert('Faltan datos de la entrega (Cliente, Dirección, Localidad o Provincia)');
          setIsLoading(false);
          return;
        }
        await createService({
          container_id: containerCode,
          container_code: containerCode,
          customer_name: customer,
          customer_cif: customerCif,
          customer_email: customerEmail,
          site_name: siteName,
          site_address: siteAddress,
          site_city: siteCity,
          site_province: siteProvince,
          contact_name: contactName,
          contact_phone: contactPhone,
          assigned_delivery_to: assignedDriver,
          status: 'PENDIENTE_ENTREGA'
        } as any);
        
        const { updateContainerStatus } = await import('../lib/serviceStore');
        await updateContainerStatus(containerCode, 'PENDIENTE_ENTREGA');
        
      } else {
        // RECOGIDA
        if (!activeService) {
          alert('No se encontró el servicio activo para este contenedor.');
          setIsLoading(false);
          return;
        }
        const { updateContainerStatus } = await import('../lib/serviceStore');
        await updateService(activeService.id, {
          pickup_requested_at: new Date().toISOString(),
          assigned_pickup_to: assignedDriver,
          pickup_destination: pickupDestination
        });
        await updateContainerStatus(containerCode, 'PENDIENTE_RECOGIDA');
      }
      
      alert('¡Orden asignada correctamente al conductor!');
      navigate(-1);
    } catch (e) {
      console.error(e);
      alert('Error creando la orden');
    } finally {
      setIsLoading(false);
    }
  };

  const drivers = users.filter(u => u.role === 'conductor');

  return (
    <div className="container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      <header style={{ padding: '1rem 0 2rem 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <ChevronLeft size={24} />
        </button>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--color-primary)' }}>Asignar Movimiento</h2>
      </header>

      <form onSubmit={handleSubmit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem' }}>
        
        {/* PASO 1: Contenedor */}
        <div>
          <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-main)' }}>1. Contenedor</label>
          <select 
            className="input-field"
            value={containerCode}
            onChange={(e) => setContainerCode(e.target.value)}
            required
          >
            <option value="">Selecciona contenedor...</option>
            {containers.map(c => (
              <option key={c.public_code} value={c.public_code}>
                {c.public_code} ({c.status})
              </option>
            ))}
          </select>
        </div>

        {/* PASO 2: Operación */}
        {containerCode && (
          <div style={{ backgroundColor: 'rgba(241, 245, 249, 0.5)', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 600, marginBottom: '1rem', color: 'var(--color-text-main)' }}>2. Tipo de Operación (Auto-detectado)</div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1, padding: '1rem', border: actionType === 'ENTREGA' ? '2px solid var(--color-primary)' : '1px solid #ccc', borderRadius: '8px', opacity: actionType === 'ENTREGA' ? 1 : 0.5 }}>
                <strong style={{ color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Package size={18} /> ENTREGA
                </strong>
                <div style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>Base ➔ Obra</div>
              </div>
              <div style={{ flex: 1, padding: '1rem', border: actionType === 'RECOGIDA' ? '2px solid var(--color-primary)' : '1px solid #ccc', borderRadius: '8px', opacity: actionType === 'RECOGIDA' ? 1 : 0.5 }}>
                <strong style={{ color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Truck size={18} /> RETIRADA
                </strong>
                <div style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>Obra ➔ Base/Traimed</div>
              </div>
            </div>
          </div>
        )}

        {/* PASO 3: Detalles */}
        {containerCode && actionType === 'ENTREGA' && (
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-main)' }}>3. Detalles de Entrega</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <input className="input-field" placeholder="Cliente / Empresa *" value={customer} onChange={e => setCustomer(e.target.value)} required />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <input className="input-field" placeholder="CIF / NIF (Opcional)" value={customerCif} onChange={e => setCustomerCif(e.target.value)} />
                <input className="input-field" type="email" placeholder="Email del Cliente (Opcional)" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} />
              </div>
              <input className="input-field" placeholder="Nombre de la Obra" value={siteName} onChange={e => setSiteName(e.target.value)} />
              <input className="input-field" placeholder="Dirección Exacta *" value={siteAddress} onChange={e => setSiteAddress(e.target.value)} required />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <input className="input-field" placeholder="Localidad *" value={siteCity} onChange={e => setSiteCity(e.target.value)} required />
                <input className="input-field" placeholder="Provincia *" value={siteProvince} onChange={e => setSiteProvince(e.target.value)} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <input className="input-field" placeholder="Persona de Contacto" value={contactName} onChange={e => setContactName(e.target.value)} />
                <input className="input-field" placeholder="Teléfono de Contacto" value={contactPhone} onChange={e => setContactPhone(e.target.value)} />
              </div>
            </div>
          </div>
        )}

        {containerCode && actionType === 'RECOGIDA' && (
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-main)' }}>3. Destino de Recogida</label>
            <select className="input-field" value={pickupDestination} onChange={e => setPickupDestination(e.target.value as any)}>
              <option value="TRAIMED">Llevar a Traimed</option>
              <option value="BASE">Devolver a Base BIOBLOC</option>
            </select>
          </div>
        )}

        {/* PASO 4: Conductor */}
        {containerCode && (
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-main)' }}>4. Asignar a Conductor</label>
            <select className="input-field" value={assignedDriver} onChange={e => setAssignedDriver(e.target.value)} required>
              <option value="">Selecciona conductor...</option>
              {drivers.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        )}

        {containerCode && assignedDriver && (
          <button 
            type="submit" 
            className="btn-success" 
            style={{ padding: '1rem', fontSize: '1.1rem', marginTop: '1rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
            disabled={isLoading}
          >
            {isLoading ? 'ASIGNANDO...' : <><Check size={20} /> CREAR ORDEN Y ASIGNAR</>}
          </button>
        )}
      </form>
    </div>
  );
};

export default AdminOrdersNew;
