-- 1. Custom Types
CREATE TYPE user_role AS ENUM ('ADMIN', 'OFFICE', 'DRIVER');
CREATE TYPE movement_type AS ENUM ('ENTREGA', 'RECOGIDA', 'TRASLADO', 'INCIDENCIA', 'CORRECCION');
CREATE TYPE container_status AS ENUM ('DISPONIBLE', 'EN_TRANSITO', 'ENTREGADO', 'PENDIENTE_RECOGIDA', 'INCIDENCIA');

-- 2. Profiles (Extended Auth)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  role user_role DEFAULT 'DRIVER',
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Customers
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tax_id TEXT,
  phone TEXT,
  email TEXT,
  notes TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Sites (Obras)
CREATE TABLE sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id) NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  contact_name TEXT,
  contact_phone TEXT,
  access_notes TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Trucks
CREATE TABLE trucks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plate TEXT NOT NULL UNIQUE,
  name TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Containers
CREATE TABLE containers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code TEXT NOT NULL UNIQUE, -- e.g., CONT-0187
  visible_number TEXT NOT NULL,     -- e.g., 187
  status container_status DEFAULT 'DISPONIBLE',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Movements (Immutable history)
CREATE TABLE movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  container_id UUID REFERENCES containers(id) NOT NULL,
  movement_type movement_type NOT NULL,
  previous_status container_status,
  new_status container_status NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  truck_id UUID REFERENCES trucks(id),
  customer_id UUID REFERENCES customers(id),
  site_id UUID REFERENCES sites(id),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  location_accuracy DOUBLE PRECISION,
  address TEXT,
  notes TEXT,
  photo_url TEXT,
  client_event_id UUID UNIQUE NOT NULL, -- For idempotency
  created_at TIMESTAMPTZ NOT NULL, -- Date from the mobile device
  synced_at TIMESTAMPTZ DEFAULT NOW() -- Date received in the server
);

-- 8. Incidents
CREATE TABLE incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_id UUID REFERENCES movements(id) NOT NULL,
  container_id UUID REFERENCES containers(id) NOT NULL,
  issue_type TEXT NOT NULL,
  description TEXT,
  photo_url TEXT,
  resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Setup Indexes for Performance
CREATE INDEX idx_containers_public_code ON containers(public_code);
CREATE INDEX idx_movements_container_id ON movements(container_id);
CREATE INDEX idx_movements_created_at ON movements(created_at);
CREATE INDEX idx_sites_customer_id ON sites(customer_id);

-- 10. Triggers for updating container status when a movement is inserted
CREATE OR REPLACE FUNCTION update_container_status()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE containers
  SET status = NEW.new_status,
      updated_at = NOW()
  WHERE id = NEW.container_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_container_status
AFTER INSERT ON movements
FOR EACH ROW
EXECUTE FUNCTION update_container_status();

-- 11. Row Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE trucks ENABLE ROW LEVEL SECURITY;
ALTER TABLE containers ENABLE ROW LEVEL SECURITY;
ALTER TABLE movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;

-- Basic Policies (Driver can read everything needed and insert movements, Admin can do everything)
-- To keep MVP simple, authenticated users can SELECT all
CREATE POLICY "Enable read access for all authenticated users" ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for all authenticated users" ON customers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for all authenticated users" ON sites FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for all authenticated users" ON trucks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for all authenticated users" ON containers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for all authenticated users" ON movements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for all authenticated users" ON incidents FOR SELECT TO authenticated USING (true);

-- Insert policies for Drivers
CREATE POLICY "Enable insert movements for authenticated" ON movements FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable insert incidents for authenticated" ON incidents FOR INSERT TO authenticated WITH CHECK (true);
-- Updating containers through trigger bypasses RLS if we set SECURITY DEFINER on the function, but for safety:
CREATE POLICY "Enable update containers for authenticated" ON containers FOR UPDATE TO authenticated USING (true);

-- End of schema
