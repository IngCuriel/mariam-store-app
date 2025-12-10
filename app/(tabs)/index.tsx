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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SideMenu } from '@/components/side-menu';
import { getAllProducts, getAllCategories, getAllBranches, Product, Category } from '@/services/productsApi';
import { getProductEmoji, getCategoryEmoji } from '@/utils/emojiHelper';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2; // 2 columnas con padding

export default function StoreScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  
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

  useEffect(() => {
    loadData(true);
  }, []);

  // Recargar solo productos cuando cambien los filtros (con debounce para búsqueda)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (!loading) {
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
        }),
        getAllCategories(),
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
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => setShowMenu(!showMenu)}
          style={styles.menuButton}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        >
          <IconSymbol 
            name={showMenu ? "xmark" : "line.3.horizontal"} 
            size={28} 
            color="#0984e3" 
          />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle}>🛍️ Tienda en Línea</Text>
          <Text style={styles.headerSubtitle}>
            {totalProducts > 0 ? `${products.length} de ${totalProducts} productos` : 'Cargando...'}
          </Text>
        </View>
      </View>

      {/* Barra de búsqueda */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <IconSymbol name="magnifyingglass" size={20} color="#7f8c8d" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar productos..."
            placeholderTextColor="#95a5a6"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <IconSymbol name="xmark.circle.fill" size={20} color="#95a5a6" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[
            styles.filterButton,
            (hasActiveFilters || showFilters) && styles.filterButtonActive
          ]}
          onPress={() => setShowFilters(!showFilters)}
          activeOpacity={0.7}
        >
          <View style={styles.filterButtonContent}>
            {showFilters ? (
              <IconSymbol
                name="xmark"
                size={22}
                color="#fff"
              />
            ) : (
              <View style={styles.filterIconContainer}>
                {/* Icono de filtro: líneas horizontales con círculo */}
                <View style={styles.filterIconLines}>
                  <View style={[styles.filterIconLine, hasActiveFilters && styles.filterIconLineActive]} />
                  <View style={[styles.filterIconLine, styles.filterIconLineMiddle, hasActiveFilters && styles.filterIconLineActive]} />
                  <View style={[styles.filterIconLine, hasActiveFilters && styles.filterIconLineActive]} />
                </View>
                {/* Círculo indicador de filtros activos */}
                {hasActiveFilters && (
                  <View style={styles.filterIconCircle}>
                    <View style={styles.filterIconCircleInner} />
                  </View>
                )}
              </View>
            )}
            {hasActiveFilters && !showFilters && (
              <View style={styles.filterButtonBadge}>
                <Text style={styles.filterButtonBadgeText}>
                  {[searchQuery, selectedCategory, selectedBranch].filter(Boolean).length}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* Carrusel de Categorías - Solo se muestra si no hay búsqueda activa */}
      {!searchQuery && categories.length > 0 && (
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
                  <Text style={styles.categoryCardEmoji}>
                    {getCategoryEmoji(cat.name)}
                  </Text>
                </View>
                <Text style={[
                  styles.categoryCardName,
                  selectedCategory === cat.id && styles.categoryCardNameActive
                ]} numberOfLines={1}>
                  {cat.name}
                </Text>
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

  return (
    <View style={styles.productCard}>
      <TouchableOpacity activeOpacity={0.8}>
        <View style={styles.productImageContainer}>
          {product.icon ? (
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
          <View style={styles.productPriceContainer}>
            <Text style={styles.productPrice}>
              ${getDisplayPrice().toLocaleString('es-MX', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </Text>
            {!hasPresentations && (
              <Text style={styles.productPriceUnit}>unidad</Text>
            )}
          </View>
          {product.inventory && product.inventory.trackInventory && (
            <Text style={styles.productStock}>
              Stock: {product.inventory.currentStock}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* Sección de Presentaciones */}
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
                {product.presentations.length} {product.presentations.length === 1 ? 'Presentación' : 'Presentaciones'}
              </Text>
            </View>
            <IconSymbol 
              name={showPresentations ? "chevron.up" : "chevron.down"} 
              size={18} 
              color="#636e72" 
            />
          </TouchableOpacity>

          {showPresentations && (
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
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuButton: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#e8f4f8',
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0984e3',
    shadowColor: '#0984e3',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#636e72',
  },
  searchContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    gap: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f3f5',
    borderRadius: 16,
    paddingHorizontal: 16,
    gap: 12,
    height: 50,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#2d3436',
  },
  filterButton: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  filterButtonActive: {
    backgroundColor: '#0984e3',
    borderColor: '#0984e3',
    shadowColor: '#0984e3',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  filterButtonContent: {
    position: 'relative',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterIconContainer: {
    position: 'relative',
    width: 24,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIconLines: {
    width: 20,
    height: 16,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  filterIconLine: {
    width: 20,
    height: 2.5,
    borderRadius: 1.25,
    backgroundColor: '#636e72',
  },
  filterIconLineMiddle: {
    width: 14,
    alignSelf: 'flex-end',
  },
  filterIconLineActive: {
    backgroundColor: '#0984e3',
  },
  filterIconCircle: {
    position: 'absolute',
    right: -4,
    top: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#e74c3c',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterIconCircleInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#fff',
  },
  filterButtonBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#e74c3c',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    paddingHorizontal: 4,
  },
  filterButtonBadgeText: {
    color: '#fff',
    fontSize: 10,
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
    width: 90,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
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
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  categoryCardIconActive: {
    backgroundColor: '#0984e3',
    borderColor: '#0984e3',
  },
  categoryCardEmoji: {
    fontSize: 28,
  },
  categoryCardName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#636e72',
    textAlign: 'center',
  },
  categoryCardNameActive: {
    color: '#0984e3',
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
