// Constantes compartidas para Efectivo Express

export const STATUS_COLORS: Record<string, string> = {
  PENDIENTE: '#f39c12',
  EN_ESPERA_CONFIRMACION: '#3498db',
  REBOTADO: '#e74c3c',
  DEPOSITO_VALIDADO: '#2ecc71',
  ENTREGADO: '#27ae60',
  CANCELADO: '#95a5a6',
};

export const STATUS_LABELS: Record<string, string> = {
  PENDIENTE: 'Pendiente de Depósito',
  EN_ESPERA_CONFIRMACION: 'En Espera de Confirmación',
  REBOTADO: 'Rechazado',
  DEPOSITO_VALIDADO: 'Depósito Validado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

export const STATUS_ICONS: Record<string, string> = {
  PENDIENTE: 'clock.fill',
  EN_ESPERA_CONFIRMACION: 'hourglass',
  REBOTADO: 'xmark.circle.fill',
  DEPOSITO_VALIDADO: 'checkmark.circle.fill',
  ENTREGADO: 'checkmark.seal.fill',
  CANCELADO: 'xmark.circle.fill',
};

export const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'PENDIENTE', label: 'Pendiente de Depósito' },
  { value: 'EN_ESPERA_CONFIRMACION', label: 'En Espera de Confirmación' },
  { value: 'REBOTADO', label: 'Rechazado' },
  { value: 'DEPOSITO_VALIDADO', label: 'Depósito Validado' },
  { value: 'ENTREGADO', label: 'Entregado' },
  { value: 'CANCELADO', label: 'Cancelado' },
];

export const BANK_ACCOUNTS = {
  bancoppel: {
    name: 'BanCoppel',
    account: '4169 1601 0000 0000',
    clabe: '137 110 0000 0000 0000',
  },
  bancoAzteca: {
    name: 'Banco Azteca',
    account: '1234 5678 9012 3456',
    clabe: '127 180 0000 0000 0000',
  },
};

export const MAX_AMOUNT = 1000;
export const COMMISSION = 65;

