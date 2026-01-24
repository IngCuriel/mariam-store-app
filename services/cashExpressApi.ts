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
  senderName: string;
  senderPhone: string;
  recipientName: string;
  recipientPhone: string;
  relationship: string;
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

