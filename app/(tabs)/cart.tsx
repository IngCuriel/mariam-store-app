import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { createOrder } from '@/services/ordersApi';

export default function CartScreen() {
  const router = useRouter();
  const { items, removeFromCart, updateQuantity, clearCart, getTotalAmount } = useCart();
  const { isAuthenticated } = useAuth();
  const [creatingOrder, setCreatingOrder] = useState(false);


  const handleCheckout = async () => {
    if (!isAuthenticated) {
      Alert.alert(
        'Inicio de sesión requerido',
        'Necesitas iniciar sesión para generar un pedido.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Iniciar Sesión',
            onPress: () => router.push('/(auth)/login'),
          },
        ]
      );
      return;
    }

    if (items.length === 0) {
      Alert.alert('Carrito vacío', 'Agrega productos al carrito antes de generar un pedido.');
      return;
    }

    Alert.alert(
      'Generar Pedido',
      `Total: ${formatPrice(getTotalAmount())}\n\nAl generar tu pedido, la tienda revisará la disponibilidad de los productos y te contactará para confirmar.\n\n¿Deseas continuar?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Generar Pedido',
          onPress: async () => {
            try {
              setCreatingOrder(true);
              
              // Preparar items para el pedido
              const orderItems = items.map(item => ({
                productId: item.product.id,
                productName: item.product.name,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                subtotal: item.subtotal,
              }));

              await createOrder({
                items: orderItems,
                notes: `Pedido desde la app - ${items.length} ${items.length === 1 ? 'producto' : 'productos'}`,
              });

              Alert.alert(
                '✅ Pedido Generado',
                'Tu pedido ha sido enviado a MiniSuper Curiel. La tienda revisará la disponibilidad y te contactará pronto para confirmar.\n\nRecuerda pasar por la tienda una vez que te confirmen que tu pedido está listo.',
                [
                  {
                    text: 'Ver Mis Pedidos',
                    onPress: () => {
                      clearCart();
                      router.push('/(tabs)/mis-pedidos');
                    },
                  },
                  {
                    text: 'OK',
                    onPress: () => {
                      clearCart();
                      router.back();
                    },
                  },
                ]
              );
            } catch (error: any) {
              Alert.alert(
                'Error',
                error.response?.data?.error || 'No se pudo generar el pedido. Intenta nuevamente.'
              );
            } finally {
              setCreatingOrder(false);
            }
          },
        },
      ]
    );
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <IconSymbol name="chevron.left" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Carrito de Compras</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Empty State */}
        <View style={styles.emptyContainer}>
          <IconSymbol name="bag.fill" size={80} color="#bdc3c7" />
          <Text style={styles.emptyTitle}>Tu carrito está vacío</Text>
          <Text style={styles.emptySubtitle}>
            Agrega productos desde la tienda para comenzar
          </Text>
          <TouchableOpacity
            style={styles.shopButton}
            onPress={() => router.push('/(tabs)/')}
          >
            <Text style={styles.shopButtonText}>Ir a la Tienda</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const total = getTotalAmount();
  const subtotal = total; 

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <IconSymbol name="chevron.left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Carrito de Compras</Text>
        <TouchableOpacity
          onPress={() => {
            Alert.alert(
              'Vaciar Carrito',
              '¿Estás seguro de que deseas vaciar el carrito?',
              [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Vaciar', style: 'destructive', onPress: clearCart },
              ]
            );
          }}
          style={styles.clearButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.clearButtonText}>Vaciar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>

        {/* Información de Entrega */}
        <View style={styles.deliveryInfo}>
          <View style={styles.deliveryInfoHeader}>
            <IconSymbol name="calendar" size={20} color="#0984e3" />
            <Text style={styles.deliveryInfoTitle}>Fecha y Hora Estimada de Recogida</Text>
          </View>
          <Text style={styles.deliveryInfoDate}>Pendiente de confirmación</Text>
          <Text style={styles.deliveryInfoNote}>
            Una vez confirmado tu pedido, podrás recogerlo en la tienda
          </Text>
        </View>

        {/* Lista de Productos */}
        <View style={styles.itemsContainer}>
          {items.map((item) => (
            <View key={item.id} style={styles.cartItem}>
              {/* Primera fila: Imagen, Info y Botón Eliminar */}
              <View style={styles.cartItemTopRow}>
                {/* Imagen/Icono del Producto */}
                <View style={styles.itemImageContainer}>
                  {item.product.icon ? (
                    <Text style={styles.itemIcon}>{item.product.icon}</Text>
                  ) : (
                    <IconSymbol name="photo" size={40} color="#bdc3c7" />
                  )}
                </View>

                {/* Información del Producto */}
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.product.name}
                  </Text>
                  {item.presentation && (
                    <Text style={styles.itemPresentation}>
                      {item.presentation.name}
                    </Text>
                  )}
                  <Text style={styles.itemPrice}>
                    {formatPrice(item.unitPrice)} c/u
                  </Text>
                </View>

                {/* Botón Eliminar */}
                <TouchableOpacity
                  onPress={() => removeFromCart(item.id)}
                  style={styles.removeButton}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <IconSymbol name="xmark.circle.fill" size={24} color="#e74c3c" />
                </TouchableOpacity>
              </View>

              {/* Segunda fila: Cantidad y Subtotal */}
              <View style={styles.cartItemBottomRow}>
                {/* Contador de Cantidad */}
                <View style={styles.quantitySection}>
                  <Text style={styles.quantityLabel}>Cantidad</Text>
                  <View style={styles.quantityContainer}>
                    <TouchableOpacity
                      onPress={() => updateQuantity(item.id, item.quantity - 1)}
                      style={styles.quantityButton}
                      disabled={item.quantity <= 1}
                    >
                      <IconSymbol
                        name="chevron.left"
                        size={16}
                        color={item.quantity <= 1 ? '#ccc' : '#333'}
                      />
                    </TouchableOpacity>
                    <TextInput
                      style={styles.quantityInput}
                      value={item.quantity.toString()}
                      onChangeText={(text) => {
                        const num = parseInt(text, 10);
                        if (!isNaN(num) && num > 0) {
                          updateQuantity(item.id, num);
                        }
                      }}
                      keyboardType="numeric"
                      selectTextOnFocus
                    />
                    <TouchableOpacity
                      onPress={() => updateQuantity(item.id, item.quantity + 1)}
                      style={styles.quantityButton}
                    >
                      <IconSymbol name="chevron.right" size={16} color="#333" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Subtotal */}
                <View style={styles.subtotalSection}>
                  <Text style={styles.subtotalLabel}>Subtotal</Text>
                  <Text style={styles.itemSubtotal}>
                    {formatPrice(item.subtotal)}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Resumen de Cotización */}
        <View style={styles.summaryContainer}>
          <Text style={styles.summaryTitle}>Resumen de Pedido</Text>
          
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>{formatPrice(total)}</Text>
          </View>

          <Text style={styles.summaryNote}>
            * Los precios pueden variar según disponibilidad
          </Text>
        </View>

        {/* Información de la Tienda */}
        <View style={styles.storeInfo}>
          <View style={styles.storeInfoHeader}>
            <IconSymbol name="mappin.circle.fill" size={24} color="#0984e3" />
            <Text style={styles.storeInfoTitle}>MiniSuper Curiel</Text>
          </View>
          <View style={styles.storeAddressContainer}>
            <Text style={styles.storeAddressLabel}>Dirección:</Text>
            <Text style={styles.storeAddress}>
              Calle Principal #123, Colonia Centro{'\n'}
              Ciudad, Estado, C.P. 12345
            </Text>
          </View>
          <View style={styles.storeContactContainer}>
            <View style={styles.storeContactRow}>
              <IconSymbol name="phone.fill" size={16} color="#636e72" />
              <Text style={styles.storeContact}>Tel: (123) 456-7890</Text>
            </View>
            <View style={styles.storeContactRow}>
              <IconSymbol name="clock.fill" size={16} color="#636e72" />
              <Text style={styles.storeContact}>Horario: Lunes a Sábado 8:00 AM - 8:00 PM</Text>
            </View>
          </View>
        </View>

        {/* Proceso de Pedido */}
        <View style={styles.processInfo}>
          <View style={styles.processInfoHeader}>
            <IconSymbol name="info.circle.fill" size={20} color="#0984e3" />
            <Text style={styles.processInfoTitle}>¿Cómo funciona tu pedido?</Text>
          </View>
          <View style={styles.processSteps}>
            <View style={styles.processStep}>
              <View style={styles.processStepNumber}>
                <Text style={styles.processStepNumberText}>1</Text>
              </View>
              <View style={styles.processStepContent}>
                <Text style={styles.processStepTitle}>Genera tu cotización</Text>
                <Text style={styles.processStepDescription}>
                  Revisa tu pedido y genera la cotización. Esto no confirma disponibilidad.
                </Text>
              </View>
            </View>
            <View style={styles.processStep}>
              <View style={styles.processStepNumber}>
                <Text style={styles.processStepNumberText}>2</Text>
              </View>
              <View style={styles.processStepContent}>
                <Text style={styles.processStepTitle}>Confirmación de la tienda</Text>
                <Text style={styles.processStepDescription}>
                  La tienda revisará disponibilidad y te contactará para confirmar tu pedido.
                </Text>
              </View>
            </View>
            <View style={styles.processStep}>
              <View style={styles.processStepNumber}>
                <Text style={styles.processStepNumberText}>3</Text>
              </View>
              <View style={styles.processStepContent}>
                <Text style={styles.processStepTitle}>Recoge tu pedido</Text>
                <Text style={styles.processStepDescription}>
                  Una vez confirmado, pasa por la tienda a recoger tu pedido.
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.processWarning}>
            <IconSymbol name="exclamationmark.triangle.fill" size={18} color="#f39c12" />
            <Text style={styles.processWarningText}>
              <Text style={styles.processWarningBold}>Importante:</Text> El inventario puede cambiar en cualquier momento. 
              La tienda confirmará la disponibilidad real de los productos antes de preparar tu pedido.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Footer con Botón de Cotización */}
      <View style={styles.footer}>
        <View style={styles.footerTotal}>
          <Text style={styles.footerTotalLabel}>Total</Text>
          <Text style={styles.footerTotalAmount}>{formatPrice(total)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.checkoutButton, creatingOrder && styles.checkoutButtonDisabled]}
          onPress={handleCheckout}
          activeOpacity={0.8}
          disabled={creatingOrder}
        >
          {creatingOrder ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <IconSymbol name="doc.text.fill" size={20} color="#fff" />
              <Text style={styles.checkoutButtonText}>Generar Pedido</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#232f3e',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  placeholder: {
    width: 40,
  },
  clearButton: {
    padding: 4,
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3436',
    marginTop: 24,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#636e72',
    textAlign: 'center',
    marginBottom: 32,
  },
  shopButton: {
    backgroundColor: '#0984e3',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
  },
  shopButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  storeInfo: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  storeInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  storeInfoTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  storeAddressContainer: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  storeAddressLabel: {
    fontSize: 13,
    color: '#636e72',
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  storeAddress: {
    fontSize: 15,
    color: '#2d3436',
    lineHeight: 22,
  },
  storeContactContainer: {
    gap: 8,
  },
  storeContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeContact: {
    fontSize: 14,
    color: '#636e72',
  },
  processInfo: {
    backgroundColor: '#f8f9fa',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  processInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  processInfoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  processSteps: {
    gap: 16,
    marginBottom: 16,
  },
  processStep: {
    flexDirection: 'row',
    gap: 12,
  },
  processStepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0984e3',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  processStepNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  processStepContent: {
    flex: 1,
    paddingTop: 4,
  },
  processStepTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 4,
  },
  processStepDescription: {
    fontSize: 14,
    color: '#636e72',
    lineHeight: 20,
  },
  processWarning: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#fff3cd',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  processWarningText: {
    flex: 1,
    fontSize: 13,
    color: '#856404',
    lineHeight: 18,
  },
  processWarningBold: {
    fontWeight: 'bold',
  },
  deliveryInfo: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  deliveryInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  deliveryInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  deliveryInfoDate: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0984e3',
    marginBottom: 4,
  },
  deliveryInfoNote: {
    fontSize: 12,
    color: '#636e72',
  },
  itemsContainer: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  cartItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 12,
  },
  cartItemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  itemImageContainer: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  itemIcon: {
    fontSize: 40,
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 6,
    lineHeight: 22,
  },
  itemPresentation: {
    fontSize: 13,
    color: '#636e72',
    marginBottom: 6,
  },
  itemPrice: {
    fontSize: 14,
    color: '#0984e3',
    fontWeight: '600',
  },
  removeButton: {
    padding: 4,
    flexShrink: 0,
  },
  cartItemBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  quantitySection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  quantityLabel: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '600',
    flexShrink: 0,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
    flexShrink: 0,
  },
  quantityButton: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 32,
    maxWidth: 32,
  },
  quantityInput: {
    width: 50,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#e0e0e0',
  },
  subtotalSection: {
    alignItems: 'flex-end',
    gap: 4,
  },
  subtotalLabel: {
    fontSize: 12,
    color: '#636e72',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  itemSubtotal: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  summaryContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#636e72',
  },
  summaryValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '600',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 12,
  },
  summaryTotalLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  summaryTotalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  summaryNote: {
    fontSize: 12,
    color: '#95a5a6',
    marginTop: 8,
    fontStyle: 'italic',
  },
  footer: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
  },
  footerTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  footerTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#636e72',
  },
  footerTotalAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  checkoutButton: {
    backgroundColor: '#0984e3',
    paddingVertical: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0984e3',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  checkoutButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  checkoutButtonDisabled: {
    opacity: 0.6,
  },
});

