// ============================================================
// serviceStore.ts — CRUD para servicios y documentos
// Modo mock (sin Supabase): usa localforage
// Modo real (con Supabase): usa Supabase + upload a Storage
// ============================================================

import localforage from 'localforage';
import { supabase } from './supabase';

// Detectar modo mock (Supabase no configurado)
const IS_MOCK = (import.meta.env.VITE_SUPABASE_URL || '').includes('dummy')
  || !import.meta.env.VITE_SUPABASE_URL;

// ── Stores de localforage ─────────────────────────────────
export const servicesStore = localforage.createInstance({ name: 'biobloc', storeName: 'services' });
const docsStore     = localforage.createInstance({ name: 'biobloc', storeName: 'service_docs' });
const filesStore    = localforage.createInstance({ name: 'biobloc', storeName: 'service_files' });
export const containersStore = localforage.createInstance({ name: 'biobloc', storeName: 'containers' });

import { mockContainers, type MockContainer } from './mockData';

// ── Tipos ─────────────────────────────────────────────────
export type ServiceStatus = 'PENDIENTE_ENTREGA' | 'ACTIVO' | 'EN_TRANSITO' | 'CERRADO' | 'CANCELADO';
export type DocType       = 'DI' | 'ALBARAN' | 'TICKET_BASCULA';

export interface Service {
  id: string;
  service_number: number;
  container_id: string;       // UUID en prod, public_code en mock
  container_code?: string;    // CONT-0001
  customer_id?: string | null;
  customer_name?: string | null;
  customer_cif?: string | null;
  site_id?: string | null;
  site_name?: string | null;
  site_address?: string | null;
  site_city?: string | null;
  site_province?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  truck_id?: string | null;
  truck_plate?: string | null;
  // Lifecycle
  assigned_delivery_to?: string | null; // worker id for delivery
  delivered_at?: string | null;
  delivered_by?: string | null;
  pickup_requested_at?: string | null;
  pickup_requested_by?: string | null;
  assigned_pickup_to?: string | null; // worker id for pickup
  pickup_destination?: string | null;
  pickup_started_at?: string | null;
  pickup_started_by?: string | null;
  returned_at?: string | null;
  returned_by?: string | null;
  closed_at?: string | null;
  closed_by?: string | null;
  status: ServiceStatus;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
  final_weight?: number;
}

export interface ServiceDocument {
  id: string;
  service_id: string;
  container_id: string;
  doc_type: DocType;
  file_url?: string | null;   // URL Storage (prod) o dataURL (mock)
  signed_name?: string | null;
  generated_at: string;
  generated_by?: string | null;
  sent_at?: string | null;
  sent_to?: string | null;
  metadata?: Record<string, unknown>;
}

export type TransportDocumentStatus = 'BORRADOR' | 'GENERADO' | 'EN TRANSPORTE' | 'ENTREGADO' | 'CERRADO' | 'ANULADO';

