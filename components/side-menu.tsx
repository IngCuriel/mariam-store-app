import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Dimensions, PanResponder, ScrollView, Image } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/AuthContext';
import { usePendingOrdersCount } from '@/hooks/usePendingOrdersCount';
import { usePendingCashExpressRequestsCount } from '@/hooks/usePendingCashExpressRequestsCount';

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
  const { isAuthenticated, isAdmin, user, loading: authLoading } = useAuth();
  const { pendingCount: pendingOrdersCount } = usePendingOrdersCount();
  const { pendingCount: pendingRequestsCount } = usePendingCashExpressRequestsCount();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Calcular items del menú basado en el estado de autenticación
  const menuItems = React.useMemo(() => {
    const mainItems = [
      {
        id: 'tienda',
        title: 'Tienda',
        subtitle: 'Ver productos disponibles',
        icon: 'bag.fill',
        route: '/(tabs)/',
        isActive: pathname === '/(tabs)/' || pathname === '/(tabs)',
        visible: true,
        color: '#0984e3',
      },
      {
        id: 'efectivo-express',
        title: 'Efectivo Express',
        subtitle: 'Envío de efectivo rápido',
        icon: 'bolt.fill',
        route: '/(tabs)/efectivo-express',
        isActive: pathname?.includes('/efectivo-express'),
        visible: true,
        color: '#f39c12',
      },
    ];

    const userItems = [
      /*{
        id: 'perfil',
        title: 'Mi Perfil',
        subtitle: 'Ver y editar mi información',
        icon: 'person.circle.fill',
        route: '/(tabs)/perfil',
        isActive: pathname?.includes('/perfil'),
        visible: isAuthenticated,
        color: '#0984e3',
      },
      */
      {
        id: 'mis-pedidos',
        title: 'Mis Pedidos',
        subtitle: 'Historial de compras',
        icon: 'shippingbox.fill',
        route: '/(tabs)/mis-pedidos',
        isActive: pathname?.includes('/mis-pedidos') && !pathname?.includes('/admin'),
        visible: isAuthenticated,
        color: '#2ecc71',
      },
      {
        id: 'mis-solicitudes',
        title: 'Mis Solicitudes',
        subtitle: 'Estado de envíos',
        icon: 'doc.text.fill',
        route: '/(tabs)/mis-solicitudes',
        isActive: pathname?.includes('/mis-solicitudes') && !pathname?.includes('/admin'),
        visible: isAuthenticated,
        color: '#3498db',
      },
    ];

    const adminItems = [
      {
        id: 'ventas',
        title: 'Ventas',
        subtitle: 'Registro de ventas',
        icon: 'dollarsign.circle.fill',
        route: '/(tabs)/sales',
        isActive: pathname?.includes('/sales') && !pathname?.includes('/stats') && !pathname?.includes('/admin'),
        visible: isAdmin,
        color: '#27ae60',
      },
      {
        id: 'estadisticas',
        title: 'Estadísticas',
        subtitle: 'Análisis y reportes',
        icon: 'chart.bar.fill',
        route: '/(tabs)/sales/stats',
        isActive: pathname?.includes('/stats') && !pathname?.includes('/admin'),
        visible: isAdmin,
        color: '#9b59b6',
      },
      {
        id: 'admin-pedidos',
        title: 'Todos los Pedidos',
        subtitle: 'Gestionar pedidos',
        icon: 'shippingbox.fill',
        route: '/(tabs)/admin/pedidos',
        isActive: pathname?.includes('/admin/pedidos'),
        visible: isAdmin,
        color: '#e67e22',
      },
      {
        id: 'admin-solicitudes',
        title: 'Todas las Solicitudes',
        subtitle: 'Gestionar envíos',
        icon: 'bolt.circle.fill',
        route: '/(tabs)/admin/solicitudes',
        isActive: pathname?.includes('/admin/solicitudes'),
        visible: isAdmin,
        color: '#e74c3c',
      },
      {
        id: 'config-efectivo-express',
        title: 'Config. Efectivo Express',
        subtitle: 'Configurar días y horarios',
        icon: 'gearshape.fill',
        route: '/(tabs)/admin/config-efectivo-express',
        isActive: pathname?.includes('/admin/config-efectivo-express'),
        visible: isAdmin,
        color: '#0984e3',
      },
      {
        id: 'config-categorias',
        title: 'Config. Categorías',
        subtitle: 'Gestionar visibilidad',
        icon: 'rectangle.3.group',
        route: '/(tabs)/admin/config-categorias',
        isActive: pathname?.includes('/admin/config-categorias'),
        visible: isAdmin,
        color: '#9b59b6',
      },
      {
        id: 'config-productos',
        title: 'Config. Productos',
        subtitle: 'Imágenes y visibilidad',
        icon: 'photo.on.rectangle',
        route: '/(tabs)/admin/config-productos',
        isActive: pathname?.includes('/admin/config-productos'),
        visible: isAdmin,
        color: '#16a085',
      },
    ];
    
    return {
      mainItems: mainItems.filter(item => item.visible),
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
            <View style={styles.userHeaderContainer}>
              <TouchableOpacity
                style={styles.userHeaderButton}
                onPress={() => {
                  handleNavigate('/(tabs)/perfil');
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.userAvatarSmall, isAdmin && styles.userAvatarSmallAdmin]}>
                  <IconSymbol 
                    name={isAdmin ? "gearshape.fill" : "person.fill"} 
                    size={20} 
                    color="#fff" 
                  />
                </View>
                <Text style={styles.userNameHeader} numberOfLines={1}>
                  {user.name}
                </Text>
                <IconSymbol name="chevron.right" size={16} color="#95a5a6" />
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={onClose} 
                style={styles.closeButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#95a5a6" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.menuHeaderContent}>
              <View style={styles.logoContainer}>
                <Image 
                  source={require('@/assets/images/icon.png')} 
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.menuTitle}>Mini Super Curiel</Text>
              <Text style={styles.menuSubtitle}>Mi tienda digital</Text>
              <TouchableOpacity 
                onPress={onClose} 
                style={styles.closeButtonHeader}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        <ScrollView 
          style={styles.menuItems}
          contentContainerStyle={styles.menuItemsContent}
          showsVerticalScrollIndicator={false}
        >
          {!authLoading && (
            <>
              {/* Sección Principal */}
              {menuItems.mainItems.length > 0 && (
                <View style={styles.menuSection}>
                  {menuItems.mainItems.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.menuCard,
                        item.isActive && styles.menuCardActive,
                      ]}
                      onPress={() => handleNavigate(item.route)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.menuCardIconContainer, { backgroundColor: item.color + '15' }]}>
                        <IconSymbol
                          name={item.icon as any}
                          size={28}
                          color={item.color}
                        />
                      </View>
                      <View style={styles.menuCardContent}>
                        <Text style={[
                          styles.menuCardTitle,
                          item.isActive && styles.menuCardTitleActive,
                        ]}>
                          {item.title}
                        </Text>
                        <Text style={styles.menuCardSubtitle}>
                          {item.subtitle}
                        </Text>
                      </View>
                      <IconSymbol
                        name="chevron.right"
                        size={20}
                        color={item.isActive ? item.color : '#95a5a6'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Sección de Usuario */}
              {menuItems.userItems.length > 0 && (
                <View style={styles.menuSection}>
                  <Text style={styles.sectionLabel}>Mi Cuenta</Text>
                  {menuItems.userItems.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.menuCard,
                        item.isActive && styles.menuCardActive,
                      ]}
                      onPress={() => handleNavigate(item.route)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.menuCardIconContainer, { backgroundColor: item.color + '15' }]}>
                        <IconSymbol
                          name={item.icon as any}
                          size={24}
                          color={item.color}
                        />
                      </View>
                      <View style={styles.menuCardContent}>
                        <Text style={[
                          styles.menuCardTitle,
                          item.isActive && styles.menuCardTitleActive,
                        ]}>
                          {item.title}
                        </Text>
                        <Text style={styles.menuCardSubtitle}>
                          {item.subtitle}
                        </Text>
                      </View>
                      <IconSymbol
                        name="chevron.right"
                        size={20}
                        color={item.isActive ? item.color : '#95a5a6'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Sección de Administrador */}
              {isAdmin && menuItems.adminItems.length > 0 && (
                <View style={styles.menuSection}>
                  <View style={styles.sectionHeader}>
                    <IconSymbol name="gearshape.fill" size={18} color="#636e72" />
                    <Text style={styles.sectionLabel}>Administración</Text>
                  </View>
                  {menuItems.adminItems.map((item) => {
                    const showOrdersBadge = item.id === 'admin-pedidos' && pendingOrdersCount > 0;
                    const showRequestsBadge = item.id === 'admin-solicitudes' && pendingRequestsCount > 0;
                    const showBadge = showOrdersBadge || showRequestsBadge;
                    const badgeCount = item.id === 'admin-pedidos' ? pendingOrdersCount : 
                                      item.id === 'admin-solicitudes' ? pendingRequestsCount : 0;
                    
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.menuCard,
                          item.isActive && styles.menuCardActive,
                        ]}
                        onPress={() => handleNavigate(item.route)}
                        activeOpacity={0.7}
                      >
                        <View style={[styles.menuCardIconContainer, { backgroundColor: item.color + '15' }]}>
                          <IconSymbol
                            name={item.icon as any}
                            size={24}
                            color={item.color}
                          />
                          {showBadge && (
                            <View style={styles.menuCardBadge}>
                              <Text style={styles.menuCardBadgeText}>
                                {badgeCount > 99 ? '99+' : badgeCount}
                              </Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.menuCardContent}>
                          <View style={styles.menuCardTitleRow}>
                            <Text style={[
                              styles.menuCardTitle,
                              item.isActive && styles.menuCardTitleActive,
                            ]}>
                              {item.title}
                            </Text>
                            {showBadge && (
                              <View style={styles.menuCardBadgeInline}>
                                <Text style={styles.menuCardBadgeInlineText}>
                                  {badgeCount} {badgeCount === 1 ? 'pendiente' : 'pendientes'}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.menuCardSubtitle}>
                            {item.subtitle}
                          </Text>
                        </View>
                        <IconSymbol
                          name="chevron.right"
                          size={20}
                          color={item.isActive ? item.color : '#95a5a6'}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          )}
          {authLoading && (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Cargando...</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.menuFooter}>
          {!isAuthenticated && (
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
          <TouchableOpacity
            style={styles.footerLink}
            onPress={() => {
              onClose();
              router.push('/(tabs)/terminos-condiciones');
            }}
          >
            <Text style={styles.footerLinkText}>Términos y Condiciones</Text>
          </TouchableOpacity>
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
    flexDirection: 'column',
  },
  menuHeader: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#b91c1c',
    backgroundColor: '#DC143C',
  },
  menuHeaderContent: {
    alignItems: 'center',
    position: 'relative',
  },
  logoContainer: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  menuTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  menuSubtitle: {
    fontSize: 13,
    color: '#fff',
    opacity: 0.9,
  },
  userHeaderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
    paddingVertical: 8,
  },
  userAvatarSmall: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0984e3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarSmallAdmin: {
    backgroundColor: '#e74c3c',
  },
  userNameHeader: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  closeButton: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  closeButtonHeader: {
    position: 'absolute',
    top: 0,
    right: 0,
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  menuItems: {
    flex: 1,
  },
  menuItemsContent: {
    paddingTop: 8,
    paddingBottom: 8,
  },
  menuSection: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    marginTop: 8,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#636e72',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    marginTop: 8,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  menuCardActive: {
    backgroundColor: '#f0f7ff',
    borderColor: '#0984e3',
    borderWidth: 1.5,
    shadowColor: '#0984e3',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  menuCardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    position: 'relative',
  },
  menuCardContent: {
    flex: 1,
  },
  menuCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  menuCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  menuCardTitleActive: {
    color: '#0984e3',
    fontWeight: '700',
  },
  menuCardSubtitle: {
    fontSize: 12,
    color: '#95a5a6',
    lineHeight: 16,
  },
  menuCardBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#e74c3c',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },
  menuCardBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  menuCardBadgeInline: {
    backgroundColor: '#f39c12',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  menuCardBadgeInlineText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  menuFooter: {
    padding: 20,
    paddingBottom: 30,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    backgroundColor: '#fff',
    zIndex: 1000,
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
  footerLink: {
    marginTop: 8,
    marginBottom: 4,
  },
  footerLinkText: {
    fontSize: 12,
    color: '#0984e3',
    textAlign: 'center',
    textDecorationLine: 'underline',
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

