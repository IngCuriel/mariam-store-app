import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Alert,
  Animated,
  Image,
  FlatList,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useCart } from '@/contexts/CartContext';
import { getProductById, Product, ProductPresentation } from '@/services/productsApi';
import { getProductEmoji } from '@/utils/emojiHelper';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ProductDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const { addToCart } = useCart();
  
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPresentation, setSelectedPresentation] = useState<ProductPresentation | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    
    console.log('🔄 ID cambió, recargando producto:', id);
    setProduct(null);
    setSelectedPresentation(null);
    setQuantity(1);
    setCurrentImageIndex(0);
    setLoading(true);
    loadProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadProduct = async () => {
    if (!id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      console.log('🔄 Cargando producto ID:', id);
      
      const foundProduct = await getProductById(id, true, true);
      
      console.log('✅ Producto encontrado:', foundProduct ? foundProduct.name : 'No encontrado');
      
      if (foundProduct) {
        setProduct(foundProduct);
        setCurrentImageIndex(0);
        if (foundProduct.presentations && foundProduct.presentations.length > 0) {
          const defaultPresentation = foundProduct.presentations.find((p) => p.isDefault) || foundProduct.presentations[0];
          setSelectedPresentation(defaultPresentation);
        } else {
          setSelectedPresentation(null);
        }
      } else {
        console.warn('⚠️ Producto no encontrado con ID:', id);
        Alert.alert('Error', 'Producto no encontrado', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (error: any) {
      console.error('❌ Error loading product:', error);
      Alert.alert('Error', 'No se pudo cargar el producto', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const showSuccessToast = () => {
    setShowSuccessMessage(true);
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(2000),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowSuccessMessage(false);
    });
  };

  const handleAddToCart = () => {
    if (!product) return;

    if (hasPresentations && !selectedPresentation) {
      Alert.alert('Selecciona una presentación', 'Por favor, elige una presentación antes de agregar al carrito.');
      return;
    }

    if (selectedPresentation) {
      addToCart(product, selectedPresentation, quantity);
    } else {
      addToCart(product, undefined, quantity);
    }

    showSuccessToast();
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const getDisplayPrice = () => {
    if (selectedPresentation) {
      return selectedPresentation.unitPrice;
    }
    return product?.price || 0;
  };

  const getTotalPrice = () => {
    if (selectedPresentation) {
      return selectedPresentation.unitPrice * quantity;
    }
    return getDisplayPrice() * quantity;
  };

  const hasStock = product?.inventory
    ? product.inventory.currentStock > 0
    : true;

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3483fa" />
          <Text style={styles.loadingText}>Cargando producto...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.errorContainer}>
          <IconSymbol name="exclamationmark.triangle.fill" size={64} color="#e74c3c" />
          <Text style={styles.errorText}>Producto no encontrado</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const hasPresentations = product.presentations && product.presentations.length > 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header Moderno */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButtonHeader}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <IconSymbol name="chevron.left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle del Producto</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView 
        style={styles.scrollView} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Galería de Imágenes - Estilo Mercado Libre */}
        {product.images && product.images.length > 0 ? (
          <View style={styles.imagesSection}>
            <FlatList
              data={product.images}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id.toString()}
              onMomentumScrollEnd={(event) => {
                const index = Math.round(
                  event.nativeEvent.contentOffset.x / SCREEN_WIDTH
                );
                setCurrentImageIndex(index);
              }}
              renderItem={({ item }) => (
                <View style={styles.imageSlide}>
                  <Image
                    source={{ uri: item.url }}
                    style={styles.productDetailImage}
                    resizeMode="contain"
                  />
                </View>
              )}
            />
            {product.images.length > 1 && (
              <View style={styles.imageIndicators}>
                {product.images.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.imageIndicator,
                      index === currentImageIndex && styles.imageIndicatorActive,
                    ]}
                  />
                ))}
              </View>
            )}
            {product.branch && (
              <View style={styles.branchBadge}>
                <IconSymbol name="mappin.circle.fill" size={14} color="#fff" />
                <Text style={styles.branchBadgeText}>{product.branch}</Text>
              </View>
            )}
            {!hasStock && (
              <View style={styles.stockBadge}>
                <Text style={styles.stockBadgeText}>Sin Stock</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.imageContainer}>
            <View style={styles.imageWrapper}>
              {product.icon ? (
                <Text style={styles.productIcon}>{product.icon}</Text>
              ) : (
                <Text style={styles.productIcon}>
                  {getProductEmoji(product.name, product.description || '')}
                </Text>
              )}
            </View>
            {product.branch && (
              <View style={styles.branchBadge}>
                <IconSymbol name="mappin.circle.fill" size={14} color="#fff" />
                <Text style={styles.branchBadgeText}>{product.branch}</Text>
              </View>
            )}
            {!hasStock && (
              <View style={styles.stockBadge}>
                <Text style={styles.stockBadgeText}>Sin Stock</Text>
              </View>
            )}
          </View>
        )}

        {/* Card Principal - Información Destacada */}
        <View style={styles.mainCard}>
          {/* Meta Info Superior */}
          <View style={styles.topMetaInfo}>
            {product.category && (
              <View style={styles.categoryBadge}>
                <IconSymbol name="square.grid.2x2" size={14} color="#3483fa" />
                <Text style={styles.categoryText}>{product.category.name}</Text>
              </View>
            )}
            {product.code && (
              <View style={styles.codeBadge}>
                <Text style={styles.codeLabel}>Código:</Text>
                <Text style={styles.codeValue}>{product.code}</Text>
              </View>
            )}
          </View>

          {/* Nombre del Producto */}
          <Text style={styles.productName}>{product.name}</Text>

          {/* Precio Principal - Destacado */}
          {!hasPresentations && (
            <View style={styles.priceSection}>
              <Text style={styles.priceMain}>
                {formatPrice(getDisplayPrice())}
              </Text>
              <Text style={styles.priceUnit}>por unidad</Text>
            </View>
          )}

          {/* Stock Status */}
          <View style={styles.stockSection}>
            {hasStock ? (
              <View style={styles.stockAvailable}>
                <IconSymbol name="checkmark.circle.fill" size={18} color="#00a650" />
                <Text style={styles.stockAvailableText}>Disponible</Text>
              </View>
            ) : (
              <View style={styles.stockUnavailable}>
                <IconSymbol name="xmark.circle.fill" size={18} color="#e74c3c" />
                <Text style={styles.stockUnavailableText}>Sin stock</Text>
              </View>
            )}
          </View>
        </View>

        {/* Presentaciones - Card Separado */}
        {hasPresentations && (
          <View style={styles.presentationsCard}>
            <View style={styles.presentationsHeader}>
              <Text style={styles.presentationsTitle}>
                Selecciona una presentación
              </Text>
              <Text style={styles.presentationsSubtitle}>
                {product.presentations!.length} opciones disponibles
              </Text>
            </View>
            <View style={styles.presentationsContainer}>
              {product.presentations!.map((presentation, index) => {
                const isSelected = selectedPresentation?.id === presentation.id;
                const totalPrice = presentation.quantity * presentation.unitPrice;
                const isBasePresentation = presentation.quantity === 1;
                
                return (
                  <TouchableOpacity
                    key={presentation.id || index}
                    style={[
                      styles.presentationCard,
                      isSelected && styles.presentationCardSelected,
                    ]}
                    onPress={() => setSelectedPresentation(presentation)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.presentationHeader}>
                      <View style={styles.presentationHeaderLeft}>
                        <View style={[
                          styles.presentationRadio,
                          isSelected && styles.presentationRadioSelected,
                        ]}>
                          {isSelected && <View style={styles.presentationRadioInner} />}
                        </View>
                        <Text style={[
                          styles.presentationName,
                          isSelected && styles.presentationNameSelected,
                        ]}>
                          {presentation.name}
                        </Text>
                        {isBasePresentation && (
                          <View style={styles.baseBadge}>
                            <Text style={styles.baseBadgeText}>Base</Text>
                          </View>
                        )}
                        {presentation.isDefault && !isBasePresentation && (
                          <View style={styles.defaultBadge}>
                            <Text style={styles.defaultBadgeText}>Por defecto</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    
                    <View style={styles.presentationDetails}>
                      {isBasePresentation ? (
                        <View style={styles.presentationBaseInfo}>
                          <View style={styles.presentationBaseRow}>
                            <IconSymbol name="number.circle.fill" size={18} color="#3483fa" />
                            <Text style={styles.presentationBaseText}>
                              1 unidad
                            </Text>
                          </View>
                          <View style={styles.presentationBaseRow}>
                            <IconSymbol name="dollarsign.circle.fill" size={18} color="#00a650" />
                            <Text style={styles.presentationBasePrice}>
                              {formatPrice(presentation.unitPrice)} por unidad
                            </Text>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.presentationPackageInfo}>
                          <View style={styles.presentationPackageHeader}>
                            <Text style={styles.presentationPackageLabel}>Paquete de:</Text>
                            <Text style={styles.presentationPackageQuantity}>
                              {presentation.quantity} {presentation.quantity === 1 ? 'unidad' : 'unidades'}
                            </Text>
                          </View>
                          <View style={styles.presentationPackageBreakdown}>
                            <View style={styles.presentationPackageRow}>
                              <Text style={styles.presentationPackageText}>
                                {presentation.quantity} unidades × {formatPrice(presentation.unitPrice)} c/u
                              </Text>
                            </View>
                            <View style={styles.presentationPackageTotal}>
                              <Text style={styles.presentationPackageTotalLabel}>Total del paquete:</Text>
                              <Text style={styles.presentationPackageTotalValue}>
                                {formatPrice(totalPrice)}
                              </Text>
                            </View>
                            <View style={styles.presentationPackageSavings}>
                              <IconSymbol name="info.circle.fill" size={14} color="#ff9800" />
                              <Text style={styles.presentationPackageSavingsText}>
                                Precio por unidad: {formatPrice(presentation.unitPrice)}
                              </Text>
                            </View>
                          </View>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Descripción - Card Separado */}
        {product.description && (
          <View style={styles.descriptionCard}>
            <Text style={styles.sectionTitle}>Descripción del producto</Text>
            <Text style={styles.descriptionText}>{product.description}</Text>
          </View>
        )}

        {/* Información de Inventario */}
        {product.inventory && product.inventory.trackInventory && (
          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>Información de Inventario</Text>
            <View style={styles.inventoryContainer}>
              <View style={styles.inventoryRow}>
                <Text style={styles.inventoryLabel}>Stock Actual:</Text>
                <Text style={[
                  styles.inventoryValue,
                  product.inventory.currentStock === 0 && styles.inventoryValueEmpty,
                ]}>
                  {product.inventory.currentStock} {product.inventory.currentStock === 1 ? 'unidad' : 'unidades'}
                </Text>
              </View>
              {product.inventory.minStock !== null && (
                <View style={styles.inventoryRow}>
                  <Text style={styles.inventoryLabel}>Stock Mínimo:</Text>
                  <Text style={styles.inventoryValue}>
                    {product.inventory.minStock} {product.inventory.minStock === 1 ? 'unidad' : 'unidades'}
                  </Text>
                </View>
              )}
              {product.inventory.maxStock !== null && (
                <View style={styles.inventoryRow}>
                  <Text style={styles.inventoryLabel}>Stock Máximo:</Text>
                  <Text style={styles.inventoryValue}>
                    {product.inventory.maxStock} {product.inventory.maxStock === 1 ? 'unidad' : 'unidades'}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Espaciado para la barra fija */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Barra de Acciones Fija - Estilo Mercado Libre */}
      <View style={styles.fixedActionBar}>
        <View style={styles.fixedActionContent}>
          {/* Controles de Cantidad */}
          <View style={styles.fixedQuantityControls}>
            <TouchableOpacity
              style={[styles.fixedQuantityButton, quantity <= 1 && styles.fixedQuantityButtonDisabled]}
              onPress={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
            >
              <IconSymbol
                name="minus"
                size={22}
                color={quantity <= 1 ? '#ccc' : '#2d3436'}
              />
            </TouchableOpacity>
            <Text style={styles.fixedQuantityValue}>{quantity}</Text>
            <TouchableOpacity
              style={styles.fixedQuantityButton}
              onPress={() => setQuantity(quantity + 1)}
            >
              <IconSymbol name="plus" size={22} color="#2d3436" />
            </TouchableOpacity>
          </View>

          {/* Botón Agregar al Carrito */}
          <TouchableOpacity
            style={[
              styles.fixedAddToCartButton,
              (!hasStock || (hasPresentations && !selectedPresentation)) && styles.fixedAddToCartButtonDisabled,
            ]}
            onPress={handleAddToCart}
            disabled={!hasStock || (hasPresentations && !selectedPresentation)}
            activeOpacity={0.8}
          >
            <IconSymbol
              name="bag.fill"
              size={20}
              color="#fff"
            />
            <Text style={styles.fixedAddToCartButtonText}>
              {!hasStock 
                ? 'Sin Stock' 
                : hasPresentations && !selectedPresentation
                ? 'Selecciona presentación'
                : 'Agregar al Carrito'
              }
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Mensaje de Éxito */}
      {showSuccessMessage && (
        <Animated.View
          style={[
            styles.successToast,
            {
              opacity: fadeAnim,
              transform: [
                {
                  translateY: fadeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [50, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.successToastContent}>
            <IconSymbol name="checkmark.circle.fill" size={24} color="#00a650" />
            <Text style={styles.successToastText}>
              {quantity} {quantity === 1 ? 'producto agregado' : 'productos agregados'} al carrito
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/cart')}
              style={styles.successToastButton}
            >
              <Text style={styles.successToastButtonText}>Ver Carrito</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  backButtonHeader: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#7f8c8d',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 18,
    color: '#2d3436',
    marginTop: 16,
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: '#3483fa',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // Galería de Imágenes
  imagesSection: {
    width: '100%',
    height: 420,
    backgroundColor: '#fff',
    position: 'relative',
  },
  imageSlide: {
    width: SCREEN_WIDTH,
    height: 420,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
  },
  productDetailImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imageIndicators: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  imageIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  imageIndicatorActive: {
    backgroundColor: '#3483fa',
    width: 24,
  },
  imageContainer: {
    width: '100%',
    height: 350,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  imageWrapper: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
  },
  productIcon: {
    fontSize: 120,
  },
  branchBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 131, 250, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  branchBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  stockBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(231, 76, 60, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  stockBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  // Card Principal
  mainCard: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  topMetaInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  categoryText: {
    color: '#3483fa',
    fontSize: 13,
    fontWeight: '600',
  },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  codeLabel: {
    fontSize: 12,
    color: '#666',
  },
  codeValue: {
    fontSize: 12,
    color: '#2d3436',
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  productName: {
    fontSize: 24,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 16,
    lineHeight: 32,
  },
  priceSection: {
    marginBottom: 16,
  },
  priceMain: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#3483fa',
    letterSpacing: -1,
  },
  priceUnit: {
    fontSize: 16,
    color: '#666',
    marginTop: 4,
  },
  stockSection: {
    marginTop: 8,
  },
  stockAvailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockAvailableText: {
    fontSize: 15,
    color: '#00a650',
    fontWeight: '600',
  },
  stockUnavailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockUnavailableText: {
    fontSize: 15,
    color: '#e74c3c',
    fontWeight: '600',
  },
  // Presentaciones Card
  presentationsCard: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  presentationsHeader: {
    marginBottom: 16,
  },
  presentationsTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 4,
  },
  presentationsSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  presentationsContainer: {
    gap: 12,
  },
  presentationCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  presentationCardSelected: {
    backgroundColor: '#e3f2fd',
    borderColor: '#3483fa',
  },
  presentationHeader: {
    marginBottom: 12,
  },
  presentationHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  presentationRadio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#bdc3c7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  presentationRadioSelected: {
    borderColor: '#3483fa',
  },
  presentationRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3483fa',
  },
  presentationName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
    flex: 1,
  },
  presentationNameSelected: {
    color: '#3483fa',
  },
  defaultBadge: {
    backgroundColor: '#3483fa',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  defaultBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  presentationDetails: {
    gap: 8,
  },
  presentationBaseInfo: {
    gap: 10,
    paddingTop: 8,
  },
  presentationBaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presentationBaseText: {
    fontSize: 15,
    color: '#2d3436',
    fontWeight: '600',
  },
  presentationBasePrice: {
    fontSize: 16,
    color: '#00a650',
    fontWeight: 'bold',
  },
  presentationPackageInfo: {
    paddingTop: 8,
    gap: 12,
  },
  presentationPackageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  presentationPackageLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  presentationPackageQuantity: {
    fontSize: 16,
    color: '#3483fa',
    fontWeight: 'bold',
  },
  presentationPackageBreakdown: {
    backgroundColor: '#f0f7ff',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#3483fa',
    gap: 8,
  },
  presentationPackageRow: {
    marginBottom: 4,
  },
  presentationPackageText: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '500',
  },
  presentationPackageTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    marginTop: 4,
  },
  presentationPackageTotalLabel: {
    fontSize: 15,
    color: '#2d3436',
    fontWeight: '600',
  },
  presentationPackageTotalValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3483fa',
  },
  presentationPackageSavings: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  presentationPackageSavingsText: {
    fontSize: 12,
    color: '#ff9800',
    fontStyle: 'italic',
  },
  baseBadge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3483fa',
  },
  baseBadgeText: {
    fontSize: 11,
    color: '#3483fa',
    fontWeight: 'bold',
  },
  // Descripción Card
  descriptionCard: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 15,
    color: '#2d3436',
    lineHeight: 24,
  },
  // Info Card
  infoCard: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  inventoryContainer: {
    gap: 12,
  },
  inventoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  inventoryLabel: {
    fontSize: 15,
    color: '#666',
  },
  inventoryValue: {
    fontSize: 15,
    color: '#2d3436',
    fontWeight: '600',
  },
  inventoryValueEmpty: {
    color: '#e74c3c',
  },
  additionalInfoContainer: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 15,
    color: '#666',
  },
  infoValue: {
    fontSize: 15,
    color: '#2d3436',
    fontWeight: '600',
  },
  // Barra de Acciones Fija
  fixedActionBar: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  fixedActionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  fixedQuantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
    height: 48,
  },
  fixedQuantityButton: {
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 44,
  },
  fixedQuantityButtonDisabled: {
    opacity: 0.5,
  },
  fixedQuantityValue: {
    minWidth: 50,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '600',
    color: '#2d3436',
    paddingHorizontal: 12,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#e0e0e0',
  },
  fixedAddToCartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3483fa',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
    minWidth: 160,
    ...Platform.select({
      ios: {
        shadowColor: '#3483fa',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  fixedAddToCartButtonDisabled: {
    backgroundColor: '#e0e0e0',
    ...Platform.select({
      ios: {
        shadowOpacity: 0,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  fixedAddToCartButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  // Toast de Éxito
  successToast: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    zIndex: 1000,
  },
  successToastContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  successToastText: {
    flex: 1,
    fontSize: 15,
    color: '#2d3436',
    fontWeight: '600',
  },
  successToastButton: {
    backgroundColor: '#3483fa',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  successToastButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
