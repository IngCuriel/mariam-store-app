import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { getOrderById, Order, updateOrderItemsAvailability } from '@/services/ordersApi';
import api from '@/app/api/api';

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

const NEXT_STATUS: Record<string, string | null> = {
  PENDIENTE: 'CONFIRMADO',
  CONFIRMADO: 'EN_PREPARACION',
  EN_PREPARACION: 'LISTO',
  LISTO: 'ENTREGADO',
  ENTREGADO: null,
  CANCELADO: null,
};

export default function AdminOrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [itemAvailability, setItemAvailability] = useState<Record<number, boolean | null>>({});

  const loadOrder = async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      const orderData = await getOrderById(id);
      setOrder(orderData);
      // Inicializar estado de disponibilidad de items
      const availabilityMap: Record<number, boolean | null> = {};
      orderData.items.forEach(item => {
        availabilityMap[item.id] = item.isAvailable ?? null;
      });
      setItemAvailability(availabilityMap);
    } catch (error: any) {
      console.error('Error cargando pedido:', error);
      if (error.response?.status === 404) {
        // Pedido no encontrado
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [id]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrder();
  };

  const updateStatus = async (newStatus: string) => {
    if (!id || !order) return;

    try {
      setUpdating(true);
      await api.patch(`/orders/${id}/status`, { status: newStatus });
      await loadOrder();
      Alert.alert('✅ Éxito', `Estado actualizado a "${STATUS_LABELS[newStatus]}"`);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'No se pudo actualizar el estado');
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = () => {
    if (!order) return;

    const nextStatus = NEXT_STATUS[order.status];
    if (!nextStatus) {
      Alert.alert('Info', 'Este pedido ya está en su estado final');
      return;
    }

    Alert.alert(
      'Actualizar Estado',
      `¿Cambiar el estado de "${STATUS_LABELS[order.status]}" a "${STATUS_LABELS[nextStatus]}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: () => updateStatus(nextStatus),
        },
      ]
    );
  };

  const handleItemAvailabilityChange = async (itemId: number, isAvailable: boolean | null) => {
    if (!order || order.status !== 'PENDIENTE') return;

    // Actualizar estado local inmediatamente
    setItemAvailability(prev => ({
      ...prev,
      [itemId]: isAvailable
    }));

    try {
      setUpdatingAvailability(true);
      await updateOrderItemsAvailability(order.id, [{ itemId, isAvailable }]);
      await loadOrder(); // Recargar para obtener datos actualizados
      Alert.alert('✅ Éxito', 'Disponibilidad actualizada');
    } catch (error: any) {
      // Revertir cambio local en caso de error
      setItemAvailability(prev => ({
        ...prev,
        [itemId]: order.items.find(i => i.id === itemId)?.isAvailable ?? null
      }));
      Alert.alert('Error', error.response?.data?.error || 'No se pudo actualizar la disponibilidad');
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const handleSaveAllAvailability = async () => {
    if (!order || order.status !== 'PENDIENTE') return;

    const itemsToUpdate = order.items.map(item => ({
      itemId: item.id,
      isAvailable: itemAvailability[item.id] ?? null
    }));

    try {
      setUpdatingAvailability(true);
      await updateOrderItemsAvailability(order.id, itemsToUpdate);
      await loadOrder();
      Alert.alert('✅ Éxito', 'Disponibilidad de todos los items actualizada');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'No se pudo actualizar la disponibilidad');
    } finally {
      setUpdatingAvailability(false);
    }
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

  const nextStatus = NEXT_STATUS[order.status];
  const canUpdateStatus = nextStatus !== null;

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

        {/* Información del Cliente */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información del Cliente</Text>
          <View style={styles.infoRow}>
            <IconSymbol name="person.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{order.user?.name || 'N/A'}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="envelope.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{order.user?.email || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Información del Pedido */}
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
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Productos ({order.items.length})
            </Text>
            {order.status === 'PENDIENTE' && (
              <TouchableOpacity
                style={[styles.saveAllButton, updatingAvailability && styles.saveAllButtonDisabled]}
                onPress={handleSaveAllAvailability}
                disabled={updatingAvailability}
              >
                <Text style={styles.saveAllButtonText}>Guardar Todo</Text>
              </TouchableOpacity>
            )}
          </View>
          {order.status === 'PENDIENTE' && (
            <View style={styles.availabilityInfo}>
              <IconSymbol name="info.circle.fill" size={16} color="#0984e3" />
              <Text style={styles.availabilityInfoText}>
                Marca la disponibilidad de cada producto. El cliente podrá ver esta información.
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
              {order.status === 'PENDIENTE' ? (
                <View style={styles.availabilityControls}>
                  <Text style={styles.availabilityLabel}>Disponibilidad:</Text>
                  <View style={styles.availabilityButtons}>
                    <TouchableOpacity
                      style={[
                        styles.availabilityButton,
                        (itemAvailability[item.id] === true) && styles.availabilityButtonActive,
                        (itemAvailability[item.id] === true) && styles.availabilityButtonAvailable
                      ]}
                      onPress={() => handleItemAvailabilityChange(item.id, true)}
                      disabled={updatingAvailability}
                    >
                      <IconSymbol 
                        name="checkmark.circle.fill" 
                        size={18} 
                        color={(itemAvailability[item.id] === true) ? '#fff' : '#27ae60'} 
                      />
                      <Text style={[
                        styles.availabilityButtonText,
                        (itemAvailability[item.id] === true) && styles.availabilityButtonTextActive
                      ]}>
                        Disponible
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.availabilityButton,
                        (itemAvailability[item.id] === false) && styles.availabilityButtonActive,
                        (itemAvailability[item.id] === false) && styles.availabilityButtonUnavailable
                      ]}
                      onPress={() => handleItemAvailabilityChange(item.id, false)}
                      disabled={updatingAvailability}
                    >
                      <IconSymbol 
                        name="xmark.circle.fill" 
                        size={18} 
                        color={(itemAvailability[item.id] === false) ? '#fff' : '#e74c3c'} 
                      />
                      <Text style={[
                        styles.availabilityButtonText,
                        (itemAvailability[item.id] === false) && styles.availabilityButtonTextActive
                      ]}>
                        No Disponible
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.availabilityButton,
                        (itemAvailability[item.id] === null) && styles.availabilityButtonActive,
                        (itemAvailability[item.id] === null) && styles.availabilityButtonPending
                      ]}
                      onPress={() => handleItemAvailabilityChange(item.id, null)}
                      disabled={updatingAvailability}
                    >
                      <IconSymbol 
                        name="questionmark.circle.fill" 
                        size={18} 
                        color={(itemAvailability[item.id] === null) ? '#fff' : '#f39c12'} 
                      />
                      <Text style={[
                        styles.availabilityButtonText,
                        (itemAvailability[item.id] === null) && styles.availabilityButtonTextActive
                      ]}>
                        Pendiente
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.availabilityDisplay}>
                  {item.isAvailable === true && (
                    <View style={styles.availabilityBadgeAvailable}>
                      <IconSymbol name="checkmark.circle.fill" size={16} color="#27ae60" />
                      <Text style={styles.availabilityBadgeTextAvailable}>Disponible</Text>
                    </View>
                  )}
                  {item.isAvailable === false && (
                    <View style={styles.availabilityBadgeUnavailable}>
                      <IconSymbol name="xmark.circle.fill" size={16} color="#e74c3c" />
                      <Text style={styles.availabilityBadgeTextUnavailable}>No Disponible</Text>
                    </View>
                  )}
                  {item.isAvailable === null && (
                    <View style={styles.availabilityBadgePending}>
                      <IconSymbol name="questionmark.circle.fill" size={16} color="#f39c12" />
                      <Text style={styles.availabilityBadgeTextPending}>No Revisado</Text>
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

        {/* Botón de Actualizar Estado */}
        {canUpdateStatus && (
          <TouchableOpacity
            style={[styles.updateButton, updating && styles.updateButtonDisabled]}
            onPress={handleStatusChange}
            disabled={updating}
          >
            {updating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconSymbol name="arrow.forward.circle.fill" size={20} color="#fff" />
                <Text style={styles.updateButtonText}>
                  Avanzar a {STATUS_LABELS[nextStatus!]}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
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
  updateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0984e3',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  updateButtonDisabled: {
    opacity: 0.6,
  },
  updateButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  saveAllButton: {
    backgroundColor: '#27ae60',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveAllButtonDisabled: {
    opacity: 0.6,
  },
  saveAllButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  availabilityInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#e8f4f8',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  availabilityInfoText: {
    flex: 1,
    fontSize: 13,
    color: '#0984e3',
    lineHeight: 18,
  },
  availabilityControls: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  availabilityLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 8,
  },
  availabilityButtons: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  availabilityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  availabilityButtonActive: {
    borderWidth: 2,
  },
  availabilityButtonAvailable: {
    borderColor: '#27ae60',
    backgroundColor: '#27ae60',
  },
  availabilityButtonUnavailable: {
    borderColor: '#e74c3c',
    backgroundColor: '#e74c3c',
  },
  availabilityButtonPending: {
    borderColor: '#f39c12',
    backgroundColor: '#f39c12',
  },
  availabilityButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2d3436',
  },
  availabilityButtonTextActive: {
    color: '#fff',
  },
  availabilityDisplay: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  availabilityBadgeAvailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#d4edda',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  availabilityBadgeTextAvailable: {
    fontSize: 13,
    fontWeight: '600',
    color: '#27ae60',
  },
  availabilityBadgeUnavailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#f8d7da',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  availabilityBadgeTextUnavailable: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e74c3c',
  },
  availabilityBadgePending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#fff3cd',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  availabilityBadgeTextPending: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f39c12',
  },
});

