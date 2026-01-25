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
  
  // Asegurar que id sea siempre un string (puede venir como array en algunos casos)
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPresentation, setSelectedPresentation] = useState<ProductPresentation | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Limpiar estado anterior cuando cambia el id
    if (!id) {
      setLoading(false);
      return;
    }
    
    console.log('🔄 ID cambió, recargando producto:', id);
    setProduct(null);
    setSelectedPresentation(null);
    setQuantity(1);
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
        // Seleccionar presentación por defecto si existe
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

    if (selectedPresentation) {
      addToCart(product, selectedPresentation, quantity);
    } else {
      addToCart(product, undefined, quantity);
    }

    // Mostrar mensaje de éxito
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
      // Precio total de la presentación (cantidad de piezas * precio unitario)
      return selectedPresentation.quantity * selectedPresentation.unitPrice;
    }
    return product?.price || 0;
  };

  const getTotalPrice = () => {
    return getDisplayPrice() * quantity;
  };

  const hasStock = product?.inventory
    ? product.inventory.currentStock > 0
    : true;

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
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
      {/* Header */}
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

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Imagen/Icono del Producto */}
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
              <IconSymbol name="mappin.circle.fill" size={16} color="#fff" />
              <Text style={styles.branchBadgeText}>{product.branch}</Text>
            </View>
          )}
          {!hasStock && (
            <View style={styles.stockBadge}>
              <Text style={styles.stockBadgeText}>Sin Stock</Text>
            </View>
          )}
        </View>

        {/* Información Principal */}
        <View style={styles.mainInfo}>
          <Text style={styles.productName}>{product.name}</Text>
          
          {product.category && (
            <View style={styles.categoryBadge}>
              <IconSymbol name="square.grid.2x2" size={16} color="#0984e3" />
              <Text style={styles.categoryText}>{product.category.name}</Text>
            </View>
          )}

          {product.code && (
            <View style={styles.codeContainer}>
              <Text style={styles.codeLabel}>Código:</Text>
              <Text style={styles.codeValue}>{product.code}</Text>
            </View>
          )}

          {/* Precio - Solo mostrar si NO tiene presentaciones */}
          {!hasPresentations && (
            <View style={styles.priceContainer}>
              <Text style={styles.priceLabel}>Precio</Text>
              <Text style={styles.priceValue}>
                {formatPrice(getDisplayPrice())}
                <Text style={styles.priceUnit}> / unidad</Text>
              </Text>
            </View>
          )}
        </View>

        {/* Descripción */}
        {product.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Descripción</Text>
            <Text style={styles.descriptionText}>{product.description}</Text>
          </View>
        )}

        {/* Presentaciones */}
        {hasPresentations && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Presentaciones Disponibles ({product.presentations!.length})
            </Text>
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
                        // Presentación base (1 unidad)
                        <View style={styles.presentationBaseInfo}>
                          <View style={styles.presentationBaseRow}>
                            <IconSymbol name="number.circle.fill" size={18} color="#0984e3" />
                            <Text style={styles.presentationBaseText}>
                              1 unidad
                            </Text>
                          </View>
                          <View style={styles.presentationBaseRow}>
                            <IconSymbol name="dollarsign.circle.fill" size={18} color="#27ae60" />
                            <Text style={styles.presentationBasePrice}>
                              {formatPrice(presentation.unitPrice)} por unidad
                            </Text>
                          </View>
                        </View>
                      ) : (
                        // Presentación en paquete (múltiples unidades)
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
                              <IconSymbol name="info.circle.fill" size={14} color="#f39c12" />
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

        {/* Información de Inventario */}
        {product.inventory && product.inventory.trackInventory && (
          <View style={styles.section}>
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

        {/* Información Adicional */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información Adicional</Text>
          <View style={styles.additionalInfoContainer}>
            {product.saleType && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Tipo de Venta:</Text>
                <Text style={styles.infoValue}>{product.saleType}</Text>
              </View>
            )}
            {product.isKit && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Es Kit:</Text>
                <Text style={styles.infoValue}>Sí</Text>
              </View>
            )}
            {product.status !== null && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Estado:</Text>
                <Text style={styles.infoValue}>
                  {product.status === 1 ? 'Activo' : 'Inactivo'}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Espacio para el footer */}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Footer Fijo con Controles */}
      <View style={styles.footer}>
        {/* Selector de Cantidad */}
        <View style={styles.quantitySelector}>
          <Text style={styles.quantityLabel}>Cantidad</Text>
          <View style={styles.quantityControls}>
            <TouchableOpacity
              onPress={() => setQuantity(Math.max(1, quantity - 1))}
              style={styles.quantityButton}
              disabled={quantity <= 1}
            >
              <IconSymbol
                name="chevron.left"
                size={18}
                color={quantity <= 1 ? '#ccc' : '#333'}
              />
            </TouchableOpacity>
            <Text style={styles.quantityValue}>{quantity}</Text>
            <TouchableOpacity
              onPress={() => setQuantity(quantity + 1)}
              style={styles.quantityButton}
            >
              <IconSymbol name="chevron.right" size={18} color="#333" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Total y Botón */}
        <View style={styles.footerRight}>
          <View style={styles.totalContainer}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(getTotalPrice())}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.addToCartButton,
              !hasStock && styles.addToCartButtonDisabled,
            ]}
            onPress={handleAddToCart}
            disabled={!hasStock}
            activeOpacity={0.8}
          >
            <IconSymbol
              name="bag.fill"
              size={20}
              color={hasStock ? '#fff' : '#999'}
            />
            <Text style={[
              styles.addToCartButtonText,
              !hasStock && styles.addToCartButtonTextDisabled,
            ]}>
              {hasStock ? 'Agregar al Carrito' : 'Sin Stock'}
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
            <IconSymbol name="checkmark.circle.fill" size={24} color="#26de81" />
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
    backgroundColor: '#232f3e',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButtonHeader: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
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
    backgroundColor: '#0984e3',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  imageContainer: {
    width: '100%',
    height: 300,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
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
    backgroundColor: '#0984e3',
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
    backgroundColor: '#e74c3c',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  stockBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  mainInfo: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  productName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 12,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#e8f4f8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginBottom: 12,
  },
  categoryText: {
    color: '#0984e3',
    fontSize: 14,
    fontWeight: '600',
  },
  codeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  codeLabel: {
    fontSize: 14,
    color: '#636e72',
  },
  codeValue: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  priceContainer: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#0984e3',
  },
  priceLabel: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  priceUnit: {
    fontSize: 18,
    color: '#636e72',
    fontWeight: 'normal',
  },
  presentationPriceBreakdown: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  presentationQuantity: {
    fontSize: 13,
    color: '#636e72',
    marginBottom: 2,
  },
  presentationTotalNote: {
    fontSize: 12,
    color: '#0984e3',
    fontWeight: '600',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginTop: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 16,
  },
  descriptionText: {
    fontSize: 16,
    color: '#2d3436',
    lineHeight: 24,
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
    backgroundColor: '#e8f4f8',
    borderColor: '#0984e3',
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
    borderColor: '#0984e3',
  },
  presentationRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0984e3',
  },
  presentationName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2d3436',
    flex: 1,
  },
  presentationNameSelected: {
    color: '#0984e3',
  },
  defaultBadge: {
    backgroundColor: '#0984e3',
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
  presentationDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  presentationDetailLabel: {
    fontSize: 14,
    color: '#636e72',
  },
  presentationDetailValue: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '600',
  },
  presentationTotalValue: {
    fontSize: 18,
    color: '#0984e3',
    fontWeight: 'bold',
  },
  // Estilos para presentación base (1 unidad)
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
    color: '#27ae60',
    fontWeight: 'bold',
  },
  // Estilos para presentación en paquete (múltiples unidades)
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
    color: '#636e72',
    fontWeight: '600',
  },
  presentationPackageQuantity: {
    fontSize: 16,
    color: '#0984e3',
    fontWeight: 'bold',
  },
  presentationPackageBreakdown: {
    backgroundColor: '#f0f7ff',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#0984e3',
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
    color: '#0984e3',
  },
  presentationPackageSavings: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  presentationPackageSavingsText: {
    fontSize: 12,
    color: '#f39c12',
    fontStyle: 'italic',
  },
  baseBadge: {
    backgroundColor: '#e8f4f8',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#0984e3',
  },
  baseBadgeText: {
    fontSize: 11,
    color: '#0984e3',
    fontWeight: 'bold',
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
    fontSize: 16,
    color: '#636e72',
  },
  inventoryValue: {
    fontSize: 16,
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
    fontSize: 16,
    color: '#636e72',
  },
  infoValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '600',
  },
  bottomSpacer: {
    height: 120,
  },
  footer: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 10,
  },
  quantitySelector: {
    alignItems: 'center',
    gap: 8,
  },
  quantityLabel: {
    fontSize: 12,
    color: '#636e72',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
  },
  quantityButton: {
    padding: 10,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 40,
  },
  quantityValue: {
    minWidth: 45,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#e0e0e0',
  },
  footerRight: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 12,
  },
  totalContainer: {
    alignItems: 'flex-end',
    gap: 4,
  },
  totalLabel: {
    fontSize: 11,
    color: '#636e72',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totalValue: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#0984e3',
    letterSpacing: -0.5,
  },
  addToCartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0984e3',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    gap: 8,
    minWidth: 180,
    shadowColor: '#0984e3',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  addToCartButtonDisabled: {
    backgroundColor: '#e0e0e0',
    shadowOpacity: 0,
    elevation: 0,
  },
  addToCartButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.3,
  },
  addToCartButtonTextDisabled: {
    color: '#999',
  },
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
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
    backgroundColor: '#0984e3',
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

