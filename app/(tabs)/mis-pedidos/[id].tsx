import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { getOrderById, Order } from '@/services/ordersApi';

const STATUS_COLORS: Record<string, string> = {
  PENDIENTE: '#f39c12',
  CONFIRMADO: '#3498db',
  EN_PREPARACION: '#9b59b6',
  LISTO: '#2ecc71',
  ENTREGADO: '#27ae60',
  CANCELADO: '#e74c3c',
};

const STATUS_LABELS: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  EN_PREPARACION: 'En Preparación',
  LISTO: 'Listo',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

const STATUS_ICONS: Record<string, string> = {
  PENDIENTE: 'clock.fill',
  CONFIRMADO: 'checkmark.circle.fill',
  EN_PREPARACION: 'gearshape.fill',
  LISTO: 'checkmark.seal.fill',
  ENTREGADO: 'checkmark.circle.fill',
  CANCELADO: 'xmark.circle.fill',
};

export default function OrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      const orderData = await getOrderById(id);
      setOrder(orderData);
    } catch (error: any) {
      console.error('Error cargando pedido:', error);
      if (error.response?.status === 404) {
        // Pedido no encontrado
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  // Cargar cuando cambia el id
  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Recargar cada vez que la pantalla recibe foco (cuando se navega a ella)
  useFocusEffect(
    useCallback(() => {
      // Recargar los datos cada vez que se enfoca la pantalla
      loadOrder();
    }, [loadOrder])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadOrder();
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString('es-MX', {
        timeZone: 'America/Mexico_City',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return dateString;
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            <IconSymbol name="chevron.left" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Detalle del Pedido</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
          <Text style={styles.loadingText}>Cargando pedido...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            <IconSymbol name="chevron.left" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Detalle del Pedido</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <IconSymbol name="exclamationmark.triangle.fill" size={64} color="#e74c3c" />
          <Text style={styles.errorTitle}>Pedido no encontrado</Text>
          <Text style={styles.errorText}>
            El pedido que buscas no existe o no tienes permiso para verlo.
          </Text>
          <TouchableOpacity
            style={styles.backButtonError}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        >
          <IconSymbol name="chevron.left" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle del Pedido</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Estado y Folio */}
        <View style={styles.statusCard}>
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[order.status] + '20' }]}>
            <IconSymbol
              name={STATUS_ICONS[order.status] as any}
              size={24}
              color={STATUS_COLORS[order.status]}
            />
            <Text style={[styles.statusText, { color: STATUS_COLORS[order.status] }]}>
              {STATUS_LABELS[order.status]}
            </Text>
          </View>
          {order.folio && (
            <Text style={styles.folio}>Folio: {order.folio}</Text>
          )}
        </View>

        {/* Información General */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información del Pedido</Text>
          <View style={styles.infoRow}>
            <IconSymbol name="calendar" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Fecha de creación</Text>
              <Text style={styles.infoValue}>{formatDate(order.createdAt)}</Text>
            </View>
          </View>
          {order.branch && (
            <View style={styles.infoRow}>
              <IconSymbol name="mappin.circle.fill" size={20} color="#636e72" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Sucursal</Text>
                <Text style={styles.infoValue}>{order.branch.name}</Text>
              </View>
            </View>
          )}
          {order.notes && (
            <View style={styles.infoRow}>
              <IconSymbol name="note.text" size={20} color="#636e72" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Notas</Text>
                <Text style={styles.infoValue}>{order.notes}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Productos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Productos ({order.items.length})
          </Text>
          {order.status === 'PENDIENTE' && (
            <View style={styles.availabilityNotice}>
              <IconSymbol name="info.circle.fill" size={16} color="#0984e3" />
              <Text style={styles.availabilityNoticeText}>
                El administrador está revisando la disponibilidad de tus productos. Puedes ver el estado de cada uno abajo.
              </Text>
            </View>
          )}
          {order.items.map((item, index) => (
            <View key={item.id} style={styles.productCard}>
              <View style={styles.productHeader}>
                <View style={styles.productNumber}>
                  <Text style={styles.productNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{item.productName}</Text>
                  <Text style={styles.productDetails}>
                    Cantidad: {item.quantity} × {formatPrice(item.unitPrice)}
                  </Text>
                </View>
              </View>
              {order.status === 'PENDIENTE' && (
                <View style={styles.availabilityStatus}>
                  {item.isAvailable === true && (
                    <View style={styles.availabilityBadgeAvailable}>
                      <IconSymbol name="checkmark.circle.fill" size={18} color="#27ae60" />
                      <Text style={styles.availabilityBadgeTextAvailable}>
                        ✓ Disponible en inventario
                      </Text>
                    </View>
                  )}
                  {item.isAvailable === false && (
                    <View style={styles.availabilityBadgeUnavailable}>
                      <IconSymbol name="xmark.circle.fill" size={18} color="#e74c3c" />
                      <Text style={styles.availabilityBadgeTextUnavailable}>
                        ✗ No disponible en inventario
                      </Text>
                    </View>
                  )}
                  {item.isAvailable === null && (
                    <View style={styles.availabilityBadgePending}>
                      <IconSymbol name="questionmark.circle.fill" size={18} color="#f39c12" />
                      <Text style={styles.availabilityBadgeTextPending}>
                        ⏳ Pendiente de revisión
                      </Text>
                    </View>
                  )}
                </View>
              )}
              <View style={styles.productFooter}>
                <Text style={styles.productSubtotal}>
                  {formatPrice(item.subtotal)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Resumen */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>
              {formatPrice(order.items.reduce((sum, item) => sum + item.subtotal, 0))}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>
              {formatPrice(order.total)}
            </Text>
          </View>
        </View>

        {/* Información adicional */}
        <View style={styles.infoCard}>
          <IconSymbol name="info.circle.fill" size={20} color="#0984e3" />
          <Text style={styles.infoCardText}>
            {order.status === 'PENDIENTE' && 'Tu pedido está pendiente de confirmación. El administrador está revisando la disponibilidad de los productos. Si algún producto no está disponible, puedes contactar a la tienda para cambiarlo o agregar otro producto.'}
            {order.status === 'CONFIRMADO' && 'Tu pedido ha sido confirmado. La tienda está preparando tus productos.'}
            {order.status === 'EN_PREPARACION' && 'Tu pedido está en preparación. Te notificaremos cuando esté listo.'}
            {order.status === 'LISTO' && '¡Tu pedido está listo! Puedes pasar a recogerlo en la tienda.'}
            {order.status === 'ENTREGADO' && 'Tu pedido ha sido entregado. ¡Gracias por tu compra!'}
            {order.status === 'CANCELADO' && 'Este pedido ha sido cancelado. Si tienes dudas, contacta a la tienda.'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f7f7f7',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    flex: 1,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#636e72',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3436',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#636e72',
    textAlign: 'center',
    marginBottom: 24,
  },
  backButtonError: {
    backgroundColor: '#0984e3',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  statusCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    gap: 8,
    marginBottom: 12,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
  },
  folio: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '500',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '500',
  },
  productCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  productNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0984e3',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  productNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 4,
  },
  productDetails: {
    fontSize: 14,
    color: '#636e72',
  },
  productFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  productSubtotal: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 16,
    color: '#636e72',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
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
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#e8f4f8',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    alignItems: 'flex-start',
  },
  infoCardText: {
    flex: 1,
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 20,
  },
  availabilityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#e8f4f8',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  availabilityNoticeText: {
    flex: 1,
    fontSize: 13,
    color: '#0984e3',
    lineHeight: 18,
  },
  availabilityStatus: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  availabilityBadgeAvailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#d4edda',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  availabilityBadgeTextAvailable: {
    fontSize: 14,
    fontWeight: '600',
    color: '#27ae60',
  },
  availabilityBadgeUnavailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8d7da',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  availabilityBadgeTextUnavailable: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e74c3c',
  },
  availabilityBadgePending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff3cd',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  availabilityBadgeTextPending: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f39c12',
  },
});

