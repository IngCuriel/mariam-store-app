import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions, PanResponder } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/AuthContext';

interface SideMenuProps {
  readonly visible: boolean;
  readonly onClose: () => void;
}

const { width } = Dimensions.get('window');
const MENU_WIDTH = width * 0.75;
const SWIPE_THRESHOLD = 50; // Píxeles necesarios para cerrar/abrir

export function SideMenu({ visible, onClose }: SideMenuProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isAdmin, user, logout, loading: authLoading } = useAuth();
  const slideAnim = React.useRef(new Animated.Value(-MENU_WIDTH)).current;
  const closeTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => visible,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Solo responder a gestos horizontales desde el borde izquierdo o dentro del menú
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderMove: (_, gestureState) => {
        if (visible) {
          // Permitir arrastrar el menú cuando está abierto
          const newValue = Math.max(-MENU_WIDTH, Math.min(0, gestureState.dx));
          slideAnim.setValue(newValue);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (visible) {
          // Si se arrastra más del 30% del ancho del menú hacia la izquierda, cerrar
          if (gestureState.dx < -MENU_WIDTH * 0.3 || gestureState.dx < -SWIPE_THRESHOLD) {
            Animated.timing(slideAnim, {
              toValue: -MENU_WIDTH,
              duration: 250,
              useNativeDriver: true,
            }).start(() => onClose());
          } else {
            // Volver a la posición abierta
            Animated.spring(slideAnim, {
              toValue: 0,
              useNativeDriver: true,
              tension: 50,
              friction: 8,
            }).start();
          }
        }
      },
    })
  ).current;

  React.useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: visible ? 0 : -MENU_WIDTH,
      useNativeDriver: true,
      tension: 50,
      friction: 8,
    }).start();
  }, [visible]);

  // Calcular items del menú basado en el estado de autenticación
  const menuItems = React.useMemo(() => {
    const userItems = [
      {
        id: 'tienda',
        title: 'Tienda',
        icon: 'bag.fill',
        route: '/(tabs)/',
        isActive: pathname === '/(tabs)/' || pathname === '/(tabs)',
        visible: true,
      },
      {
        id: 'efectivo-express',
        title: 'Efectivo Express',
        icon: 'bolt.fill',
        route: '/(tabs)/efectivo-express',
        isActive: pathname?.includes('/efectivo-express'),
        visible: true,
      },
      {
        id: 'mis-pedidos',
        title: 'Mis Pedidos',
        icon: 'bag.fill',
        route: '/(tabs)/mis-pedidos',
        isActive: pathname?.includes('/mis-pedidos') && !pathname?.includes('/admin'),
        visible: isAuthenticated,
      },
      {
        id: 'mis-solicitudes',
        title: 'Mis Solicitudes',
        icon: 'doc.text.fill',
        route: '/(tabs)/mis-solicitudes',
        isActive: pathname?.includes('/mis-solicitudes') && !pathname?.includes('/admin'),
        visible: isAuthenticated,
      },
    ];

    const adminItems = [
      {
        id: 'ventas',
        title: 'Ventas',
        icon: 'doc.text.fill',
        route: '/(tabs)/sales',
        isActive: pathname?.includes('/sales') && !pathname?.includes('/stats') && !pathname?.includes('/admin'),
        visible: isAdmin,
      },
      {
        id: 'estadisticas',
        title: 'Estadísticas',
        icon: 'chart.bar.fill',
        route: '/(tabs)/sales/stats',
        isActive: pathname?.includes('/stats') && !pathname?.includes('/admin'),
        visible: isAdmin,
      },
      {
        id: 'admin-pedidos',
        title: 'Todos los Pedidos',
        icon: 'shippingbox.fill',
        route: '/(tabs)/admin/pedidos',
        isActive: pathname?.includes('/admin/pedidos'),
        visible: isAdmin,
      },
      {
        id: 'admin-solicitudes',
        title: 'Todas las Solicitudes',
        icon: 'bolt.circle.fill',
        route: '/(tabs)/admin/solicitudes',
        isActive: pathname?.includes('/admin/solicitudes'),
        visible: isAdmin,
      },
    ];
    
    return {
      userItems: userItems.filter(item => item.visible),
      adminItems: adminItems.filter(item => item.visible),
    };
  }, [isAuthenticated, isAdmin, pathname]);

  const handleNavigate = (route: string) => {
    router.push(route as any);
    // Pequeño delay antes de cerrar para mejor UX
    setTimeout(() => {
      onClose();
    }, 200);
  };

  if (!visible) return null;

  return (
    <>
      {/* Overlay - con delay para evitar cierre accidental */}
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={() => {
          // Limpiar timeout anterior si existe
          if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
          }
          // Delay pequeño para evitar cierre accidental al tocar rápidamente
          closeTimeoutRef.current = setTimeout(() => {
            onClose();
            closeTimeoutRef.current = null;
          }, 200);
        }}
      />
      
      {/* Menu con gestos */}
      <Animated.View
        style={[
          styles.menu,
          {
            transform: [{ translateX: slideAnim }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <View style={styles.menuHeader}>
          {isAuthenticated && user ? (
            <View style={styles.userHeaderContent}>
              <View style={styles.userAvatar}>
                <IconSymbol name="person.fill" size={24} color="#0984e3" />
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{user.name}</Text>
                <Text style={styles.userEmail}>{user.email}</Text>
                <View style={styles.userRoleBadge}>
                  <Text style={styles.userRoleText}>
                    {user.role === 'ADMIN' ? '👑 Administrador' : '👤 Cliente'}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.menuHeaderContent}>
              <View style={styles.logoContainer}>
                <IconSymbol name="bag.fill" size={32} color="#0984e3" />
              </View>
              <Text style={styles.menuTitle}>Mariam Store</Text>
              <Text style={styles.menuSubtitle}>Sistema de Gestión</Text>
            </View>
          )}
          <TouchableOpacity 
            onPress={onClose} 
            style={styles.closeButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <IconSymbol name="xmark.circle.fill" size={28} color="#666" />
          </TouchableOpacity>
        </View>

        <View style={styles.menuItems}>
          {!authLoading && (
            <>
              {/* Sección de Usuario */}
              {menuItems.userItems.length > 0 && (
                <View style={styles.menuSection}>
                  <Text style={styles.sectionLabel}>Usuario</Text>
                  {menuItems.userItems.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.menuItem,
                        item.isActive && styles.menuItemActive,
                      ]}
                      onPress={() => handleNavigate(item.route)}
                    >
                      <View style={styles.menuItemContent}>
                        <IconSymbol
                          name={item.icon as any}
                          size={24}
                          color={item.isActive ? '#0984e3' : '#666'}
                        />
                        <Text
                          style={[
                            styles.menuItemText,
                            item.isActive && styles.menuItemTextActive,
                          ]}
                        >
                          {item.title}
                        </Text>
                      </View>
                      {item.isActive && <View style={styles.activeIndicator} />}
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Sección de Administrador */}
              {isAdmin && menuItems.adminItems.length > 0 && (
                <View style={styles.menuSection}>
                  <Text style={styles.sectionLabel}>Administración</Text>
                  {menuItems.adminItems.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.menuItem,
                        item.isActive && styles.menuItemActive,
                      ]}
                      onPress={() => handleNavigate(item.route)}
                    >
                      <View style={styles.menuItemContent}>
                        <IconSymbol
                          name={item.icon as any}
                          size={24}
                          color={item.isActive ? '#0984e3' : '#666'}
                        />
                        <Text
                          style={[
                            styles.menuItemText,
                            item.isActive && styles.menuItemTextActive,
                          ]}
                        >
                          {item.title}
                        </Text>
                      </View>
                      {item.isActive && <View style={styles.activeIndicator} />}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )}
          {authLoading && (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Cargando...</Text>
            </View>
          )}
        </View>

        <View style={styles.menuFooter}>
          {isAuthenticated ? (
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={async () => {
                await logout();
                onClose();
                router.replace('/(tabs)/' as any);
              }}
            >
              <IconSymbol name="arrow.right.square.fill" size={20} color="#e74c3c" />
              <Text style={styles.logoutText}>Cerrar Sesión</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.loginButton}
              onPress={() => {
                onClose();
                router.push('/(auth)/login');
              }}
            >
              <IconSymbol name="person.fill" size={20} color="#0984e3" />
              <Text style={styles.loginText}>Iniciar Sesión</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.menuFooterText}>Versión 1.0.0</Text>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 998,
  },
  menu: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: MENU_WIDTH,
    backgroundColor: '#fff',
    zIndex: 999,
    shadowColor: '#000',
    shadowOffset: {
      width: 2,
      height: 0,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
  },
  menuHeader: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  menuHeaderContent: {
    flex: 1,
    alignItems: 'center',
  },
  logoContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e8f4f8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  menuTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  menuSubtitle: {
    fontSize: 14,
    color: '#636e72',
  },
  userHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e8f4f8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 13,
    color: '#636e72',
    marginBottom: 6,
  },
  userRoleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#0984e3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  userRoleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#f1f3f5',
  },
  menuItems: {
    flex: 1,
    paddingTop: 8,
  },
  menuItem: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
  },
  menuItemActive: {
    backgroundColor: '#f0f7ff',
  },
  menuItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 16,
  },
  menuItemText: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '500',
  },
  menuItemTextActive: {
    color: '#0984e3',
    fontWeight: '600',
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: '#0984e3',
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  menuFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  footerInfo: {
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#95a5a6',
    textAlign: 'center',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fee',
    marginBottom: 12,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e74c3c',
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#e8f4f8',
    marginBottom: 12,
  },
  loginText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0984e3',
  },
  menuFooterText: {
    fontSize: 12,
    color: '#95a5a6',
    textAlign: 'center',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#636e72',
  },
});

