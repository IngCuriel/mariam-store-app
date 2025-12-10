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
import { getAllProducts, getAllCategories, getAllBranches, Product, Category } from '@/services/productsApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2; // 2 columnas con padding

export default function StoreScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      console.log('🔄 Cargando datos de la tienda...');
      
      const [productsData, categoriesData, branchesData] = await Promise.all([
        getAllProducts({ includePresentations: true, includeInventory: true }),
        getAllCategories(),
        getAllBranches(),
      ]);
      
      console.log(`✅ Productos cargados: ${productsData.length}`);
      console.log(`✅ Categorías cargadas: ${categoriesData.length}`);
      console.log(`✅ Sucursales cargadas: ${branchesData.length}`);
      
      setProducts(productsData);
      setCategories(categoriesData);
      setBranches(branchesData);
    } catch (error: any) {
      console.error('❌ Error cargando datos:', error);
      console.error('Detalles:', error.response?.data || error.message);
      // Mostrar mensaje de error al usuario
      alert(`Error al cargar productos: ${error.message || 'Error desconocido'}`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Filtrar productos
  const filteredProducts = useMemo(() => {
    let filtered = products;

    // Filtro por búsqueda
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          (p.description && p.description.toLowerCase().includes(query))
      );
    }

    // Filtro por categoría
    if (selectedCategory) {
      filtered = filtered.filter((p) => p.categoryId === selectedCategory);
    }

    // Filtro por sucursal
    if (selectedBranch) {
      filtered = filtered.filter((p) => p.branch === selectedBranch);
    }

    return filtered;
  }, [products, searchQuery, selectedCategory, selectedBranch]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory(null);
    setSelectedBranch(null);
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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🛍️ Tienda en Línea</Text>
        <Text style={styles.headerSubtitle}>
          {filteredProducts.length} producto{filteredProducts.length !== 1 ? 's' : ''} disponible{filteredProducts.length !== 1 ? 's' : ''}
        </Text>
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
          style={[styles.filterButton, hasActiveFilters && styles.filterButtonActive]}
          onPress={() => setShowFilters(!showFilters)}
        >
          <IconSymbol
            name="slider.horizontal.3"
            size={20}
            color={hasActiveFilters ? '#fff' : '#0984e3'}
          />
          {hasActiveFilters && <View style={styles.filterBadge} />}
        </TouchableOpacity>
      </View>

      {/* Panel de filtros */}
      {showFilters && (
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
      {filteredProducts.length === 0 ? (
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
        <FlatList
          data={filteredProducts}
          numColumns={2}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.productsList}
          columnWrapperStyle={styles.productsRow}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item }) => <ProductCard product={item} />}
        />
      )}
    </SafeAreaView>
  );
}

// Componente de tarjeta de producto
function ProductCard({ product }: { product: Product }) {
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

  return (
    <TouchableOpacity style={styles.productCard}>
      <View style={styles.productImageContainer}>
        {product.icon ? (
          <Text style={styles.productIcon}>{product.icon}</Text>
        ) : (
          <View style={styles.productIconPlaceholder}>
            <IconSymbol name="photo" size={32} color="#bdc3c7" />
          </View>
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
          {product.presentations && product.presentations.length > 1 && (
            <Text style={styles.productPresentations}>
              {product.presentations.length} presentaciones
            </Text>
          )}
        </View>
        {product.inventory && product.inventory.trackInventory && (
          <Text style={styles.productStock}>
            Stock: {product.inventory.currentStock}
          </Text>
        )}
      </View>
    </TouchableOpacity>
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
  header: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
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
    borderRadius: 12,
    paddingHorizontal: 16,
    gap: 12,
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#2d3436',
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f1f3f5',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterButtonActive: {
    backgroundColor: '#0984e3',
  },
  filterBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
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
  productPresentations: {
    fontSize: 11,
    color: '#95a5a6',
    marginTop: 2,
  },
  productStock: {
    fontSize: 12,
    color: '#27ae60',
    fontWeight: '500',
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
});

