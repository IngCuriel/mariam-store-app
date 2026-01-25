import api from '@/app/api/api';

export interface CashExpressRequest {
  id: number;
  folio: string | null;
  amount: number;
  commission: number;
  totalToDeposit: number;
  senderName: string;
  senderPhone: string;
  recipientName: string;
  recipientPhone: string;
  relationship: string;
  status: 'PENDIENTE' | 'EN_ESPERA_CONFIRMACION' | 'REBOTADO' | 'DEPOSITO_VALIDADO' | 'ENTREGADO' | 'CANCELADO';
  rejectionReason: string | null;
  depositReceipt: string | null;
  receiptSentAt: string | null;
  depositValidatedAt: string | null;
  estimatedDeliveryDate: string | null;
  availableFrom: string | null;
  deliveredAt: string | null;
  signedReceipt: string | null;
  userId: number;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface CreateCashExpressData {
  amount: number;
  senderName?: string;
  senderPhone?: string;
  recipientName?: string;
  recipientPhone?: string;
  relationship?: string;
}

// Crear solicitud de efectivo express
export const createCashExpressRequest = async (data: CreateCashExpressData): Promise<{ message: string; request: CashExpressRequest }> => {
  const response = await api.post('/cash-express', data);
  return response.data;
};

// Obtener solicitudes del usuario
export const getCashExpressRequests = async (status?: string): Promise<CashExpressRequest[]> => {
  const params: any = {};
  if (status) params.status = status;
  const response = await api.get('/cash-express', { params });
  return response.data;
};

// Obtener una solicitud por ID
export const getCashExpressRequestById = async (id: string | number): Promise<CashExpressRequest> => {
  const requestId = typeof id === 'string' ? id : id.toString();
  const response = await api.get(`/cash-express/${requestId}`);
  return response.data;
};

// Subir comprobante de depósito (solo guarda la imagen, no cambia el estado)
export const uploadDepositReceipt = async (id: string | number, depositReceiptUrl: string): Promise<CashExpressRequest> => {
  const requestId = typeof id === 'string' ? id : id.toString();
  const response = await api.patch(`/cash-express/${requestId}/receipt`, { depositReceipt: depositReceiptUrl });
  return response.data.request;
};

// Confirmar/Enviar comprobante (cambia el estado a EN_ESPERA_CONFIRMACION)
export const confirmDepositReceipt = async (id: string | number): Promise<CashExpressRequest> => {
  const requestId = typeof id === 'string' ? id : id.toString();
  const response = await api.post(`/cash-express/${requestId}/receipt/confirm`);
  return response.data.request;
};

// Subir comprobante firmado
export const uploadSignedReceipt = async (id: string | number, signedReceiptUrl: string): Promise<CashExpressRequest> => {
  const requestId = typeof id === 'string' ? id : id.toString();
  const response = await api.patch(`/cash-express/${requestId}/signed-receipt`, { signedReceipt: signedReceiptUrl });
  return response.data.request;
};

// Actualizar datos del remitente y destinatario (solo cuando el depósito está validado)
export const updateRecipientData = async (
  id: string | number,
  data: {
    senderName: string;
    senderPhone: string;
    recipientName: string;
    recipientPhone: string;
    relationship: string;
  }
): Promise<CashExpressRequest> => {
  const requestId = typeof id === 'string' ? id : id.toString();
  const response = await api.patch(`/cash-express/${requestId}/recipient-data`, data);
  return response.data.request;
};

// Configuración de Efectivo Express
export interface BankAccount {
  id: number;
  beneficiaryName: string;
  accountNumber: string;
  clabe?: string | null;
  concept?: string | null;
  bankName?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface CashExpressConfig {
  id: number;
  serviceDays: number[]; // [1,2,3,4,5] = lunes a viernes
  startTime: string; // "09:00"
  endTime: string; // "20:00"
  holidays: string[]; // ["2024-12-25", "2025-01-01"]
  nonWorkingDayMessage: string;
  availableBalance: number;
  dailyMinimumDeposit: number;
  maxAmount: number;
  commissionPercentage: number;
  bankAccounts?: BankAccount[];
}

export interface BalanceHistory {
  id: number;
  amount: number;
  description: string | null;
  previousBalance: number;
  newBalance: number;
  userId: number | null;
  createdAt: string;
  cashExpressRequestId: number | null;
  cashExpressRequest?: {
    id: number;
    folio: string;
    amount: number;
    user?: {
      id: number;
      name: string;
      email: string;
    };
  };
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface SuggestedAvailability {
  estimatedDeliveryDate: string;
  isAvailableNow: boolean;
  pendingRequests: number;
  message: string;
  formattedDate: string;
}

export const getCashExpressConfig = async (): Promise<CashExpressConfig> => {
  const response = await api.get('/cash-express/config/get');
  return response.data;
};

export const updateCashExpressConfig = async (config: Partial<CashExpressConfig>): Promise<CashExpressConfig> => {
  const response = await api.put('/cash-express/config/update', config);
  return response.data.config;
};

// Obtener fecha de disponibilidad sugerida
export const getSuggestedAvailability = async (amount: number): Promise<SuggestedAvailability> => {
  const response = await api.get('/cash-express/availability/suggested', {
    params: { amount },
  });
  return response.data;
};

// Obtener saldo actual
export const getCurrentBalance = async (): Promise<{ availableBalance: number; dailyMinimumDeposit: number }> => {
  const response = await api.get('/cash-express/balance/current');
  return response.data;
};

// Obtener cuentas bancarias activas (público)
export const getBankAccounts = async (): Promise<BankAccount[]> => {
  const response = await api.get('/cash-express/bank-accounts');
  return response.data;
};

// Crear cuenta bancaria (solo admin)
export const createBankAccount = async (data: {
  beneficiaryName: string;
  accountNumber: string;
  clabe?: string;
  concept?: string;
  bankName?: string;
  displayOrder?: number;
}): Promise<BankAccount> => {
  const response = await api.post('/cash-express/bank-accounts', data);
  return response.data;
};

// Actualizar cuenta bancaria (solo admin)
export const updateBankAccount = async (
  id: number,
  data: {
    beneficiaryName?: string;
    accountNumber?: string;
    clabe?: string;
    concept?: string;
    bankName?: string;
    displayOrder?: number;
    isActive?: boolean;
  }
): Promise<BankAccount> => {
  const response = await api.put(`/cash-express/bank-accounts/${id}`, data);
  return response.data;
};

// Eliminar cuenta bancaria (solo admin)
export const deleteBankAccount = async (id: number): Promise<void> => {
  await api.delete(`/cash-express/bank-accounts/${id}`);
};

// Agregar abono de saldo (solo admin)
export const addBalance = async (amount: number, description?: string): Promise<{
  message: string;
  balance: {
    previousBalance: number;
    amount: number;
    newBalance: number;
  };
}> => {
  const response = await api.post('/cash-express/balance/add', { amount, description });
  return response.data;
};

// Obtener historial de saldo (solo admin)
export const getBalanceHistory = async (limit = 50, offset = 0): Promise<{
  history: BalanceHistory[];
  total: number;
  limit: number;
  offset: number;
}> => {
  const response = await api.get('/cash-express/balance/history', {
    params: { limit, offset },
  });
  return response.data;
};
