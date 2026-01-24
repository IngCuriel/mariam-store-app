import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SideMenu } from '@/components/side-menu';
import { useAuth } from '@/contexts/AuthContext';
import { getCashExpressRequests, CashExpressRequest } from '@/services/cashExpressApi';

const STATUS_COLORS: Record<string, string> = {
  PENDIENTE: '#f39c12',
  EN_ESPERA_CONFIRMACION: '#3498db',
  REBOTADO: '#e74c3c',
  DEPOSITO_VALIDADO: '#2ecc71',
  ENTREGADO: '#27ae60',
  CANCELADO: '#95a5a6',
};

const STATUS_LABELS: Record<string, string> = {
  PENDIENTE: 'Pendiente de Depósito',
  EN_ESPERA_CONFIRMACION: 'En Espera de Confirmación',
  REBOTADO: 'Rechazado',
  DEPOSITO_VALIDADO: 'Depósito Validado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

const STATUS_ICONS: Record<string, string> = {
  PENDIENTE: 'clock.fill',
  EN_ESPERA_CONFIRMACION: 'hourglass',
  REBOTADO: 'xmark.circle.fill',
  DEPOSITO_VALIDADO: 'checkmark.circle.fill',
  ENTREGADO: 'checkmark.seal.fill',
  CANCELADO: 'xmark.circle.fill',
};

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'PENDIENTE', label: 'Pendiente de Depósito' },
  { value: 'EN_ESPERA_CONFIRMACION', label: 'En Espera de Confirmación' },
  { value: 'REBOTADO', label: 'Rechazado' },
  { value: 'DEPOSITO_VALIDADO', label: 'Depósito Validado' },
  { value: 'ENTREGADO', label: 'Entregado' },
  { value: 'CANCELADO', label: 'Cancelado' },
];

