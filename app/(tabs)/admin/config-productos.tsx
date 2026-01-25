import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Switch,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SideMenu } from '@/components/side-menu';
import { useAuth } from '@/contexts/AuthContext';
import {
  getCategoriesForConfig,
  getProductsByCategoryForConfig,
  updateProductVisibility,
  addProductImage,
  deleteProductImage,
  Product,
  Category,
  ProductImage,
} from '@/services/productsApi';
import { uploadImageToCloudinary } from '@/services/cloudinaryApi';
import * as ImagePicker from 'expo-image-picker';

export default function ConfigProductosScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productsByCategory, setProductsByCategory] = useState<{
    [categoryId: string]: Product[];
  }>({});
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const loadCategories = useCallback(async () => {
    try {
      setLoadingCategories(true);
      const categoriesData = await getCategoriesForConfig();
      setCategories(categoriesData);
    } catch (error: any) {
      console.error('Error cargando categorías:', error);
      Alert.alert('Error', 'No se pudieron cargar las categorías');
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  const loadProductsForCategory = useCallback(async (categoryId: string) => {
    // Si ya tenemos los productos de esta categoría, no recargar
    if (productsByCategory[categoryId]) {
      return;
    }

    try {
      setLoadingProducts(categoryId);
      const data = await getProductsByCategoryForConfig(categoryId);
      setProductsByCategory(prev => ({
        ...prev,
        [categoryId]: data.products
      }));
    } catch (error: any) {
      console.error('Error cargando productos de categoría:', error);
      Alert.alert('Error', 'No se pudieron cargar los productos de esta categoría');
    } finally {
      setLoadingProducts(null);
    }
  }, [productsByCategory]);

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) {
        loadCategories();
      }
    }, [isAdmin, loadCategories])
  );

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
        // Cargar productos cuando se expande la categoría
        loadProductsForCategory(categoryId);
      }
      return newSet;
    });
  };

  const handleToggleShowInStore = async (product: Product) => {
    try {
      setSaving(product.id.toString());
      const newShowInStore = !product.showInStore;
      
      await updateProductVisibility(product.id, newShowInStore);
      
      // Actualizar el producto en el estado local
      setProductsByCategory(prev => ({
        ...prev,
        [product.categoryId]: (prev[product.categoryId] || []).map(p =>
          p.id === product.id ? { ...p, showInStore: newShowInStore } : p
        )
      }));
      
      Alert.alert(
        'Éxito',
        `El producto "${product.name}" ${newShowInStore ? 'ahora se muestra' : 'ya no se muestra'} en la tienda online`,
        [{ text: 'OK' }]
      );
    } catch (error: any) {
      console.error('Error actualizando producto:', error);
      Alert.alert('Error', error.response?.data?.error || 'No se pudo actualizar el producto');
    } finally {
      setSaving(null);
    }
  };

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permisos', 'Se necesitan permisos para acceder a la galería');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0] && selectedProduct) {
        await handleUploadImage(result.assets[0].uri, selectedProduct);
      }
    } catch (error: any) {
      console.error('Error seleccionando imagen:', error);
      Alert.alert('Error', 'No se pudo seleccionar la imagen');
    }
  };

  const handleUploadImage = async (imageUri: string, product: Product) => {
    try {
      setUploadingImage(product.id.toString());
      
      // Verificar que no se excedan 5 imágenes
      const currentImages = product.images || [];
      if (currentImages.length >= 5) {
        Alert.alert('Límite alcanzado', 'Un producto puede tener máximo 5 imágenes');
        return;
      }
      
      // Subir imagen a Cloudinary en la carpeta de productos
      const imageUrl = await uploadImageToCloudinary(imageUri, 'product-images');
      
      // Agregar imagen al producto
      const newImage = await addProductImage(product.id, imageUrl, currentImages.length);
      
      // Actualizar el producto en el estado local
      setProductsByCategory(prev => ({
        ...prev,
        [product.categoryId]: (prev[product.categoryId] || []).map(p =>
          p.id === product.id
            ? { ...p, images: [...(p.images || []), newImage] }
            : p
        )
      }));
      
      setShowImagePicker(false);
      setSelectedProduct(null);
      Alert.alert('Éxito', 'Imagen agregada correctamente');
    } catch (error: any) {
      console.error('Error subiendo imagen:', error);
      Alert.alert('Error', error.response?.data?.error || 'No se pudo subir la imagen');
    } finally {
      setUploadingImage(null);
    }
  };

  const handleRemoveImage = async (product: Product, imageId: number) => {
    Alert.alert(
      'Eliminar imagen',
      '¿Estás seguro de que deseas eliminar esta imagen?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setSaving(product.id.toString());
              await deleteProductImage(product.id, imageId);
              
      // Actualizar el producto en el estado local
      setProductsByCategory(prev => ({
        ...prev,
        [product.categoryId]: (prev[product.categoryId] || []).map(p =>
          p.id === product.id
            ? { ...p, images: (p.images || []).filter(img => img.id !== imageId) }
            : p
        )
      }));
            } catch (error: any) {
              console.error('Error eliminando imagen:', error);
              Alert.alert('Error', error.response?.data?.error || 'No se pudo eliminar la imagen');
            } finally {
              setSaving(null);
            }
          },
        },
      ]
    );
  };

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContent}>
          <IconSymbol name="lock.fill" size={64} color="#e74c3c" />
          <Text style={styles.title}>Acceso Restringido</Text>
          <Text style={styles.message}>
            Solo los administradores pueden acceder a esta sección
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadingCategories) {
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
          <Text style={styles.headerTitle}>Configuración de Productos</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#16a085" />
          <Text style={styles.loadingText}>Cargando categorías...</Text>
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
        <Text style={styles.headerTitle}>Configuración de Productos</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.infoCard}>
          <IconSymbol name="info.circle.fill" size={24} color="#16a085" />
          <Text style={styles.infoText}>
            Gestiona las imágenes y visibilidad de productos. Puedes agregar hasta 5 imágenes por producto y activar/desactivar su visibilidad en la tienda online.
          </Text>
        </View>

        {categories.length === 0 ? (
          <View style={styles.emptyContainer}>
            <IconSymbol name="photo.on.rectangle" size={64} color="#bdc3c7" />
            <Text style={styles.emptyTitle}>No hay categorías activas</Text>
            <Text style={styles.emptyText}>
              No hay categorías configuradas para mostrarse en la tienda online
            </Text>
          </View>
        ) : (
          <View style={styles.categoriesList}>
            {categories.map((category) => {
              const products = productsByCategory[category.id] || [];
              const isExpanded = expandedCategories.has(category.id);
              const isLoadingProducts = loadingProducts === category.id;

              return (
                <View key={category.id} style={styles.categorySection}>
                  <TouchableOpacity
                    style={styles.categoryHeader}
                    onPress={() => toggleCategory(category.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.categoryHeaderLeft}>
                      {category.image ? (
                        <Image
                          source={{ uri: category.image }}
                          style={styles.categoryIcon}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.categoryIconPlaceholder}>
                          <IconSymbol name="rectangle.3.group" size={24} color="#16a085" />
                        </View>
                      )}
                      <View style={styles.categoryHeaderText}>
                        <Text style={styles.categoryName}>{category.name}</Text>
                        <Text style={styles.categoryProductCount}>
                          {products.length} {products.length === 1 ? 'producto' : 'productos'}
                        </Text>
                      </View>
                    </View>
                    <IconSymbol
                      name={isExpanded ? "chevron.up" : "chevron.down"}
                      size={20}
                      color="#636e72"
                    />
                  </TouchableOpacity>

                  {isExpanded && (
                    <View style={styles.productsContainer}>
                      {isLoadingProducts ? (
                        <View style={styles.loadingProductsContainer}>
                          <ActivityIndicator size="small" color="#16a085" />
                          <Text style={styles.loadingProductsText}>
                            Cargando productos...
                          </Text>
                        </View>
                      ) : products.length === 0 ? (
                        <View style={styles.emptyProductsContainer}>
                          <Text style={styles.emptyProductsText}>
                            No hay productos en esta categoría
                          </Text>
                        </View>
                      ) : (
                        products.map((product) => (
                          <View key={product.id} style={styles.productCard}>
                            <View style={styles.productHeader}>
                              <View style={styles.productInfo}>
                                {product.icon ? (
                                  <Text style={styles.productIcon}>{product.icon}</Text>
                                ) : (
                                  <View style={styles.productIconPlaceholder}>
                                    <IconSymbol name="cube" size={24} color="#16a085" />
                                  </View>
                                )}
                                <View style={styles.productDetails}>
                                  <Text style={styles.productName}>{product.name}</Text>
                                  {product.description && (
                                    <Text style={styles.productDescription} numberOfLines={2}>
                                      {product.description}
                                    </Text>
                                  )}
                                  <Text style={styles.productPrice}>
                                    ${product.price.toLocaleString('es-MX', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </Text>
                                </View>
                              </View>
                            </View>

                            <View style={styles.productActions}>
                              <View style={styles.switchContainer}>
                                <Text style={styles.switchLabel}>Mostrar en tienda</Text>
                                <Switch
                                  value={product.showInStore}
                                  onValueChange={() => handleToggleShowInStore(product)}
                                  disabled={saving === product.id.toString()}
                                  trackColor={{ false: '#bdc3c7', true: '#16a085' }}
                                  thumbColor={product.showInStore ? '#fff' : '#f4f3f4'}
                                />
                              </View>

                              <View style={styles.imagesSection}>
                                <View style={styles.imagesHeader}>
                                  <Text style={styles.imagesTitle}>
                                    Imágenes ({product.images?.length || 0}/5)
                                  </Text>
                                  {(!product.images || product.images.length < 5) && (
                                    <TouchableOpacity
                                      style={styles.addImageButton}
                                      onPress={() => {
                                        setSelectedProduct(product);
                                        setShowImagePicker(true);
                                      }}
                                      disabled={uploadingImage === product.id.toString()}
                                    >
                                      {uploadingImage === product.id.toString() ? (
                                        <ActivityIndicator size="small" color="#16a085" />
                                      ) : (
                                        <>
                                          <IconSymbol name="plus.circle.fill" size={18} color="#16a085" />
                                          <Text style={styles.addImageButtonText}>Agregar</Text>
                                        </>
                                      )}
                                    </TouchableOpacity>
                                  )}
                                </View>

                                {product.images && product.images.length > 0 ? (
                                  <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    style={styles.imagesList}
                                  >
                                    {product.images.map((img, index) => (
                                      <View key={img.id} style={styles.imageItem}>
                                        <Image
                                          source={{ uri: img.url }}
                                          style={styles.productImage}
                                          resizeMode="cover"
                                        />
                                        <View style={styles.imageOverlay}>
                                          <Text style={styles.imageOrder}>{index + 1}</Text>
                                          <TouchableOpacity
                                            style={styles.deleteImageButton}
                                            onPress={() => handleRemoveImage(product, img.id)}
                                            disabled={saving === product.id.toString()}
                                          >
                                            <IconSymbol name="xmark.circle.fill" size={20} color="#e74c3c" />
                                          </TouchableOpacity>
                                        </View>
                                      </View>
                                    ))}
                                  </ScrollView>
                                ) : (
                                  <View style={styles.noImagesContainer}>
                                    <IconSymbol name="photo" size={32} color="#bdc3c7" />
                                    <Text style={styles.noImagesText}>
                                      No hay imágenes. Agrega hasta 5 imágenes.
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>
                          </View>
                        ))
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal para seleccionar imagen */}
      <Modal
        visible={showImagePicker}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowImagePicker(false);
          setSelectedProduct(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Imagen</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowImagePicker(false);
                  setSelectedProduct(null);
                }}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#95a5a6" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDescription}>
              Selecciona una imagen para el producto "{selectedProduct?.name}"
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonPrimary]}
                onPress={handlePickImage}
              >
                <IconSymbol name="photo" size={20} color="#fff" />
                <Text style={styles.modalButtonText}>Seleccionar de galería</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSecondary]}
                onPress={() => {
                  setShowImagePicker(false);
                  setSelectedProduct(null);
                }}
              >
                <Text style={[styles.modalButtonText, styles.modalButtonSecondaryText]}>
                  Cancelar
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  menuButton: {
    padding: 8,
    borderRadius: 8,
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
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#7f8c8d',
  },
  content: {
    flex: 1,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#e8f8f5',
    padding: 16,
    margin: 16,
    borderRadius: 12,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#16a085',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: '#2d3436',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#636e72',
    textAlign: 'center',
  },
  categoriesList: {
    padding: 16,
    gap: 16,
  },
  categorySection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  categoryHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
  },
  categoryIconPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryHeaderText: {
    flex: 1,
  },
  categoryName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  categoryProductCount: {
    fontSize: 14,
    color: '#636e72',
  },
  productsContainer: {
    padding: 12,
    gap: 12,
  },
  emptyProductsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  emptyProductsText: {
    fontSize: 14,
    color: '#95a5a6',
  },
  productCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  productHeader: {
    marginBottom: 12,
  },
  productInfo: {
    flexDirection: 'row',
    gap: 12,
  },
  productIcon: {
    fontSize: 32,
  },
  productIconPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#e9ecef',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productDetails: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  productDescription: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#16a085',
  },
  productActions: {
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    paddingTop: 12,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  imagesSection: {
    marginTop: 8,
  },
  imagesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  imagesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
  },
  addImageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#e8f8f5',
    borderWidth: 1,
    borderColor: '#16a085',
  },
  addImageButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16a085',
  },
  imagesList: {
    gap: 12,
  },
  imageItem: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 8,
    marginRight: 12,
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'space-between',
    padding: 6,
  },
  imageOrder: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  deleteImageButton: {
    alignSelf: 'flex-end',
  },
  noImagesContainer: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  noImagesText: {
    fontSize: 12,
    color: '#95a5a6',
    marginTop: 8,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  modalDescription: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 24,
    lineHeight: 20,
  },
  modalActions: {
    gap: 12,
  },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  modalButtonPrimary: {
    backgroundColor: '#16a085',
  },
  modalButtonSecondary: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  modalButtonSecondaryText: {
    color: '#2d3436',
  },
});

