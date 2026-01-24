import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile } from '@/services/authApi';
import { User } from '@/services/authApi';

export default function PerfilScreen() {
  const router = useRouter();
  const { user: contextUser, token, logout, isAdmin } = useAuth();
  const [user, setUser] = useState<User | null>(contextUser);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    if (!token) return;
    
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        // En web, usar el usuario del contexto
        setUser(contextUser);
      } else {
        // En móvil, obtener perfil actualizado del servidor
        const profile = await getProfile(token);
        setUser(profile);
      }
    } catch (error) {
      console.error('Error cargando perfil:', error);
      Alert.alert('Error', 'No se pudo cargar el perfil');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro de que deseas cerrar sesión?',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Cerrar Sesión',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(tabs)/');
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return 'Fecha no disponible';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0984e3" />
        <Text style={styles.loadingText}>Cargando perfil...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.errorContainer}>
        <IconSymbol name="exclamationmark.triangle.fill" size={48} color="#e74c3c" />
        <Text style={styles.errorText}>No se pudo cargar el perfil</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadProfile}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Header con Avatar */}
      <View style={styles.header}>
        <View style={[styles.avatarContainer, isAdmin && styles.avatarContainerAdmin]}>
          <IconSymbol
            name={isAdmin ? "gearshape.fill" : "person.fill"}
            size={64}
            color="#fff"
          />
        </View>
        <Text style={styles.userName}>{user.name}</Text>
        <View style={[styles.roleBadge, isAdmin && styles.roleBadgeAdmin]}>
          <IconSymbol
            name={isAdmin ? "gearshape.fill" : "person.fill"}
            size={14}
            color="#fff"
          />
          <Text style={styles.roleText}>
            {user.role === 'ADMIN' ? 'Administrador' : 'Cliente'}
          </Text>
        </View>
      </View>

      {/* Información Personal */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <IconSymbol name="person.fill" size={20} color="#0984e3" />
          <Text style={styles.sectionTitle}>Información Personal</Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoLabelContainer}>
              <IconSymbol name="envelope.fill" size={18} color="#636e72" />
              <Text style={styles.infoLabel}>Correo Electrónico</Text>
            </View>
            <Text style={styles.infoValue}>{user.email}</Text>
          </View>

          {user.phone && (
            <View style={[styles.infoRow, styles.infoRowBorder]}>
              <View style={styles.infoLabelContainer}>
                <IconSymbol name="phone.fill" size={18} color="#636e72" />
                <Text style={styles.infoLabel}>Teléfono</Text>
              </View>
              <Text style={styles.infoValue}>{user.phone}</Text>
            </View>
          )}

          <View style={[styles.infoRow, styles.infoRowBorder]}>
            <View style={styles.infoLabelContainer}>
              <IconSymbol name="calendar" size={18} color="#636e72" />
              <Text style={styles.infoLabel}>Fecha de Registro</Text>
            </View>
            <Text style={styles.infoValue}>{formatDate(user.createdAt)}</Text>
          </View>
        </View>
      </View>

      {/* Información de Cuenta */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <IconSymbol name="info.circle.fill" size={20} color="#0984e3" />
          <Text style={styles.sectionTitle}>Información de Cuenta</Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={styles.infoLabelContainer}>
              <IconSymbol name="number.circle.fill" size={18} color="#636e72" />
              <Text style={styles.infoLabel}>ID de Usuario</Text>
            </View>
            <Text style={styles.infoValue}>#{user.id}</Text>
          </View>

          <View style={[styles.infoRow, styles.infoRowBorder]}>
            <View style={styles.infoLabelContainer}>
              <IconSymbol name="lock.fill" size={18} color="#636e72" />
              <Text style={styles.infoLabel}>Estado</Text>
            </View>
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>Activo</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Enlaces Legales */}
      <View style={styles.legalSection}>
        <TouchableOpacity
          style={styles.legalLink}
          onPress={() => router.push('/(tabs)/terminos-condiciones')}
          activeOpacity={0.7}
        >
          <IconSymbol name="doc.text.fill" size={18} color="#0984e3" />
          <Text style={styles.legalLinkText}>Términos y Condiciones</Text>
          <IconSymbol name="chevron.right" size={18} color="#95a5a6" />
        </TouchableOpacity>
      </View>

      {/* Botón de Cerrar Sesión */}
      <View style={styles.logoutSection}>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <IconSymbol name="arrow.right.square.fill" size={22} color="#fff" />
          <Text style={styles.logoutButtonText}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </View>

      {/* Espacio al final */}
      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  contentContainer: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#636e72',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 20,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#636e72',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#0984e3',
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#fff',
    paddingTop: 60,
    paddingBottom: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  avatarContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#0984e3',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#0984e3',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  avatarContainerAdmin: {
    backgroundColor: '#e74c3c',
    shadowColor: '#e74c3c',
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 12,
    textAlign: 'center',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0984e3',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  roleBadgeAdmin: {
    backgroundColor: '#e74c3c',
  },
  roleText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2d3436',
  },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  infoLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2ecc71',
  },
  statusText: {
    fontSize: 14,
    color: '#2ecc71',
    fontWeight: '600',
  },
  legalSection: {
    marginTop: 32,
    paddingHorizontal: 20,
  },
  legalLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  legalLinkText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#2d3436',
  },
  logoutSection: {
    marginTop: 16,
    paddingHorizontal: 20,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e74c3c',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 10,
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  bottomSpacer: {
    height: 20,
  },
});