export default function AdminSolicitudesScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [requests, setRequests] = useState<CashExpressRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [showStatusFilter, setShowStatusFilter] = useState(false);

  const loadRequests = async (status?: string) => {
    try {
      setLoading(true);
      const requestsData = await getCashExpressRequests(status || undefined);
      setRequests(requestsData);
    } catch (error: any) {
      console.error('Error cargando solicitudes:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) {
        loadRequests(selectedStatus);
      }
    }, [isAdmin, selectedStatus])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRequests(selectedStatus);
  };

  const handleStatusFilter = (status: string) => {
    setSelectedStatus(status);
    setShowStatusFilter(false);
    loadRequests(status);
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString('es-MX', {
        timeZone: 'America/Mexico_City',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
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

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContent}>
          <IconSymbol name="lock.fill" size={64} color="#e74c3c" />
          <Text style={styles.title}>Acceso Restringido</Text>
          <Text style={styles.message}>
            Solo los administradores pueden acceder a esta sección
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading && requests.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => setShowMenu(!showMenu)}
            style={styles.menuButton}
          >
            <IconSymbol
              name={showMenu ? "xmark" : "line.3.horizontal"}
              size={24}
              color="#2d3436"
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>⚡ Todas las Solicitudes</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
          <Text style={styles.loadingText}>Cargando solicitudes...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <SideMenu visible={showMenu} onClose={() => setShowMenu(false)} />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setShowMenu(!showMenu)}
          style={styles.menuButton}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        >
          <IconSymbol
            name={showMenu ? "xmark" : "line.3.horizontal"}
            size={24}
            color="#2d3436"
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>⚡ Todas las Solicitudes</Text>
        <TouchableOpacity
          onPress={() => setShowStatusFilter(true)}
          style={styles.filterButton}
        >
          <IconSymbol name="slider.horizontal.3" size={20} color="#333" />
        </TouchableOpacity>
      </View>

      {selectedStatus && (
        <View style={styles.activeFilter}>
          <Text style={styles.activeFilterText}>
            Filtro: {STATUS_LABELS[selectedStatus]}
          </Text>
          <TouchableOpacity onPress={() => handleStatusFilter('')}>
            <IconSymbol name="xmark.circle.fill" size={18} color="#666" />
          </TouchableOpacity>
        </View>
      )}

      {requests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <IconSymbol name="bolt" size={80} color="#bdc3c7" />
          <Text style={styles.emptyTitle}>No hay solicitudes</Text>
          <Text style={styles.emptyText}>
            {selectedStatus
              ? `No se encontraron solicitudes con estado "${STATUS_LABELS[selectedStatus]}"`
              : 'No hay solicitudes registradas'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshing={refreshing}
          onRefresh={onRefresh}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.requestCard}
              onPress={() => router.push(`/(tabs)/admin/solicitudes/${item.id}`)}
              activeOpacity={0.7}
            >
              <View style={styles.requestHeader}>
                <View style={styles.requestHeaderLeft}>
                  <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] + '20' }]}>
                    <IconSymbol
                      name={STATUS_ICONS[item.status] as any}
                      size={16}
                      color={STATUS_COLORS[item.status]}
                    />
                    <Text style={[styles.statusText, { color: STATUS_COLORS[item.status] }]}>
                      {STATUS_LABELS[item.status]}
                    </Text>
                  </View>
                  {item.folio && (
                    <Text style={styles.folio}>Folio: {item.folio}</Text>
                  )}
                </View>
                <View style={styles.amountContainer}>
                  <Text style={styles.amountLabel}>Monto</Text>
                  <Text style={styles.amount}>{formatPrice(item.amount)}</Text>
                </View>
              </View>

              <View style={styles.requestInfo}>
                <View style={styles.infoRow}>
                  <IconSymbol name="person.fill" size={16} color="#636e72" />
                  <Text style={styles.infoLabel}>Usuario:</Text>
                  <Text style={styles.infoText}>
                    {item.user?.name || 'Usuario desconocido'}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <IconSymbol name="envelope.fill" size={16} color="#636e72" />
                  <Text style={styles.infoText}>{item.user?.email || 'N/A'}</Text>
                </View>
                <View style={styles.infoRow}>
                  <IconSymbol name="person.circle.fill" size={16} color="#636e72" />
                  <Text style={styles.infoLabel}>Remitente:</Text>
                  <Text style={styles.infoText}>{item.senderName}</Text>
                </View>
                <View style={styles.infoRow}>
                  <IconSymbol name="person.2.fill" size={16} color="#636e72" />
                  <Text style={styles.infoLabel}>Destinatario:</Text>
                  <Text style={styles.infoText}>{item.recipientName}</Text>
                </View>
                <View style={styles.infoRow}>
                  <IconSymbol name="calendar" size={16} color="#636e72" />
                  <Text style={styles.infoText}>{formatDate(item.createdAt)}</Text>
                </View>
              </View>

              <View style={styles.summaryBox}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total a depositar:</Text>
                  <Text style={styles.summaryTotalValue}>{formatPrice(item.totalToDeposit)}</Text>
                </View>
              </View>

              <View style={styles.viewDetails}>
                <Text style={styles.viewDetailsText}>Ver detalles</Text>
                <IconSymbol name="chevron.right" size={16} color="#0984e3" />
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Modal de Filtro por Status */}
      <Modal
        visible={showStatusFilter}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowStatusFilter(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtrar por Estado</Text>
              <TouchableOpacity onPress={() => setShowStatusFilter(false)}>
                <IconSymbol name="xmark.circle.fill" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScrollContent}>
              {STATUS_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.statusOption,
                    selectedStatus === option.value && styles.statusOptionActive,
                  ]}
                  onPress={() => handleStatusFilter(option.value)}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      selectedStatus === option.value && styles.statusOptionTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {selectedStatus === option.value && (
                    <IconSymbol name="checkmark.circle.fill" size={20} color="#0984e3" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  menuButton: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f8f9fa',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
    flex: 1,
    textAlign: 'center',
  },
  filterButton: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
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
  activeFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#e8f4f8',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  activeFilterText: {
    fontSize: 14,
    color: '#0984e3',
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  requestCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  requestHeaderLeft: {
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginBottom: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  folio: {
    fontSize: 12,
    color: '#636e72',
    fontWeight: '500',
  },
  amountContainer: {
    alignItems: 'flex-end',
  },
  amountLabel: {
    fontSize: 11,
    color: '#636e72',
    marginBottom: 4,
  },
  amount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  requestInfo: {
    gap: 8,
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  infoLabel: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '600',
  },
  infoText: {
    fontSize: 14,
    color: '#2d3436',
  },
  summaryBox: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#636e72',
  },
  summaryTotalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  viewDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  viewDetailsText: {
    fontSize: 14,
    color: '#0984e3',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3436',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#636e72',
    textAlign: 'center',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3436',
    marginTop: 16,
    marginBottom: 8,
  },
  message: {
    fontSize: 16,
    color: '#636e72',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    width: '85%',
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalScrollContent: {
    maxHeight: 400,
  },
  statusOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  statusOptionActive: {
    backgroundColor: '#f0f7ff',
  },
  statusOptionText: {
    fontSize: 16,
    color: '#333',
  },
  statusOptionTextActive: {
    color: '#0984e3',
    fontWeight: '600',
  },
});