export interface TransportDocument {
  id: string;
  qr_token: string; // UUID unico
  document_number: string;
  container_id?: string;
  customer_name?: string;
  producer_name?: string;
  transporter_name?: string;
  destination_name?: string;
  ler_code?: string;
  waste_description?: string;
  estimated_weight?: number;
  final_weight?: number;
  vehicle_plate?: string;
  transport_date?: string;
  transport_start_time?: string;
  status: TransportDocumentStatus;
  pdf_url?: string;
  pdf_hash?: string;
  created_at: string;
  created_by?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface DocumentHistory {
  id: string;
  document_id: string;
  action: string;
  old_value?: string;
  new_value?: string;
  user_id?: string;
  timestamp: string;
}

// ── Contador de servicios (mock) ───────────────────────────
let _mockCounter = 100;
const getMockNumber = async (): Promise<number> => {
  const n = await servicesStore.getItem<number>('__counter') || _mockCounter;
  await servicesStore.setItem('__counter', n + 1);
  return n + 1;
};

// ── Inicializar datos de ejemplo (solo mock) ───────────────
const INIT_KEY = 'biobloc_mock_v4_initialized';
export const initMockData = async () => {
  if (!IS_MOCK) return;
  const now = Date.now();
  const day = 86400000;

  const s2: Service = {
    id: 'mock-svc-002',
    service_number: 102,
    container_id: 'CONT-0002',
    container_code: 'CONT-0002',
    customer_name: 'Construcciones López',
    site_name: 'Obra Principal',
    site_address: 'Calle Mayor 45, Benicarló',
    contact_name: 'Juan López',
    contact_phone: '964 123 456',
    truck_plate: '1234-ABC',
    delivered_at:        new Date(now - 2 * day).toISOString(),
    delivered_by:        'Operario Demo',
    pickup_requested_at: null,
    pickup_started_at:   null,
    returned_at:         null,
    closed_at:           null,
    status: 'ACTIVO',
    notes: null,
    created_at: new Date(now - 2 * day).toISOString(),
  };

  await servicesStore.setItem(s2.id, s2);
  await servicesStore.setItem(INIT_KEY, true);
};

// ── CREATE SERVICE ─────────────────────────────────────────
export const createService = async (
  data: Omit<Service, 'id' | 'service_number' | 'created_at'> & { status?: ServiceStatus }
): Promise<Service> => {
  const now = new Date().toISOString();

  if (IS_MOCK) {
    const svc: Service = {
      id: crypto.randomUUID(),
      service_number: await getMockNumber(),
      created_at: now,
      ...data,
      status: data.status ?? 'PENDIENTE_ENTREGA', // fallback
    };
    await servicesStore.setItem(svc.id, svc);
    return svc;
  }

  const { data: row, error } = await supabase
    .from('services')
    .insert({ ...data, status: data.status || 'PENDIENTE_ENTREGA', created_at: now })
    .select()
    .single();
  if (error) throw error;
  return row as Service;
};

// ── GET ACTIVE SERVICE FOR CONTAINER ──────────────────────
export const getActiveService = async (containerIdOrCode: string): Promise<Service | null> => {
  if (IS_MOCK) {
    const all = await _getAllMockServices();
    return all.find(s => s.container_id === containerIdOrCode && ['ACTIVO', 'PENDIENTE_ENTREGA', 'EN_TRANSITO'].includes(s.status)) || null;
  }

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('container_id', containerIdOrCode)
    .in('status', ['ACTIVO', 'PENDIENTE_ENTREGA', 'EN_TRANSITO'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) { console.error(error); return null; }
  return data as Service | null;
};

// ── GET ALL SERVICES FOR CONTAINER (HISTORIAL) ────────────
export const getServiceHistory = async (containerIdOrCode: string): Promise<Service[]> => {
  if (IS_MOCK) {
    const all = await _getAllMockServices();
    return all
      .filter(s => s.container_id === containerIdOrCode)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('container_id', containerIdOrCode)
    .order('created_at', { ascending: false });

  if (error) { console.error(error); return []; }
  return (data || []) as Service[];
};

// ── GET ALL COMPLETED SERVICES ────────────────────────────
export const getAllCompletedServices = async (): Promise<Service[]> => {
  if (IS_MOCK) {
    const all = await _getAllMockServices();
    return all
      .filter(s => s.status === 'CERRADO')
      .sort((a, b) => {
        const d1 = a.closed_at ? new Date(a.closed_at).getTime() : 0;
        const d2 = b.closed_at ? new Date(b.closed_at).getTime() : 0;
        return d2 - d1;
      });
  }

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('status', 'CERRADO')
    .order('closed_at', { ascending: false })
    .limit(50);

  if (error) { console.error(error); return []; }
  return (data || []) as Service[];
};

// ── GET SERVICE BY ID ─────────────────────────────────────
export const getService = async (id: string): Promise<Service | null> => {
  if (IS_MOCK) {
    return await servicesStore.getItem<Service>(id);
  }
  const { data, error } = await supabase.from('services').select('*').eq('id', id).maybeSingle();
  if (error) { console.error(error); return null; }
  return data as Service | null;
};

// ── UPDATE SERVICE ─────────────────────────────────────────
export const updateService = async (id: string, patch: Partial<Service>): Promise<void> => {
  if (IS_MOCK) {
    const existing = await servicesStore.getItem<Service>(id);
    if (existing) await servicesStore.setItem(id, { ...existing, ...patch, updated_at: new Date().toISOString() });
    return;
  }
  const { error } = await supabase.from('services').update(patch).eq('id', id);
  if (error) throw error;
};

// ── GET PENDING PICKUPS ────────────────────────────────────
export const getPendingPickups = async (): Promise<Service[]> => {
  if (IS_MOCK) {
    const containers = await getContainers();
    const pendingContainers = containers.filter(c => c.status === 'PENDIENTE_RECOGIDA' || c.status === 'ENTREGADO');
    const all = await _getAllMockServices();
    
    const pendingServices: Service[] = [];
    for (const c of pendingContainers) {
      let svc = all.find(s => s.container_id === c.public_code && s.status === 'ACTIVO');
      if (!svc) {
        // Fallback si no hay servicio activo (no debería pasar en el flujo normal, pero por si acaso)
        svc = {
          id: `mock-svc-${c.public_code}`,
          service_number: Math.floor(Math.random() * 10000),
          container_id: c.public_code,
          container_code: c.public_code,
          customer_name: c.customer,
          site_name: 'Obra ' + (c.address || ''),
          site_address: c.address,
          status: 'ACTIVO',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          pickup_requested_at: c.status === 'PENDIENTE_RECOGIDA' ? new Date().toISOString() : null
        } as Service;
        await servicesStore.setItem(svc.id, svc);
        all.push(svc);
      } else if (c.status === 'PENDIENTE_RECOGIDA' && !svc.pickup_requested_at) {
        // Sync real services that somehow missed the requested date but container is pending
        svc.pickup_requested_at = new Date().toISOString();
        await servicesStore.setItem(svc.id, svc);
      }
      
      // If it hasn't started pickup, it's pending (either waiting for request or already requested)
      if (!svc.pickup_started_at) {
        pendingServices.push(svc);
      }
    }

    return pendingServices;
  }

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .not('pickup_requested_at', 'is', null)
    .is('pickup_started_at', null)
    .eq('status', 'ACTIVO')
    .order('pickup_requested_at', { ascending: true });

  if (error) { console.error(error); return []; }
  return (data || []) as Service[];
};

// ── GET MY TASKS ──────────────────────────────────────────
export const getMyTasks = async (workerId: string): Promise<Service[]> => {
  if (IS_MOCK) {
    const all = await _getAllMockServices();
    return all.filter(s => 
      (s.assigned_delivery_to === workerId && s.status === 'PENDIENTE_ENTREGA') ||
      (s.assigned_pickup_to === workerId && s.status === 'ACTIVO' && s.pickup_requested_at != null && !s.pickup_started_at) ||
      (s.assigned_pickup_to === workerId && s.status === 'ACTIVO' && s.pickup_started_at != null && !s.final_weight) ||
      (s.assigned_pickup_to === workerId && s.status === 'EN_TRANSITO')
    );
  }

  // Supabase version
  const { data: deliveries } = await supabase
    .from('services')
    .select('*')
    .eq('assigned_delivery_to', workerId)
    .eq('status', 'PENDIENTE_ENTREGA');

  const { data: pickups } = await supabase
    .from('services')
    .select('*')
    .eq('assigned_pickup_to', workerId)
    .eq('status', 'ACTIVO')
    .not('pickup_requested_at', 'is', null)
    .is('pickup_started_at', null);

  const { data: weighs } = await supabase
    .from('services')
    .select('*')
    .eq('assigned_pickup_to', workerId)
    .eq('status', 'ACTIVO')
    .not('pickup_started_at', 'is', null)
    .is('final_weight', null);

  const { data: transits } = await supabase
    .from('services')
    .select('*')
    .eq('assigned_pickup_to', workerId)
    .eq('status', 'EN_TRANSITO');

  return [...(deliveries || []), ...(pickups || []), ...(weighs || []), ...(transits || [])] as Service[];
};

// ── UPDATE CONTAINER STATUS ───────────────────────────────
export const updateContainerStatus = async (
  containerIdOrCode: string,
  status: string,
  lat?: number,
  lng?: number,
  customer?: string,
  address?: string
): Promise<void> => {
  if (IS_MOCK) {
    // 1) Actualizar en la memoria (mockData - Opcional)
    const { mockContainers } = await import('./mockData');
    const cont = mockContainers.find(c => c.public_code === containerIdOrCode || c.id === containerIdOrCode);
    if (cont) {
      cont.status = status as any;
      if (lat !== undefined && lng !== undefined) {
        cont.latitude = lat;
        cont.longitude = lng;
      }
      if (customer !== undefined) cont.customer = customer;
      if (address !== undefined) cont.address = address;
    }
    // 2) Actualizar para ContainerDetail compat. anterior
    await servicesStore.setItem(`container_status_${containerIdOrCode}`, status);
    
    // 3) Actualizar en containersStore de verdad
    const keys = await containersStore.keys();
    for (const k of keys) {
      const saved = await containersStore.getItem<any>(k);
      if (saved && (saved.id === containerIdOrCode || saved.public_code === containerIdOrCode)) {
        saved.status = status as any;
        if (lat !== undefined && lng !== undefined) {
          saved.latitude = lat;
          saved.longitude = lng;
        }
        if (customer !== undefined) saved.customer = customer;
        if (address !== undefined) saved.address = address;
        await containersStore.setItem(k, saved);
        break;
      }
    }
    return;
  }
  
  const payload: any = { status, updated_at: new Date().toISOString() };
  if (lat !== undefined && lng !== undefined) {
    payload.latitude = lat;
    payload.longitude = lng;
  }
  if (customer !== undefined) payload.customer = customer;
  if (address !== undefined) payload.address = address;
  
  const { error } = await supabase
    .from('containers')
    .update(payload)
    .eq('id', containerIdOrCode);
  if (error) throw error;
};

// ── ADD DOCUMENT ──────────────────────────────────────────
export const addDocument = async (
  data: Omit<ServiceDocument, 'id' | 'generated_at'>
): Promise<ServiceDocument> => {
  const doc: ServiceDocument = {
    id: crypto.randomUUID(),
    generated_at: new Date().toISOString(),
    ...data,
  };

  if (IS_MOCK) {
    await docsStore.setItem(doc.id, doc);
    return doc;
  }

  const { data: row, error } = await supabase
    .from('service_documents')
    .insert(doc)
    .select()
    .single();
  if (error) throw error;
  return row as ServiceDocument;
};

// ── GET DOCUMENTS FOR SERVICE ─────────────────────────────
export const getDocuments = async (serviceId: string): Promise<ServiceDocument[]> => {
  if (IS_MOCK) {
    const keys = await docsStore.keys();
    const docs: ServiceDocument[] = [];
    for (const k of keys) {
      const d = await docsStore.getItem<ServiceDocument>(k);
      if (d && d.service_id === serviceId) docs.push(d);
    }
    return docs;
  }

  const { data, error } = await supabase
    .from('service_documents')
    .select('*')
    .eq('service_id', serviceId)
    .order('created_at', { ascending: true });

  if (error) { console.error(error); return []; }
  return (data || []) as ServiceDocument[];
};

// ── GET ALL DOCUMENTS (Useful for batching) ───────────────
export const getAllDocuments = async (): Promise<ServiceDocument[]> => {
  if (IS_MOCK) {
    const keys = await docsStore.keys();
    const docs: ServiceDocument[] = [];
    for (const k of keys) {
      const d = await docsStore.getItem<ServiceDocument>(k);
      if (d) docs.push(d);
    }
    return docs;
  }
  const { data, error } = await supabase
    .from('service_documents')
    .select('*');
  if (error) { console.error(error); return []; }
  return (data || []) as ServiceDocument[];
};

// ── UPLOAD FILE (PDF o imagen) ────────────────────────────
// En prod: sube a Supabase Storage y retorna URL pública/firmada.
// En mock: guarda dataURL en filesStore y retorna una clave local.
export const uploadFile = async (
  dataUrl: string,
  filename: string,
  serviceId: string,
): Promise<string> => {
  if (IS_MOCK) {
    const key = `file_${serviceId}_${filename}`;
    await filesStore.setItem(key, dataUrl);
    return `mock://${key}`;
  }

  // Convertir dataURL → Blob
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)![1];
  const bstr = atob(arr[1]);
  const n = bstr.length;
  const u8arr = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8arr[i] = bstr.charCodeAt(i);
  const blob = new Blob([u8arr], { type: mime });

  const path = `${serviceId}/${filename}`;
  const { error } = await supabase.storage
    .from('service-documents')
    .upload(path, blob, { contentType: mime, upsert: true });

  if (error) throw error;

  const { data } = supabase.storage.from('service-documents').getPublicUrl(path);
  return data.publicUrl;
};

// ── GET FILE URL (resuelve mock:// a dataURL) ─────────────
export const resolveFileUrl = async (url: string): Promise<string> => {
  if (url.startsWith('mock://')) {
    const key = url.replace('mock://', '');
    const dataUrl = await filesStore.getItem<string>(key);
    return dataUrl || '';
  }
  return url;
};

// ── Helper privado: todos los servicios mock ──────────────
const _getAllMockServices = async (): Promise<Service[]> => {
  const keys = await servicesStore.keys();
  const services: Service[] = [];
  for (const k of keys) {
    if (k === INIT_KEY || k === '__counter' || k.startsWith('container_status_')) continue;
    const s = await servicesStore.getItem<Service>(k);
    if (s) services.push(s);
  }
  return services;
};

// Inicializar al importar
initMockData().catch(console.error);

// ── TRANSPORT DOCUMENTS (DI/DeCA) ──────────────────────────
const transportDocsStore = localforage.createInstance({ name: 'biobloc', storeName: 'transport_documents' });
const docHistoryStore = localforage.createInstance({ name: 'biobloc', storeName: 'document_history' });

export const calculateSHA256 = async (blob: Blob): Promise<string> => {
  const arrayBuffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
};

export const createTransportDocument = async (data: Omit<TransportDocument, 'id' | 'created_at'>): Promise<TransportDocument> => {
  const doc: TransportDocument = {
    ...data,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString()
  };

  if (IS_MOCK) {
    await transportDocsStore.setItem(doc.id, doc);
    
    // Generar history
    const hist: DocumentHistory = {
      id: crypto.randomUUID(),
      document_id: doc.id,
      action: 'CREADO',
      timestamp: doc.created_at,
      user_id: data.created_by || 'Operario'
    };
    await docHistoryStore.setItem(hist.id, hist);
    
    return doc;
  }

  // Prod Supabase
  const { data: row, error } = await supabase
    .from('transport_documents')
    .insert(doc)
    .select()
    .single();
  if (error) throw error;
  
  await supabase.from('document_history').insert({
    document_id: row.id,
    action: 'CREADO',
    timestamp: row.created_at,
    user_id: data.created_by || 'Operario'
  });
  
  return row as TransportDocument;
};

export const getTransportDocumentByToken = async (qr_token: string): Promise<TransportDocument | null> => {
  if (IS_MOCK) {
    const keys = await transportDocsStore.keys();
    for (const k of keys) {
      const doc = await transportDocsStore.getItem<TransportDocument>(k);
      if (doc && doc.qr_token === qr_token) return doc;
    }
    return null;
  }

  const { data, error } = await supabase
    .from('transport_documents')
    .select('*')
    .eq('qr_token', qr_token)
    .maybeSingle();

  if (error) { console.error(error); return null; }
  return data as TransportDocument | null;
};

export const getAllTransportDocuments = async (): Promise<TransportDocument[]> => {
  if (IS_MOCK) {
    const keys = await transportDocsStore.keys();
    const docs: TransportDocument[] = [];
    for (const k of keys) {
      const doc = await transportDocsStore.getItem<TransportDocument>(k);
      if (doc) docs.push(doc);
    }
    return docs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const { data, error } = await supabase
    .from('transport_documents')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) { console.error(error); return []; }
  return (data || []) as TransportDocument[];
};

export const updateTransportDocument = async (
  id: string, 
  patch: Partial<TransportDocument>, 
  user_id: string = 'Operario', 
  action: string = 'MODIFICADO'
): Promise<void> => {
  const now = new Date().toISOString();
  if (IS_MOCK) {
    const existing = await transportDocsStore.getItem<TransportDocument>(id);
    if (!existing) return;
    
    const updated = { ...existing, ...patch, updated_at: now, updated_by: user_id };
    await transportDocsStore.setItem(id, updated);
    
    // Log history (simplificado para mock, logeando campos cambiados serializados si se quiere)
    const hist: DocumentHistory = {
      id: crypto.randomUUID(),
      document_id: id,
      action,
      timestamp: now,
      user_id,
      new_value: JSON.stringify(patch)
    };
    await docHistoryStore.setItem(hist.id, hist);
    return;
  }

  const { error } = await supabase
    .from('transport_documents')
    .update({ ...patch, updated_at: now, updated_by: user_id })
    .eq('id', id);
  if (error) throw error;
  
  await supabase.from('document_history').insert({
    document_id: id,
    action,
    timestamp: now,
    user_id,
    new_value: JSON.stringify(patch)
  });
};

// ============================================================
// Funciones de Contenedores (MOCK ONLY)
// ============================================================
export const getContainers = async (): Promise<MockContainer[]> => {
  if (!IS_MOCK) return [];
  const keys = await containersStore.keys();
  
  const isWiped = await containersStore.getItem('__wiped');

  if (keys.length === 0 && !isWiped) {
    // Inicializar con los 2 contenedores fijos de mockData
    for (const c of mockContainers) {
      await containersStore.setItem(c.id, c);
    }
    return mockContainers;
  }

  const all = await Promise.all(keys.map(k => k !== '__wiped' ? containersStore.getItem<MockContainer>(k) : null));
  return all.filter(Boolean) as MockContainer[];
};

export const saveContainer = async (container: MockContainer): Promise<void> => {
  if (!IS_MOCK) return;
  await containersStore.setItem(container.id, container);
};

export const deleteContainer = async (id: string): Promise<void> => {
  if (!IS_MOCK) return;
  await containersStore.removeItem(id);
};

export const wipeAllData = async (): Promise<void> => {
  if (!IS_MOCK) return;
  await containersStore.clear();
  await servicesStore.clear();
  await docsStore.clear();
  await filesStore.clear();
  await transportDocsStore.clear();
  await docHistoryStore.clear();
  await containersStore.setItem('__wiped', true);
};
