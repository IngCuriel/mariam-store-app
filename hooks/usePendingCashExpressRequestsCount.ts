import { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { AppState, AppStateStatus } from 'react-native';
import { getCashExpressRequests, CashExpressRequest } from '@/services/cashExpressApi';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Hook personalizado para obtener el conteo de solicitudes de Efectivo Express pendientes
 * Cuenta solicitudes con estado PENDIENTE o EN_ESPERA_CONFIRMACION
 * Útil para mostrar badges y notificaciones a administradores
 */
export function usePendingCashExpressRequestsCount() {
  const { isAdmin } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  const loadPendingCount = useCallback(async () => {
    if (!isAdmin) {
      setPendingCount(0);
      return;
    }

    try {
      setLoading(true);
      const requests = await getCashExpressRequests();
      // Contar solicitudes pendientes o en espera de confirmación
      const pendingRequests = requests.filter(
        req => req.status === 'PENDIENTE' || req.status === 'EN_ESPERA_CONFIRMACION'
      );
      setPendingCount(pendingRequests.length);
      setLastCheck(new Date());
    } catch (error) {
      console.error('Error cargando conteo de solicitudes pendientes:', error);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Cargar cuando la pantalla recibe foco
  useFocusEffect(
    useCallback(() => {
      if (isAdmin) {
        loadPendingCount();
      }
    }, [isAdmin, loadPendingCount])
  );

  // Polling inteligente: verificar cada 30 segundos cuando la app está activa
  useEffect(() => {
    if (!isAdmin) return;

    // Cargar inmediatamente
    loadPendingCount();

    // Configurar polling cada 30 segundos
    const intervalId = setInterval(() => {
      // Solo hacer polling si la app está activa
      if (AppState.currentState === 'active') {
        loadPendingCount();
      }
    }, 30000); // 30 segundos

    // Listener para cuando la app vuelve a estar activa
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // Recargar inmediatamente cuando la app vuelve a estar activa
        loadPendingCount();
      }
    });

    return () => {
      clearInterval(intervalId);
      subscription.remove();
    };
  }, [isAdmin, loadPendingCount]);

  return {
    pendingCount,
    loading,
    lastCheck,
    refresh: loadPendingCount,
  };
}

