import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Product, ProductPresentation } from '@/services/productsApi';

export interface CartItem {
  id: string;
  product: Product;
  presentation?: ProductPresentation;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, presentation?: ProductPresentation, quantity?: number) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getTotalAmount: () => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const addToCart = (product: Product, presentation?: ProductPresentation, quantity: number = 1) => {
    setItems((prevItems) => {
      // Si tiene presentación, usar el precio total de la presentación (cantidad de piezas * precio unitario)
      // Si no tiene presentación, usar el precio del producto
      const unitPrice = presentation 
        ? presentation.quantity * presentation.unitPrice  // Precio total de la presentación
        : product.price;
      
      const itemId = `${product.id}-${presentation?.id || 'default'}`;
      
      const existingItem = prevItems.find((item) => item.id === itemId);
      
      if (existingItem) {
        // Si ya existe, actualizar cantidad
        return prevItems.map((item) =>
          item.id === itemId
            ? {
                ...item,
                quantity: item.quantity + quantity,
                subtotal: (item.quantity + quantity) * item.unitPrice,
              }
            : item
        );
      } else {
        // Si no existe, agregar nuevo item
        return [
          ...prevItems,
          {
            id: itemId,
            product,
            presentation,
            quantity,
            unitPrice,
            subtotal: quantity * unitPrice,
          },
        ];
      }
    });
  };

  const removeFromCart = (itemId: string) => {
    setItems((prevItems) => prevItems.filter((item) => item.id !== itemId));
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === itemId
          ? {
              ...item,
              quantity,
              subtotal: quantity * item.unitPrice,
            }
          : item
      )
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const getTotalItems = () => {
    return items.reduce((total, item) => total + item.quantity, 0);
  };

  const getTotalAmount = () => {
    return items.reduce((total, item) => total + item.subtotal, 0);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getTotalItems,
        getTotalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

