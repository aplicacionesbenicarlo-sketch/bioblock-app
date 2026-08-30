export const CONTAINER_TYPES = [
  '2M³',
  '5M³',
  '9M³',
  '10M³',
  '17M³',
  '25M³',
  '40M³'
] as const;

export type ContainerType = typeof CONTAINER_TYPES[number];

export const containerTypeColors: Record<ContainerType, string> = {
  '2M³': '#fef08a', // Yellow
  '5M³': '#bbf7d0', // Green
  '9M³': '#bfdbfe', // Blue
  '10M³': '#a5f3fc', // Cyan
  '17M³': '#e9d5ff', // Purple
  '25M³': '#fed7aa', // Orange
  '40M³': '#fecaca', // Red
};

export interface MockContainer {
  id: string;
  public_code: string;
  status: 'DISPONIBLE' | 'ENTREGADO' | 'PENDIENTE_RECOGIDA' | 'INCIDENCIA' | 'PENDIENTE_ENTREGA' | 'EN_BASE_BASCULA' | 'EN_TRANSITO_GESTOR' | 'EN_BIOBLOC_PENDIENTE_TICKET';
  type: ContainerType | string;
  latitude: number;
  longitude: number;
  customer?: string;
  customer_cif?: string;
  address?: string;
  contact_name?: string;
  customer_phone?: string;
  customer_email?: string;
  last_update?: string;
}

export const mockContainers: MockContainer[] = [
  {
    id: crypto.randomUUID(),
    public_code: 'CONT-0001',
    status: 'DISPONIBLE',
    type: '5M³',
    latitude: 40.416,
    longitude: 0.427,
    address: 'Base Biobloc (Pol. Collet)',
    last_update: new Date().toISOString()
  },
  {
    id: crypto.randomUUID(),
    public_code: 'CONT-0002',
    status: 'ENTREGADO',
    type: '9M³',
    latitude: 40.418,
    longitude: 0.430,
    customer: 'Construcciones López',
    address: 'Calle Mayor 45, Benicarló',
    last_update: new Date(Date.now() - 86400000 * 2).toISOString()
  }
];
