-- ============================================================
-- BIOBLOCK — Migración v2: Ciclo Real de Trabajo
-- Ejecutar en: Supabase Dashboard > SQL Editor
-- ============================================================

-- 1. Nuevo estado de contenedor
-- NOTA: En PostgreSQL no se puede usar IF NOT EXISTS en ALTER TYPE ADD VALUE
-- Ejecutar solo si el valor no existe aún.
ALTER TYPE container_status ADD VALUE 'EN_BIOBLOCK_PENDIENTE_TICKET';

-- ============================================================
-- 2. Tabla SERVICES (ciclos de vida de un contenedor)
-- ============================================================
CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_number BIGINT GENERATED ALWAYS AS IDENTITY,

  -- Contenedor
  container_id UUID REFERENCES containers(id) NOT NULL,

  -- Cliente / Obra (referencias + texto desnormalizado para velocidad en móvil)
  customer_id UUID REFERENCES customers(id),
  site_id     UUID REFERENCES sites(id),
  customer_name TEXT,
  site_name     TEXT,
  site_address  TEXT,
  contact_name  TEXT,
  contact_phone TEXT,
  truck_id    UUID REFERENCES trucks(id),
  truck_plate TEXT,

  -- Ciclo de vida (timestamps + operario)
  delivered_at          TIMESTAMPTZ,
  delivered_by          UUID REFERENCES profiles(id),
  pickup_requested_at   TIMESTAMPTZ,
  pickup_requested_by   UUID REFERENCES profiles(id),
  pickup_started_at     TIMESTAMPTZ,
  pickup_started_by     UUID REFERENCES profiles(id),
  returned_at           TIMESTAMPTZ,
  returned_by           UUID REFERENCES profiles(id),
  closed_at             TIMESTAMPTZ,
  closed_by             UUID REFERENCES profiles(id),

  status TEXT NOT NULL DEFAULT 'ACTIVO'
    CHECK (status IN ('ACTIVO', 'CERRADO', 'CANCELADO')),

  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_container_id ON services(container_id);
CREATE INDEX IF NOT EXISTS idx_services_status       ON services(status);

-- ============================================================
-- 3. Tabla SERVICE_DOCUMENTS (DI, Albarán, Ticket báscula)
-- ============================================================
CREATE TABLE IF NOT EXISTS service_documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id  UUID REFERENCES services(id) NOT NULL,
  container_id UUID REFERENCES containers(id) NOT NULL,

  doc_type    TEXT NOT NULL
    CHECK (doc_type IN ('DI', 'ALBARAN', 'TICKET_BASCULA')),

  file_url    TEXT,           -- URL en Supabase Storage
  signed_name TEXT,           -- Nombre del firmante (albarán)

  generated_at TIMESTAMPTZ DEFAULT NOW(),
  generated_by UUID REFERENCES profiles(id),
  sent_at      TIMESTAMPTZ,
  sent_to      TEXT,

  metadata JSONB DEFAULT '{}'::jsonb,  -- número DI, número albarán, etc.
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_docs_service_id ON service_documents(service_id);
CREATE INDEX IF NOT EXISTS idx_service_docs_type       ON service_documents(doc_type);

-- ============================================================
-- 4. Tabla MASTER_DATA (datos fijos BIOBLOCK y TRAIMED)
-- ============================================================
CREATE TABLE IF NOT EXISTS master_data (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES profiles(id)
);

-- Datos iniciales BIOBLOCK (actualizar con datos reales)
INSERT INTO master_data (key, value) VALUES (
  'bioblock',
  '{
    "name": "BIOBLOCK S.L.",
    "cif": "B-XXXXXXXX",
    "address": "Polígono Industrial El Collet, C/ Ejemplo 1",
    "city": "Benicarló",
    "cp": "12580",
    "province": "Castellón",
    "phone": "964 XXX XXX",
    "email": "info@bioblock.es",
    "auth_transport": "CV-T-XXXXX",
    "auth_gestora": "CV-G-XXXXX"
  }'::jsonb
) ON CONFLICT (key) DO NOTHING;

-- Datos iniciales TRAIMED (actualizar con datos reales)
INSERT INTO master_data (key, value) VALUES (
  'traimed',
  '{
    "name": "TRAIMED S.L.",
    "cif": "B-XXXXXXXX",
    "address": "Avda. Ejemplo 123",
    "city": "Valencia",
    "cp": "46000",
    "province": "Valencia",
    "auth_gestora": "CV-G-XXXXX"
  }'::jsonb
) ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- 5. RLS Policies para tablas nuevas
-- ============================================================
ALTER TABLE services         ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_data       ENABLE ROW LEVEL SECURITY;

-- SELECT: todos los usuarios autenticados
CREATE POLICY "services_select" ON services
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "service_documents_select" ON service_documents
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "master_data_select" ON master_data
  FOR SELECT TO authenticated USING (true);

-- INSERT: todos los autenticados
CREATE POLICY "services_insert" ON services
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "service_documents_insert" ON service_documents
  FOR INSERT TO authenticated WITH CHECK (true);

-- UPDATE: todos los autenticados (el admin controla via roles en app)
CREATE POLICY "services_update" ON services
  FOR UPDATE TO authenticated USING (true);

-- master_data: solo ADMIN puede modificar (implementar en app)
CREATE POLICY "master_data_admin_update" ON master_data
  FOR ALL TO authenticated USING (true);

-- ============================================================
-- 6. Bucket de Storage (crear manualmente en Supabase Dashboard)
-- ============================================================
-- Dashboard > Storage > New bucket:
--   Nombre: service-documents
--   Public: false (los archivos se acceden via signed URLs)
--   Allowed MIME types: image/*, application/pdf

-- ============================================================
-- 7. Trigger: actualizar updated_at en services
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER services_updated_at
  BEFORE UPDATE ON services
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
