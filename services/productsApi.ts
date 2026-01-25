import api from '@/app/api/api';

export interface ProductImage {
  id: number;
  url: string;
  displayOrder: number;
  productId: number;
  createdAt: string;
}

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
  showInStore: boolean;
  branch: string | null;
  createdAt: string;
  updatedAt?: string;
  categoryId: string;
  category?: Category;
  presentations?: ProductPresentation[];
  inventory?: Inventory;
  images?: ProductImage[];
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
  showInStoreOnly?: boolean; // Filtrar solo productos de categorías visibles
}): Promise<ProductsResponse | Product[]> => {
  try {
    const queryParams: any = { ...params };
    if (params?.showInStoreOnly) {
      queryParams.showInStoreOnly = 'true';
    }
    const response = await api.get('/products/all', { params: queryParams });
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

// Configuración de productos (solo admin)
// Obtener solo categorías visibles para configuración
export const getCategoriesForConfig = async (): Promise<Category[]> => {
  try {
    const response = await api.get('/products/config/categories');
    return response.data.categories;
  } catch (error) {
    console.error('Error obteniendo categorías para configuración:', error);
    throw error;
  }
};

// Obtener productos de una categoría específica para configuración
export const getProductsByCategoryForConfig = async (
  categoryId: string
): Promise<{ category: Category; products: Product[] }> => {
  try {
    const response = await api.get(`/products/config/category/${categoryId}/products`);
    return response.data;
  } catch (error) {
    console.error('Error obteniendo productos por categoría:', error);
    throw error;
  }
};

// Actualizar visibilidad de un producto
export const updateProductVisibility = async (
  id: string | number,
  showInStore: boolean
): Promise<Product> => {
  try {
    const productId = typeof id === 'string' ? id : id.toString();
    const response = await api.patch(`/products/${productId}/visibility`, { showInStore });
    return response.data.product;
  } catch (error) {
    console.error('Error actualizando visibilidad del producto:', error);
    throw error;
  }
};

// Agregar imagen a un producto
export const addProductImage = async (
  id: string | number,
  url: string,
  displayOrder?: number
): Promise<ProductImage> => {
  try {
    const productId = typeof id === 'string' ? id : id.toString();
    const response = await api.post(`/products/${productId}/images`, { url, displayOrder });
    return response.data.image;
  } catch (error) {
    console.error('Error agregando imagen al producto:', error);
    throw error;
  }
};

// Eliminar imagen de un producto
export const deleteProductImage = async (
  id: string | number,
  imageId: string | number
): Promise<void> => {
  try {
    const productId = typeof id === 'string' ? id : id.toString();
    const imgId = typeof imageId === 'string' ? imageId : imageId.toString();
    await api.delete(`/products/${productId}/images/${imgId}`);
  } catch (error) {
    console.error('Error eliminando imagen del producto:', error);
    throw error;
  }
};

// Reordenar imágenes de un producto
export const reorderProductImages = async (
  id: string | number,
  imageOrders: Array<{ imageId: number; displayOrder: number }>
): Promise<void> => {
  try {
    const productId = typeof id === 'string' ? id : id.toString();
    await api.patch(`/products/${productId}/images/reorder`, { imageOrders });
  } catch (error) {
    console.error('Error reordenando imágenes:', error);
    throw error;
  }
};

