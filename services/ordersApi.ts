import api from '@/app/api/api';

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isAvailable: boolean | null; // null = no revisado, true = disponible, false = no disponible
}

export interface Order {
  id: number;
  folio: string | null;
  total: number;
  status: 'PENDIENTE' | 'CONFIRMADO' | 'EN_PREPARACION' | 'LISTO' | 'ENTREGADO' | 'CANCELADO';
  notes: string | null;
  userId: number;
  branchId: number | null;
  branch?: {
    id: number;
    name: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface CreateOrderData {
  items: Array<{
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
  notes?: string;
  branchId?: number;
}

// Crear pedido
export const createOrder = async (data: CreateOrderData): Promise<{ message: string; order: Order }> => {
  const response = await api.post('/orders', data);
  return response.data;
};

// Obtener pedidos del usuario
export const getOrders = async (status?: string): Promise<Order[]> => {
  const params: any = {};
  if (status) params.status = status;
  const response = await api.get('/orders', { params });
  return response.data;
};

// Obtener un pedido por ID
export const getOrderById = async (id: string | number): Promise<Order> => {
  const orderId = typeof id === 'string' ? id : id.toString();
  const response = await api.get(`/orders/${orderId}`);
  return response.data;
};

// Actualizar disponibilidad de items del pedido (solo admin)
export const updateOrderItemsAvailability = async (
  orderId: string | number,
  items: Array<{ itemId: number; isAvailable: boolean | null }>
): Promise<Order> => {
  const id = typeof orderId === 'string' ? orderId : orderId.toString();
  const response = await api.patch(`/orders/${id}/items-availability`, { items });
  return response.data.order;
};

