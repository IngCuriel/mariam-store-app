import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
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

export default function MisSolicitudesScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [requests, setRequests] = useState<CashExpressRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRequests = async () => {
    try {
      setLoading(true);
      const requestsData = await getCashExpressRequests();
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
      if (isAuthenticated) {
        loadRequests();
      }
    }, [isAuthenticated])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRequests();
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

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContent}>
          <IconSymbol name="lock.fill" size={64} color="#0984e3" />
          <Text style={styles.title}>Inicio de sesión requerido</Text>
          <Text style={styles.message}>
            Necesitas iniciar sesión para ver tus solicitudes
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => router.push('/(auth)/login')}
          >
            <Text style={styles.loginButtonText}>Iniciar Sesión</Text>
          </TouchableOpacity>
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
          <Text style={styles.headerTitle}>⚡ Mis Solicitudes</Text>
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
        <Text style={styles.headerTitle}>⚡ Mis Solicitudes</Text>
        <View style={{ width: 40 }} />
      </View>

      {requests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <IconSymbol name="bolt" size={80} color="#bdc3c7" />
          <Text style={styles.emptyTitle}>No tienes solicitudes aún</Text>
          <Text style={styles.emptyText}>
            Tus solicitudes de Efectivo Express aparecerán aquí
          </Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => router.push('/(tabs)/efectivo-express')}
          >
            <Text style={styles.createButtonText}>Crear Solicitud</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshing={refreshing}
          onRefresh={onRefresh}
          renderItem={({ item }) => {
            const isHighlighted = item.status === 'DEPOSITO_VALIDADO' || item.status === 'ENTREGADO';
            const isValidated = item.status === 'DEPOSITO_VALIDADO';
            
            return (
              <TouchableOpacity
                style={[
                  styles.requestCard,
                  isHighlighted && styles.requestCardHighlighted,
                  isValidated && styles.requestCardValidated,
                ]}
                onPress={() => router.push(`/(tabs)/mis-solicitudes/${item.id}`)}
                activeOpacity={0.7}
              >
                {/* Badge destacado para estados importantes */}
                {isHighlighted && (
                  <View style={[
                    styles.highlightBadge,
                    isValidated && styles.validatedBadge,
                    item.status === 'ENTREGADO' && styles.deliveredBadge,
                  ]}>
                    <IconSymbol
                      name={isValidated ? "checkmark.circle.fill" : "checkmark.seal.fill"}
                      size={18}
                      color="#fff"
                    />
                    <Text style={styles.highlightBadgeText}>
                      {isValidated ? "¡Listo para Recoger!" : "Entregado"}
                    </Text>
                  </View>
                )}

                <View style={styles.requestHeader}>
                  <View style={styles.requestHeaderLeft}>
                    {/* Solo mostrar badge de estado normal si NO está destacado */}
                    {!isHighlighted && (
                      <View style={[
                        styles.statusBadge,
                        { backgroundColor: STATUS_COLORS[item.status] + '20' },
                      ]}>
                        <IconSymbol
                          name={STATUS_ICONS[item.status] as any}
                          size={16}
                          color={STATUS_COLORS[item.status]}
                        />
                        <Text style={[
                          styles.statusText,
                          { color: STATUS_COLORS[item.status] },
                        ]}>
                          {STATUS_LABELS[item.status]}
                        </Text>
                      </View>
                    )}
                    {item.folio && (
                      <Text style={styles.folio}>Folio: {item.folio}</Text>
                    )}
                  </View>
                  <View style={styles.amountContainer}>
                    <Text style={styles.amountLabel}>Monto a enviar</Text>
                    <Text style={styles.amount}>{formatPrice(item.amount)}</Text>
                  </View>
                </View>

                {/* Mensaje especial para estado validado */}
                {isValidated && item.availableFrom && (
                  <View style={styles.validatedMessage}>
                    <IconSymbol name="bell.fill" size={18} color="#f39c12" />
                    <View style={styles.validatedMessageContent}>
                      <Text style={styles.validatedMessageTitle}>
                        ⚠️ Informa al destinatario
                      </Text>
                      <Text style={styles.validatedMessageText}>
                        Disponible desde: {formatDate(item.availableFrom)}
                      </Text>
                      <Text style={styles.validatedMessageSubtext}>
                        El destinatario puede pasar a recoger el dinero en la fecha y hora indicada
                      </Text>
                    </View>
                  </View>
                )}

                <View style={styles.requestInfo}>
                  <View style={styles.summaryBox}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Comisión:</Text>
                      <Text style={styles.summaryValue}>{formatPrice(item.commission)}</Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryTotalLabel}>Total a depositar:</Text>
                      <Text style={styles.summaryTotalValue}>{formatPrice(item.totalToDeposit)}</Text>
                    </View>
                  </View>

                  <View style={styles.infoRow}>
                    <IconSymbol name="calendar" size={16} color="#636e72" />
                    <Text style={styles.infoText}>{formatDate(item.createdAt)}</Text>
                  </View>
                </View>

                <View style={styles.viewDetails}>
                  <Text style={styles.viewDetailsText}>Ver detalles</Text>
                  <IconSymbol name="chevron.right" size={16} color="#0984e3" />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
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
  requestCardHighlighted: {
    borderWidth: 2,
    borderColor: '#2ecc71',
    shadowColor: '#2ecc71',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  requestCardValidated: {
    borderColor: '#2ecc71',
    backgroundColor: '#f0fdf4',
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
  statusBadgeHighlighted: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusTextHighlighted: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  highlightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    marginBottom: 12,
  },
  validatedBadge: {
    backgroundColor: '#2ecc71',
  },
  deliveredBadge: {
    backgroundColor: '#27ae60',
  },
  highlightBadgeText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#fff',
  },
  validatedMessage: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff3cd',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    gap: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#f39c12',
  },
  validatedMessageContent: {
    flex: 1,
  },
  validatedMessageTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#856404',
    marginBottom: 4,
  },
  validatedMessageText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2ecc71',
    marginBottom: 4,
  },
  validatedMessageSubtext: {
    fontSize: 12,
    color: '#856404',
    lineHeight: 16,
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
    gap: 12,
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
    marginTop: 8,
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
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 8,
  },
  summaryTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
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
    marginBottom: 24,
  },
  createButton: {
    backgroundColor: '#0984e3',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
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
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: '#0984e3',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
});

