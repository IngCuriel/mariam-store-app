import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  FlatList,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SideMenu } from '@/components/side-menu';
import { getAllProducts, getAllCategories, getAllBranches, Product, Category } from '@/services/productsApi';
import { getProductEmoji, getCategoryEmoji } from '@/utils/emojiHelper';
import { useCart } from '@/contexts/CartContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2; // 2 columnas con padding

export default function StoreScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filtering, setFiltering] = useState(false);
  
  // Paginación
  const [totalProducts, setTotalProducts] = useState(0);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const limit = 30;
  
  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showCategories, setShowCategories] = useState(true);
  
  const router = useRouter();
  const { getTotalItems } = useCart();
  const cartItemsCount = getTotalItems();
  
  // Nombre de la empresa/aplicación
  const APP_NAME = 'Mini Super Curiel';

  useEffect(() => {
    loadData(true);
  }, []);

  // Recargar solo productos cuando cambien los filtros (con debounce para búsqueda)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (!loading) {
        // Activar indicador de filtrado solo si hay cambio de categoría o sucursal (no para búsqueda)
        if (selectedCategory !== null || selectedBranch !== null) {
          setFiltering(true);
        }
        loadProductsOnly(true);
      }
    }, searchQuery ? 500 : 0); // Debounce de 500ms para búsqueda

    return () => clearTimeout(timeoutId);
  }, [searchQuery, selectedCategory, selectedBranch]);

  const loadData = async (reset = true) => {
    try {
      if (reset) {
        setLoading(true);
        setCurrentOffset(0);
      } else {
        setLoadingMore(true);
      }
      
      console.log('🔄 Cargando datos de la tienda...');
      
      const offset = reset ? 0 : currentOffset;
      
      const [productsResponse, categoriesData, branchesData] = await Promise.all([
        getAllProducts({ 
          includePresentations: true, 
          includeInventory: true,
          limit,
          offset,
          search: searchQuery || undefined,
          categoryId: selectedCategory || undefined,
          branch: selectedBranch || undefined,
          // Siempre filtrar por categorías visibles en la tienda
          showInStoreOnly: true,
        }),
        getAllCategories({ showInStore: true }),
        getAllBranches(),
      ]);
      
      // Manejar respuesta: puede ser objeto con paginación o array (compatibilidad)
      let productsList: Product[];
      let totalCount: number;
      let currentOffsetValue: number;
      let hasMoreValue: boolean;
      
      if (Array.isArray(productsResponse)) {
        // Respuesta antigua (array directo) - compatibilidad hacia atrás
        productsList = productsResponse;
        totalCount = productsResponse.length;
        currentOffsetValue = productsResponse.length;
        hasMoreValue = false;
      } else if (productsResponse && productsResponse.products) {
        // Respuesta nueva (objeto con paginación)
        productsList = productsResponse.products;
        totalCount = productsResponse.total || productsResponse.products.length;
        currentOffsetValue = (productsResponse.offset || 0) + productsResponse.products.length;
        hasMoreValue = productsResponse.hasMore || false;
      } else {
        // Respuesta inesperada
        console.warn('⚠️ Respuesta inesperada del servidor:', productsResponse);
        productsList = [];
        totalCount = 0;
        currentOffsetValue = 0;
        hasMoreValue = false;
      }
      
      console.log(`✅ Productos cargados: ${productsList.length} de ${totalCount}`);
      console.log(`✅ Categorías cargadas: ${categoriesData?.length || 0}`);
      console.log(`✅ Sucursales cargadas: ${branchesData?.length || 0}`);
      
      if (reset) {
        setProducts(productsList);
      } else {
        setProducts(prev => [...prev, ...productsList]);
      }
      
      setTotalProducts(totalCount);
      setCurrentOffset(currentOffsetValue);
      setHasMore(hasMoreValue);
      setCategories(categoriesData || []);
      setBranches(branchesData || []);
    } catch (error: any) {
      console.error('❌ Error cargando datos:', error);
      console.error('Detalles:', error.response?.data || error.message);
      // Mostrar mensaje de error al usuario
      alert(`Error al cargar productos: ${error.message || 'Error desconocido'}`);
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  // Función para cargar solo productos (sin recargar categorías y sucursales)
  const loadProductsOnly = async (reset = true) => {
    try {
      if (reset) {
        setLoadingMore(true); // Usar loadingMore para no mostrar el loading completo
        setCurrentOffset(0);
      } else {
        setLoadingMore(true);
      }
      
      console.log('🔄 Actualizando productos...');
      
      const offset = reset ? 0 : currentOffset;
      
      const productsResponse = await getAllProducts({ 
        includePresentations: true, 
        includeInventory: true,
        limit,
        offset,
        search: searchQuery || undefined,
        categoryId: selectedCategory || undefined,
        branch: selectedBranch || undefined,
        // Siempre filtrar por categorías visibles en la tienda
        showInStoreOnly: true,
      });
      
      // Manejar respuesta: puede ser objeto con paginación o array (compatibilidad)
      let productsList: Product[];
      let totalCount: number;
      let currentOffsetValue: number;
      let hasMoreValue: boolean;
      
      if (Array.isArray(productsResponse)) {
        productsList = productsResponse;
        totalCount = productsResponse.length;
        currentOffsetValue = productsResponse.length;
        hasMoreValue = false;
      } else if (productsResponse && productsResponse.products) {
        productsList = productsResponse.products;
        totalCount = productsResponse.total || productsResponse.products.length;
        currentOffsetValue = (productsResponse.offset || 0) + productsResponse.products.length;
        hasMoreValue = productsResponse.hasMore || false;
      } else {
        console.warn('⚠️ Respuesta inesperada del servidor:', productsResponse);
        productsList = [];
        totalCount = 0;
        currentOffsetValue = 0;
        hasMoreValue = false;
      }
      
      console.log(`✅ Productos actualizados: ${productsList.length} de ${totalCount}`);
      
      if (reset) {
        setProducts(productsList);
      } else {
        setProducts(prev => [...prev, ...productsList]);
      }
      
      setTotalProducts(totalCount);
      setCurrentOffset(currentOffsetValue);
      setHasMore(hasMoreValue);
    } catch (error: any) {
      console.error('❌ Error actualizando productos:', error);
      console.error('Detalles:', error.response?.data || error.message);
      // No mostrar alert para no interrumpir la experiencia
    } finally {
      setLoadingMore(false);
      setFiltering(false);
    }
  };

  const loadMoreProducts = () => {
    if (!loadingMore && hasMore) {
      loadProductsOnly(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  // Los filtros ahora se aplican en el backend, no necesitamos filtrar en el frontend

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory(null);
    setSelectedBranch(null);
    // Los filtros se recargarán automáticamente por el useEffect
  };

  const hasActiveFilters = searchQuery || selectedCategory || selectedBranch;

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
          <Text style={styles.loadingText}>Cargando productos...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Side Menu */}
      <SideMenu visible={showMenu} onClose={() => setShowMenu(false)} />
      
      {/* Header estilo Amazon */}
      <View style={styles.header}>
        {/* Primera línea: Menú, Logo y Carrito */}
        <View style={styles.headerTopRow}>
          {/* Menú hamburguesa */}
          <TouchableOpacity 
            onPress={() => setShowMenu(!showMenu)}
            style={styles.menuButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <IconSymbol 
              name={showMenu ? "xmark" : "line.3.horizontal"} 
              size={24} 
              color="#fff" 
            />
          </TouchableOpacity>
          
          {/* Nombre de empresa */}
          <View style={styles.logoContainer}>
            <Text style={styles.logoText}>Mi tienda Digital</Text>
          </View>
          
          {/* Icono de carrito */}
          <TouchableOpacity 
            style={styles.cartButton}
            onPress={() => router.push('/(tabs)/cart')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <IconSymbol name="bag.fill" size={24} color="#fff" />
            {cartItemsCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>
                  {cartItemsCount > 99 ? '99+' : cartItemsCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        
        {/* Segunda línea: Barra de búsqueda */}
        <View style={styles.headerBottomRow}>
          <View style={styles.searchBarHeader}>
            {/* Botón para mostrar/ocultar categorías */}
            <TouchableOpacity 
              onPress={() => {
                if (showCategories) {
                  // Al cerrar, limpiar categoría seleccionada
                  setSelectedCategory(null);
                }
                setShowCategories(!showCategories);
              }}
              style={[
                styles.categoriesToggleButton,
                showCategories && styles.categoriesToggleButtonActive
              ]}
              hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
            >
              <IconSymbol 
                name={showCategories ? "xmark" : "square.grid.2x2"} 
                size={20} 
                color={showCategories ? "#fff" : "#666"} 
              />
            </TouchableOpacity>
            
            <IconSymbol name="magnifyingglass" size={18} color="#666" />
            <TextInput
              style={styles.searchInputHeader}
              placeholder="Buscar productos..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                // Al buscar, limpiar categoría seleccionada y cerrar carrusel
                if (text.length > 0) {
                  setSelectedCategory(null);
                  setShowCategories(false);
                }
              }}
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <IconSymbol name="xmark.circle.fill" size={18} color="#999" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Carrusel de Categorías - Solo se muestra si no hay búsqueda activa y showCategories es true */}
      {!searchQuery && categories.length > 0 && showCategories && (
        <View style={styles.categoriesSection}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}
          >
            <TouchableOpacity
              style={[
                styles.categoryCard,
                !selectedCategory && styles.categoryCardActive
              ]}
              onPress={() => setSelectedCategory(null)}
              activeOpacity={0.7}
            >
              <View style={styles.categoryCardIcon}>
                <Text style={styles.categoryCardEmoji}>🏪</Text>
              </View>
              <Text style={[
                styles.categoryCardName,
                !selectedCategory && styles.categoryCardNameActive
              ]}>
                Todas
              </Text>
            </TouchableOpacity>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryCard,
                  selectedCategory === cat.id && styles.categoryCardActive
                ]}
                onPress={() =>
                  setSelectedCategory(selectedCategory === cat.id ? null : cat.id)
                }
                activeOpacity={0.7}
              >
                <View style={[
                  styles.categoryCardIcon,
                  selectedCategory === cat.id && styles.categoryCardIconActive
                ]}>
                  {cat.image ? (
                    <Image
                      source={{ uri: cat.image }}
                      style={styles.categoryCardImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.categoryCardEmoji}>
                      {getCategoryEmoji(cat.name)}
                    </Text>
                  )}
                </View>
                <Text style={[
                  styles.categoryCardName,
                  selectedCategory === cat.id && styles.categoryCardNameActive
                ]} numberOfLines={2}>
                  {cat.name}
                </Text>
                {cat.branch && (
                  <Text style={styles.categoryCardBranch} numberOfLines={1}>
                    {cat.branch}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Panel de filtros - Solo se muestra si no hay búsqueda activa */}
      {showFilters && !searchQuery && (
        <View style={styles.filtersPanel}>
          {/* Filtro por categoría */}
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Categoría</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterChips}>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  !selectedCategory && styles.filterChipActive,
                ]}
                onPress={() => setSelectedCategory(null)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    !selectedCategory && styles.filterChipTextActive,
                  ]}
                >
                  Todas
                </Text>
              </TouchableOpacity>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.filterChip,
                    selectedCategory === cat.id && styles.filterChipActive,
                  ]}
                  onPress={() =>
                    setSelectedCategory(selectedCategory === cat.id ? null : cat.id)
                  }
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedCategory === cat.id && styles.filterChipTextActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Filtro por sucursal */}
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Sucursal</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterChips}>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  !selectedBranch && styles.filterChipActive,
                ]}
                onPress={() => setSelectedBranch(null)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    !selectedBranch && styles.filterChipTextActive,
                  ]}
                >
                  Todas
                </Text>
              </TouchableOpacity>
              {branches.map((branch) => (
                <TouchableOpacity
                  key={branch}
                  style={[
                    styles.filterChip,
                    selectedBranch === branch && styles.filterChipActive,
                  ]}
                  onPress={() =>
                    setSelectedBranch(selectedBranch === branch ? null : branch)
                  }
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedBranch === branch && styles.filterChipTextActive,
                    ]}
                  >
                    {branch}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Botón limpiar filtros */}
          {hasActiveFilters && (
            <TouchableOpacity style={styles.clearFiltersButton} onPress={clearFilters}>
              <IconSymbol name="xmark.circle.fill" size={18} color="#fff" />
              <Text style={styles.clearFiltersText}>Limpiar filtros</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Lista de productos */}
      {products.length === 0 && !loading && !loadingMore ? (
        <View style={styles.emptyContainer}>
          <IconSymbol name="tray" size={64} color="#bdc3c7" />
          <Text style={styles.emptyText}>No se encontraron productos</Text>
          {hasActiveFilters && (
            <TouchableOpacity style={styles.emptyButton} onPress={clearFilters}>
              <Text style={styles.emptyButtonText}>Limpiar filtros</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <>
          {loadingMore && products.length === 0 ? (
            <View style={styles.loadingProductsContainer}>
              <ActivityIndicator size="large" color="#0984e3" />
              <Text style={styles.loadingProductsText}>Buscando productos...</Text>
            </View>
          ) : (
            <View style={styles.productsListContainer}>
              {filtering && (
                <View style={styles.filteringOverlay}>
                  <ActivityIndicator size="large" color="#DC143C" />
                  <Text style={styles.filteringText}>Filtrando productos...</Text>
                </View>
              )}
              <FlatList
                data={products}
                numColumns={2}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.productsList}
                columnWrapperStyle={styles.productsRow}
                refreshControl={
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                }
                renderItem={({ item }) => <ProductCard product={item} />}
              ListFooterComponent={
                hasMore ? (
                  <View style={styles.paginationContainer}>
                    {loadingMore ? (
                      <View style={styles.loadingMoreContainer}>
                        <ActivityIndicator size="small" color="#0984e3" />
                        <Text style={styles.loadingMoreText}>Cargando más productos...</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.loadMoreButton}
                        onPress={loadMoreProducts}
                        activeOpacity={0.7}
                      >
                        <IconSymbol name="arrow.down.circle.fill" size={20} color="#fff" />
                        <Text style={styles.loadMoreButtonText}>
                          Cargar más productos ({totalProducts - products.length} restantes)
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : products.length > 0 ? (
                  <View style={styles.paginationInfo}>
                    <Text style={styles.paginationInfoText}>
                      Mostrando {products.length} de {totalProducts} productos
                    </Text>
                  </View>
                ) : null
              }
              />
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

// Componente de tarjeta de producto
function ProductCard({ product }: { product: Product }) {
  const [showPresentations, setShowPresentations] = useState(false);

  const getDisplayPrice = () => {
    if (product.presentations && product.presentations.length > 0) {
      const defaultPresentation = product.presentations.find((p) => p.isDefault) || product.presentations[0];
      return defaultPresentation.unitPrice;
    }
    return product.price;
  };

  const hasStock = product.inventory
    ? product.inventory.currentStock > 0
    : true;

  const hasPresentations = product.presentations && product.presentations.length > 0;

  const router = useRouter();

  return (
    <View style={styles.productCard}>
      <TouchableOpacity 
        activeOpacity={0.8}
        onPress={() => {
          const productId = product.id.toString();
          console.log('🔍 Navegando a producto ID:', productId, 'Nombre:', product.name);
          // Usar replace para evitar acumular rutas en el stack y forzar actualización
          router.push({
            pathname: '/(tabs)/products/[id]',
            params: { 
              id: productId,
              // Agregar timestamp para forzar actualización si es necesario
              _t: Date.now().toString(),
            },
          } as any);
        }}
      >
        <View style={styles.productImageContainer}>
          {product.images && product.images.length > 0 ? (
            <Image
              source={{ uri: product.images[0].url }}
              style={styles.productImage}
              resizeMode="cover"
            />
          ) : product.icon ? (
            <Text style={styles.productIcon}>{product.icon}</Text>
          ) : (
            <Text style={styles.productIcon}>
              {getProductEmoji(product.name, product.description || '')}
            </Text>
          )}
          {product.branch && (
            <View style={styles.branchBadge}>
              <Text style={styles.branchBadgeText}>{product.branch}</Text>
            </View>
          )}
          {!hasStock && (
            <View style={styles.stockBadge}>
              <Text style={styles.stockBadgeText}>Sin stock</Text>
            </View>
          )}
        </View>
        
        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={2}>
            {product.name}
          </Text>
          {product.category && (
            <Text style={styles.productCategory}>{product.category.name}</Text>
          )}
          {/* Solo mostrar precio si NO tiene presentaciones */}
          {!hasPresentations && (
            <View style={styles.productPriceContainer}>
              <Text style={styles.productPrice}>
                ${getDisplayPrice().toLocaleString('es-MX', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
              <Text style={styles.productPriceUnit}>unidad</Text>
            </View>
          )}
          {hasPresentations && (
            <View style={styles.productPriceContainer}>
              <Text style={styles.productPresentationsHint}>
                Ver precios en detalle
              </Text>
            </View>
          )}
          {product.inventory && product.inventory.trackInventory && (
            <Text style={styles.productStock}>
              Stock: {product.inventory.currentStock}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* Sección de Presentaciones - Sin botón de agregar, solo para ver */}
      {hasPresentations && (
        <View style={styles.presentationsSection}>
          <TouchableOpacity
            style={styles.presentationsHeader}
            onPress={() => setShowPresentations(!showPresentations)}
            activeOpacity={0.7}
          >
            <View style={styles.presentationsHeaderLeft}>
              <IconSymbol 
                name="cube.box.fill" 
                size={16} 
                color="#0984e3" 
              />
              <Text style={styles.presentationsHeaderText}>
                {product.presentations?.length || 0} {(product.presentations?.length || 0) === 1 ? 'Presentación' : 'Presentaciones'}
              </Text>
            </View>
            <IconSymbol 
              name={showPresentations ? "chevron.up" : "chevron.down"} 
              size={18} 
              color="#636e72" 
            />
          </TouchableOpacity>

          {showPresentations && product.presentations && (
            <View style={styles.presentationsList}>
              {product.presentations.map((presentation, index) => {
                const totalPrice = presentation.quantity * presentation.unitPrice;
                return (
                  <View key={presentation.id || index} style={styles.presentationItem}>
                    <View style={styles.presentationItemLeft}>
                      <View style={[
                        styles.presentationDot,
                        presentation.isDefault && styles.presentationDotDefault
                      ]} />
                      <View style={styles.presentationInfo}>
                        <Text style={styles.presentationName}>{presentation.name}</Text>
                        <Text style={styles.presentationQuantity}>
                          {presentation.quantity} {presentation.quantity === 1 ? 'unidad' : 'unidades'}
                        </Text>
                        <Text style={styles.presentationUnitPrice}>
                          ${presentation.unitPrice.toLocaleString('es-MX', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} c/u
                        </Text>
                      </View>
                    </View>
                    <View style={styles.presentationItemRight}>
                      <View style={styles.presentationPriceContainer}>
                        <Text style={styles.presentationTotalLabel}>Total:</Text>
                        <Text style={styles.presentationTotalPrice}>
                          ${totalPrice.toLocaleString('es-MX', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </Text>
                      </View>
                      {presentation.isDefault && (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Por defecto</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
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
  loadingProductsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingProductsText: {
    marginTop: 12,
    fontSize: 16,
    color: '#7f8c8d',
  },
  header: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
  },
  menuButton: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 40,
    minHeight: 40,
  },
  logoContainer: {
    flex: 1,
    alignItems: 'flex-start',
    paddingLeft: 8,
    height: 40,
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  headerBottomRow: {
    width: '100%',
  },
  searchBarHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    minHeight: 44,
  },
  categoriesToggleButton: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
    backgroundColor: '#f5f5f5',
    minWidth: 36,
    minHeight: 36,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  categoriesToggleButtonActive: {
    backgroundColor: '#232f3e',
    borderColor: '#232f3e',
  },
  searchInputHeader: {
    flex: 1,
    fontSize: 14,
    color: '#2d3436',
    padding: 0,
  },
  cartButton: {
    position: 'relative',
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 40,
    minHeight: 40,
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ff9900',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: '#232f3e',
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  categoriesSection: {
    backgroundColor: '#fff',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  categoriesScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  categoryCard: {
    width: 100,
    minHeight: 110,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e9ecef',
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    justifyContent: 'space-between',
  },
  categoryCardActive: {
    backgroundColor: '#e8f4f8',
    borderColor: '#0984e3',
    shadowColor: '#0984e3',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  categoryCardIconActive: {
    backgroundColor: '#0984e3',
    borderColor: '#0984e3',
  },
  categoryCardEmoji: {
    fontSize: 22,
  },
  categoryCardName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#636e72',
    textAlign: 'center',
    lineHeight: 14,
    flexShrink: 1,
    width: '100%',
  },
  categoryCardNameActive: {
    color: '#0984e3',
  },
  categoryCardBranch: {
    fontSize: 9,
    color: '#95a5a6',
    textAlign: 'center',
    marginTop: 2,
  },
  categoryCardImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  filtersPanel: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  filterSection: {
    marginBottom: 16,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 8,
  },
  filterChips: {
    flexDirection: 'row',
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f1f3f5',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: '#0984e3',
    borderColor: '#0984e3',
  },
  filterChipText: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  clearFiltersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e74c3c',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  clearFiltersText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  productsListContainer: {
    flex: 1,
    position: 'relative',
  },
  filteringOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    zIndex: 10,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  filteringText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#DC143C',
    marginTop: 8,
  },
  productsList: {
    padding: 16,
  },
  productsRow: {
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  productCard: {
    width: CARD_WIDTH,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    marginBottom: 16,
  },
  productImageContainer: {
    width: '100%',
    height: 160,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  productIcon: {
    fontSize: 64,
  },
  productIconPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  branchBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(9, 132, 227, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  branchBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  stockBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(231, 76, 60, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stockBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 4,
    minHeight: 40,
  },
  productCategory: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 8,
  },
  productPriceContainer: {
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  productPriceUnit: {
    fontSize: 11,
    color: '#95a5a6',
    marginTop: 2,
    fontStyle: 'italic',
  },
  productPresentationsHint: {
    fontSize: 12,
    color: '#0984e3',
    fontStyle: 'italic',
    marginTop: 4,
  },
  productStock: {
    fontSize: 12,
    color: '#27ae60',
    fontWeight: '500',
    marginTop: 4,
  },
  presentationsSection: {
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    backgroundColor: '#f8f9fa',
  },
  presentationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  presentationsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  presentationsHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2d3436',
  },
  presentationsList: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  presentationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  presentationItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  presentationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#bdc3c7',
  },
  presentationDotDefault: {
    backgroundColor: '#0984e3',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  presentationInfo: {
    flex: 1,
  },
  presentationName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 2,
  },
  presentationQuantity: {
    fontSize: 11,
    color: '#636e72',
    marginBottom: 2,
  },
  presentationUnitPrice: {
    fontSize: 10,
    color: '#95a5a6',
    fontStyle: 'italic',
  },
  presentationItemRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  presentationPriceContainer: {
    alignItems: 'flex-end',
  },
  presentationTotalLabel: {
    fontSize: 10,
    color: '#636e72',
    marginBottom: 2,
    fontWeight: '500',
  },
  presentationTotalPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  defaultBadge: {
    backgroundColor: '#e8f4f8',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  defaultBadgeText: {
    fontSize: 9,
    color: '#0984e3',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 18,
    color: '#95a5a6',
    marginTop: 16,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#0984e3',
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  paginationContainer: {
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  loadingMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingMoreText: {
    fontSize: 14,
    color: '#636e72',
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0984e3',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#0984e3',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  loadMoreButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  paginationInfo: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  paginationInfoText: {
    fontSize: 13,
    color: '#95a5a6',
    fontStyle: 'italic',
  },
});
