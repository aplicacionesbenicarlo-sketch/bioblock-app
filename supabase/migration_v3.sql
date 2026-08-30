-- ============================================================
-- BIOBLOC — Migración v3: Documentos de Transporte (DI/DeCA)
-- Ejecutar en: Supabase Dashboard > SQL Editor
-- ============================================================

-- 1. Tabla TRANSPORT_DOCUMENTS
CREATE TABLE IF NOT EXISTS transport_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_token TEXT NOT NULL UNIQUE,
  document_number TEXT NOT NULL,
  container_id UUID REFERENCES containers(id),
  customer_name TEXT,
  producer_name TEXT,
  transporter_name TEXT,
  destination_name TEXT,
  ler_code TEXT,
  waste_description TEXT,
  estimated_weight DOUBLE PRECISION,
  final_weight DOUBLE PRECISION,
  vehicle_plate TEXT,
  transport_date DATE,
  transport_start_time TIME,
  status TEXT NOT NULL DEFAULT 'BORRADOR',
  pdf_url TEXT,
  pdf_hash TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES profiles(id),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES profiles(id)
);

CREATE INDEX IF NOT EXISTS idx_transport_docs_token ON transport_documents(qr_token);
CREATE INDEX IF NOT EXISTS idx_transport_docs_container ON transport_documents(container_id);

-- 2. Tabla DOCUMENT_HISTORY
CREATE TABLE IF NOT EXISTS document_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES transport_documents(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  user_id UUID REFERENCES profiles(id),
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_history_doc_id ON document_history(document_id);

-- 3. RLS Policies
ALTER TABLE transport_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_history ENABLE ROW LEVEL SECURITY;

-- Select (Leer)
CREATE POLICY "transport_documents_select" ON transport_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "document_history_select" ON document_history FOR SELECT TO authenticated USING (true);

-- Insert (Crear)
CREATE POLICY "transport_documents_insert" ON transport_documents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "document_history_insert" ON document_history FOR INSERT TO authenticated WITH CHECK (true);

-- Update (Actualizar)
CREATE POLICY "transport_documents_update" ON transport_documents FOR UPDATE TO authenticated USING (true);

-- Trigger para updated_at en transport_documents
CREATE TRIGGER transport_documents_updated_at
  BEFORE UPDATE ON transport_documents
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 4. Trigger para crear Profile autom�ticamente al registrar usuario
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS 
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name, role)
  VALUES (new.id, split_part(new.email, '@', 1), '', 'DRIVER');
  RETURN new;
END;
 LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
