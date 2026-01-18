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
import { getCashExpressRequestById, CashExpressRequest } from '@/services/cashExpressApi';
import api from '@/app/api/api';

const STATUS_COLORS: Record<string, string> = {
  PENDIENTE: '#f39c12',
  REBOTADO: '#e74c3c',
  DEPOSITO_VALIDADO: '#3498db',
  ENTREGADO: '#2ecc71',
  CANCELADO: '#e74c3c',
};

const STATUS_LABELS: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  REBOTADO: 'Rebotada',
  DEPOSITO_VALIDADO: 'Depósito Validado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

const STATUS_ICONS: Record<string, string> = {
  PENDIENTE: 'clock.fill',
  REBOTADO: 'xmark.circle.fill',
  DEPOSITO_VALIDADO: 'checkmark.circle.fill',
  ENTREGADO: 'checkmark.seal.fill',
  CANCELADO: 'xmark.circle.fill',
};

const NEXT_STATUS: Record<string, string | null> = {
  PENDIENTE: 'DEPOSITO_VALIDADO',
  REBOTADO: 'DEPOSITO_VALIDADO',
  DEPOSITO_VALIDADO: 'ENTREGADO',
  ENTREGADO: null,
  CANCELADO: null,
};

export default function AdminCashExpressDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<CashExpressRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadRequest = async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      const requestData = await getCashExpressRequestById(id);
      setRequest(requestData);
    } catch (error: any) {
      console.error('Error cargando solicitud:', error);
      if (error.response?.status === 404) {
        // Solicitud no encontrada
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadRequest();
  }, [id]);

  const onRefresh = () => {
    setRefreshing(true);
    loadRequest();
  };

  const updateStatus = async (newStatus: string) => {
    if (!id || !request) return;

    try {
      setUpdating(true);
      await api.patch(`/cash-express/${id}/status`, { status: newStatus });
      await loadRequest();
      Alert.alert('✅ Éxito', `Estado actualizado a "${STATUS_LABELS[newStatus]}"`);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'No se pudo actualizar el estado');
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = () => {
    if (!request) return;

    const nextStatus = NEXT_STATUS[request.status];
    if (!nextStatus) {
      Alert.alert('Info', 'Esta solicitud ya está en su estado final');
      return;
    }

    Alert.alert(
      'Actualizar Estado',
      `¿Cambiar el estado de "${STATUS_LABELS[request.status]}" a "${STATUS_LABELS[nextStatus]}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: () => updateStatus(nextStatus),
        },
      ]
    );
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
          <Text style={styles.headerTitle}>Detalle de Solicitud</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
          <Text style={styles.loadingText}>Cargando solicitud...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!request) {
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
          <Text style={styles.headerTitle}>Detalle de Solicitud</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <IconSymbol name="exclamationmark.triangle.fill" size={64} color="#e74c3c" />
          <Text style={styles.errorTitle}>Solicitud no encontrada</Text>
          <Text style={styles.errorText}>
            La solicitud que buscas no existe o no tienes permiso para verla.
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

  const nextStatus = NEXT_STATUS[request.status];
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
        <Text style={styles.headerTitle}>Detalle de Solicitud</Text>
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
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[request.status] + '20' }]}>
            <IconSymbol
              name={STATUS_ICONS[request.status] as any}
              size={24}
              color={STATUS_COLORS[request.status]}
            />
            <Text style={[styles.statusText, { color: STATUS_COLORS[request.status] }]}>
              {STATUS_LABELS[request.status]}
            </Text>
          </View>
          {request.folio && (
            <Text style={styles.folio}>Folio: {request.folio}</Text>
          )}
        </View>

        {/* Información del Usuario */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información del Usuario</Text>
          <View style={styles.infoRow}>
            <IconSymbol name="person.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{request.user?.name || 'N/A'}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="envelope.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{request.user?.email || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Información de la Solicitud */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información de la Solicitud</Text>
          <View style={styles.infoRow}>
            <IconSymbol name="calendar" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Fecha de creación</Text>
              <Text style={styles.infoValue}>{formatDate(request.createdAt)}</Text>
            </View>
          </View>
          {request.depositValidatedAt && (
            <View style={styles.infoRow}>
              <IconSymbol name="checkmark.circle.fill" size={20} color="#2ecc71" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Depósito validado</Text>
                <Text style={styles.infoValue}>{formatDate(request.depositValidatedAt)}</Text>
              </View>
            </View>
          )}
          {request.deliveredAt && (
            <View style={styles.infoRow}>
              <IconSymbol name="checkmark.seal.fill" size={20} color="#27ae60" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Entregado</Text>
                <Text style={styles.infoValue}>{formatDate(request.deliveredAt)}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Datos del Remitente */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <IconSymbol name="person.fill" size={20} color="#0984e3" />
            <Text style={styles.sectionTitle}>Datos del Remitente</Text>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="person.circle.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{request.senderName}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="phone.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Teléfono</Text>
              <Text style={styles.infoValue}>{request.senderPhone}</Text>
            </View>
          </View>
        </View>

        {/* Datos del Destinatario */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <IconSymbol name="person.2.fill" size={20} color="#0984e3" />
            <Text style={styles.sectionTitle}>Datos del Destinatario</Text>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="person.circle.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{request.recipientName}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="phone.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Teléfono</Text>
              <Text style={styles.infoValue}>{request.recipientPhone}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="heart.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Relación</Text>
              <Text style={styles.infoValue}>{request.relationship}</Text>
            </View>
          </View>
        </View>

        {/* Resumen Financiero */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Resumen del Envío</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Monto a enviar</Text>
            <Text style={styles.summaryValue}>{formatPrice(request.amount)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Comisión</Text>
            <Text style={styles.summaryValue}>{formatPrice(request.commission)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTotalLabel}>Total a depositar</Text>
            <Text style={styles.summaryTotalValue}>
              {formatPrice(request.totalToDeposit)}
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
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
    marginBottom: 8,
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
});

