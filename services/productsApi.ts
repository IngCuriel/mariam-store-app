import api from '@/app/api/api';

export interface Product {
  id: number;
  code: string | null;
  name: string;
  status: number | null;
  saleType: string | null;
  price: number;
  cost: number | null;
  description: string | null;
  icon: string | null;
  trackInventory: boolean | null;
  isKit: boolean;
  branch: string | null;
  createdAt: string;
  categoryId: string;
  category?: Category;
  presentations?: ProductPresentation[];
  inventory?: Inventory;
}

export interface ProductPresentation {
  id: number;
  name: string;
  quantity: number;
  unitPrice: number;
  isDefault: boolean;
  branch: string | null;
}

export interface Inventory {
  id: number;
  productId: number;
  currentStock: number;
  minStock: number;
  maxStock: number | null;
  trackInventory: boolean;
  branch: string | null;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  showInPOS: boolean;
  showInStore: boolean;
  image: string | null;
  branch: string | null;
}

// Respuesta paginada de productos
export interface ProductsResponse {
  products: Product[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextOffset: number | null;
}

// Obtener todos los productos con filtros opcionales y paginación
export const getAllProducts = async (params?: {
  search?: string;
  categoryId?: string;
  branch?: string;
  includePresentations?: boolean;
  includeInventory?: boolean;
  limit?: number;
  offset?: number;
}): Promise<ProductsResponse | Product[]> => {
  try {
    const response = await api.get('/products/all', { params });
    return response.data;
  } catch (error) {
    console.error('Error obteniendo productos:', error);
    throw error;
  }
};

// Obtener todas las categorías
export const getAllCategories = async (params?: { showInStore?: boolean }): Promise<Category[]> => {
  try {
    const queryParams: any = {};
    if (params?.showInStore) {
      queryParams.showInStore = 'true';
    }
    const response = await api.get('/products/categories/all', { params: queryParams });
    return response.data;
  } catch (error) {
    console.error('Error obteniendo categorías:', error);
    throw error;
  }
};

// Obtener todas las sucursales únicas
export const getAllBranches = async (): Promise<string[]> => {
  try {
    const response = await api.get('/products/branches');
    return response.data;
  } catch (error) {
    console.error('Error obteniendo sucursales:', error);
    throw error;
  }
};

// Obtener un producto por ID
export const getProductById = async (
  id: string | number,
  includePresentations?: boolean,
  includeInventory?: boolean
): Promise<Product | null> => {
  try {
    const productId = typeof id === 'string' ? id : id.toString();
    const params: any = {};
    if (includePresentations) params.includePresentations = 'true';
    if (includeInventory) params.includeInventory = 'true';
    
    const response = await api.get(`/products/${productId}`, { params });
    return response.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      console.warn('⚠️ Producto no encontrado con ID:', id);
      return null;
    }
    console.error('Error obteniendo producto por ID:', error);
    throw error;
  }
};

// Obtener productos por sucursal
export const getProductsByBranch = async (
  branch: string,
  includePresentations?: boolean,
  includeInventory?: boolean
): Promise<Product[]> => {
  try {
    const params: any = {};
    if (includePresentations) params.includePresentations = 'true';
    if (includeInventory) params.includeInventory = 'true';
    
    const response = await api.get(`/products/branch/${encodeURIComponent(branch)}`, { params });
    return response.data;
  } catch (error) {
    console.error('Error obteniendo productos por sucursal:', error);
    throw error;
  }
};

// Actualizar categoría (solo admin)
export const updateCategory = async (
  id: string,
  data: {
    showInStore?: boolean;
    image?: string | null;
  }
): Promise<Category> => {
  try {
    console.log(`📤 Actualizando categoría ${id} con datos:`, data);
    const response = await api.patch(`/products/categories/${id}`, data);
    console.log('📥 Respuesta del servidor:', response.data);
    
    if (!response.data || !response.data.category) {
      throw new Error('Respuesta inválida del servidor');
    }
    
    return response.data.category;
  } catch (error: any) {
    console.error('❌ Error actualizando categoría:', error);
    if (error.response) {
      console.error('Detalles del error:', error.response.data);
    }
    throw error;
  }
};

