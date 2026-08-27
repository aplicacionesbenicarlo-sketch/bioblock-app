// ============================================================
// Datos maestros fijos: BIOBLOCK y TRAIMED
// Estos datos aparecen en el DI y no los puede modificar el operario.
// Un administrador los actualiza desde Supabase > master_data.
// ============================================================

export interface CompanyData {
  name: string;
  cif: string;
  address: string;
  city: string;
  cp: string;
  province: string;
  phone?: string;
  email?: string;
  auth_transport?: string;
  auth_gestora?: string;
  nima?: string;
}

// Defaults locales (se sobreescriben con lo que haya en Supabase master_data)
// ACTUALIZAR ESTOS VALORES CON LOS DATOS REALES DE BIOBLOCK Y TRAIMED
export const BIOBLOCK_DATA: CompanyData = {
  name: 'BIOBLOC S.L.',
  cif: 'B-12353702',
  address: 'Calle Hernán Cortés, 32 Bajos',
  city: 'Benicarló',
  cp: '12580',
  province: 'Castellón',
  phone: '619 425 422',
  email: 'info@biobloc.es',
  auth_transport: '1444/T02/CV',
  auth_gestora:   '543/N02/CV',
  nima: '1200001915',
};

export const TRAIMED_DATA: CompanyData = {
  name: 'TRAIMED 21, S.L.U.',
  cif: 'B-12584108',
  address: 'Partida Clotals, Pol. 13 Parc 1',
  city: 'Benicarló',
  cp: '12580',
  province: 'Castellón',
  auth_gestora: '34/G04/CV',
  nima: '1200002000',
};

export interface LerCodeInfo {
  code: string;
  description: string;
  odooCode?: string;
  client?: string;
}

// Códigos LER más habituales en la actividad de BIOBLOCK, incluyendo específicos de clientes
export const LER_CODES: LerCodeInfo[] = [
  { code: '17 09 04', description: 'Mezclas de residuos de construcción y demolición distintos de los especificados en los códigos 17 09 01, 02 y 03' },
  { code: '17 01 07', description: 'Mezclas de hormigón, ladrillos, tejas y materiales cerámicos' },
  { code: '17 01 01', description: 'Hormigón' },
  { code: '17 01 02', description: 'Ladrillos' },
  { code: '17 02 01', description: 'Madera' },
  { code: '17 02 02', description: 'Vidrio' },
  { code: '17 02 03', description: 'Plástico' },
  { code: '17 04 05', description: 'Hierro y acero' },
  { code: '17 03 02', description: 'Mezclas bituminosas' },
  { code: '20 03 01', description: 'Mezcla de residuos municipales' },
  { code: '20 02 01', description: 'Residuos biodegradables' },

  // BENIMAR
  { code: '15 01 01', description: 'CARTON', odooCode: 'BC1', client: 'BENIMAR' },
  { code: '15 01 03', description: 'MADERA/ RECORTES', odooCode: 'BPM', client: 'BENIMAR' },
  { code: '20 01 39', description: 'COLA SECA/ POLIURETANO SOLIDO', odooCode: 'BP5', client: 'BENIMAR' },
  { code: '20 01 39', description: 'PLASTICO', odooCode: 'BP1', client: 'BENIMAR' },
  { code: '20 01 39', description: 'CARPETAS/ PVC', odooCode: 'BP6', client: 'BENIMAR' },
  { code: '15 01 02', description: 'TUBOS SILIC', odooCode: 'BP3', client: 'BENIMAR' },
  { code: '20 03 07', description: 'SERRIN SANDWICH', odooCode: 'BS3', client: 'BENIMAR' },
  { code: '20 03 07', description: 'MEZCLA', odooCode: 'BC5', client: 'BENIMAR' },
  { code: '20 03 07', description: 'BRIQUETAS', odooCode: 'BS2', client: 'BENIMAR' },
  { code: '20 03 07', description: 'SANDWICH', odooCode: 'BS1', client: 'BENIMAR' },
  { code: '20 01 02', description: 'CRISTAL', odooCode: 'BC3', client: 'BENIMAR' },
  { code: '20 01 11', description: 'MOQUETA', odooCode: 'BM2', client: 'BENIMAR' },
  { code: '17 01 07', description: 'OBRA', odooCode: 'TB1', client: 'BENIMAR' },
  { code: '17 04 05', description: 'HIERRO', odooCode: 'BH1', client: 'BENIMAR' },
  { code: '17 04 02', description: 'ALUMINIO', odooCode: 'BA1', client: 'BENIMAR' },
  { code: '20 03 07', description: 'COMPACTADOR MEZCLA', odooCode: 'BC4', client: 'BENIMAR' },

  // LOISIR
  { code: '15 01 01', description: 'CARTON', odooCode: 'BC1', client: 'LOISIR' },
  { code: '03 01 05', description: 'MADERA', odooCode: 'BM1', client: 'LOISIR' },
  { code: '03 01 05', description: 'MEZCLA', odooCode: 'BP1', client: 'LOISIR' },
  { code: '', description: 'SERRIN', odooCode: 'BMS', client: 'LOISIR' },
  { code: '', description: 'COMPACTADOR', odooCode: 'BC4', client: 'LOISIR' },
  { code: '17 04 05', description: 'HIERRO', odooCode: 'BH1', client: 'LOISIR' },
  { code: '17 04 02', description: 'ALUMINIO', odooCode: 'BA1', client: 'LOISIR' },

  // MEDITERRANEO
  { code: '15 01 01', description: 'CARTON', odooCode: 'BC1', client: 'MEDITERRANEO' },
  { code: '17 04 05', description: 'HIERRO', odooCode: 'BH1', client: 'MEDITERRANEO' },
  { code: '20 01 39', description: 'PLASTIC DURT/ CARPETAS', odooCode: 'BP6', client: 'MEDITERRANEO' },
  { code: '15 01 03', description: 'PALETS MADERA', odooCode: 'BMP', client: 'MEDITERRANEO' },
  { code: '', description: 'COMPACTADOR - MEZCLADOS', odooCode: 'BC4', client: 'MEDITERRANEO' },
  { code: '??', description: 'PODA', odooCode: 'ER25P', client: 'MEDITERRANEO' },
];

// Flota de camiones y operarios de Bioblock
export const TRUCKS = [
  '1089BDF',
  '4228DSP',
  '4278GYM',
  '9408CDT'
];

export const OPERATORS = [
  'ISMAEL',
  'XAVI',
  'JESUS'
];

// Estados del contenedor con etiquetas para el usuario
export const CONTAINER_STATUS_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  DISPONIBLE:                   { label: 'En BIOBLOCK',          emoji: '🟢', color: 'var(--color-success)' },
  ENTREGADO:                    { label: 'En Cliente',            emoji: '🔵', color: 'var(--color-primary-light)' },
  PENDIENTE_RECOGIDA:           { label: 'Recogida Solicitada',   emoji: '🟠', color: 'var(--color-warning)' },
  EN_BIOBLOCK_PENDIENTE_TICKET: { label: 'Pendiente de Ticket',   emoji: '⚖️', color: '#0891b2' },
  INCIDENCIA:                   { label: 'Incidencia',            emoji: '🔴', color: 'var(--color-error)' },
};
