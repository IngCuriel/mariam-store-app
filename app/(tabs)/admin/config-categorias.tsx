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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SideMenu } from '@/components/side-menu';
import { useAuth } from '@/contexts/AuthContext';
import { getAllCategories, updateCategory, Category } from '@/services/productsApi';
import { uploadImageToCloudinary } from '@/services/cloudinaryApi';
import * as ImagePicker from 'expo-image-picker';

export default function ConfigCategoriasScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [showImagePicker, setShowImagePicker] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      // Cargar TODAS las categorías (sin filtro showInStore) para que el admin vea todas
      const categoriesData = await getAllCategories();
      // Ordenar por nombre para mejor visualización
      const sortedCategories = [...categoriesData].sort((a, b) => 
        a.name.localeCompare(b.name)
      );
      setCategories(sortedCategories);
    } catch (error: any) {
      console.error('Error cargando categorías:', error);
      Alert.alert('Error', 'No se pudieron cargar las categorías');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) {
        loadCategories();
      }
    }, [isAdmin, loadCategories])
  );

  const handleToggleShowInStore = async (category: Category) => {
    try {
      setSaving(category.id);
      const newShowInStore = !category.showInStore;
      
      console.log(`🔄 Actualizando categoría ${category.id} (${category.name}): showInStore = ${newShowInStore}`);
      
      const response = await updateCategory(category.id, {
        showInStore: newShowInStore,
      });
      
      console.log('✅ Categoría actualizada:', response);
      
      // Actualizar la categoría en el estado local con el valor correcto
      setCategories(prev =>
        prev.map(cat => 
          cat.id === category.id 
            ? { ...cat, showInStore: newShowInStore, ...response }
            : cat
        )
      );
      
      // Mostrar confirmación
      Alert.alert(
        'Éxito',
        `La categoría "${category.name}" ${newShowInStore ? 'ahora se muestra' : 'ya no se muestra'} en la tienda online`,
        [{ text: 'OK' }]
      );
    } catch (error: any) {
      console.error('❌ Error actualizando categoría:', error);
      const errorMessage = error.response?.data?.error || error.message || 'No se pudo actualizar la categoría';
      Alert.alert('Error', errorMessage);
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

      if (!result.canceled && result.assets[0] && selectedCategory) {
        await handleUploadImage(result.assets[0].uri, selectedCategory);
      }
    } catch (error: any) {
      console.error('Error seleccionando imagen:', error);
      Alert.alert('Error', 'No se pudo seleccionar la imagen');
    }
  };

  const handleUploadImage = async (imageUri: string, category: Category) => {
    try {
      setUploadingImage(category.id);
      
      // Subir imagen a Cloudinary en la carpeta de categorías
      const imageUrl = await uploadImageToCloudinary(imageUri, 'category-images');
      
      // Actualizar categoría con la nueva imagen
      const updated = await updateCategory(category.id, {
        image: imageUrl,
      });
      
      // Actualizar la categoría en el estado local
      setCategories(prev =>
        prev.map(cat => (cat.id === category.id ? updated : cat))
      );
      
      setShowImagePicker(false);
      setSelectedCategory(null);
      Alert.alert('Éxito', 'Imagen actualizada correctamente');
    } catch (error: any) {
      console.error('Error subiendo imagen:', error);
      Alert.alert('Error', 'No se pudo subir la imagen');
    } finally {
      setUploadingImage(null);
    }
  };

  const handleRemoveImage = async (category: Category) => {
    Alert.alert(
      'Eliminar imagen',
      '¿Estás seguro de que deseas eliminar la imagen de esta categoría?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setSaving(category.id);
              const updated = await updateCategory(category.id, {
                image: null,
              });
              
              setCategories(prev =>
                prev.map(cat => (cat.id === category.id ? updated : cat))
              );
            } catch (error: any) {
              console.error('Error eliminando imagen:', error);
              Alert.alert('Error', 'No se pudo eliminar la imagen');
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

  if (loading) {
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
          <Text style={styles.headerTitle}>Configuración de Categorías</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#9b59b6" />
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
        <Text style={styles.headerTitle}>Configuración de Categorías</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.infoCard}>
          <IconSymbol name="info.circle.fill" size={24} color="#0984e3" />
          <Text style={styles.infoText}>
            Configura qué categorías se muestran en la tienda en línea. Puedes cambiar la visibilidad y agregar imágenes para cada categoría.
          </Text>
        </View>

        {categories.length === 0 ? (
          <View style={styles.emptyContainer}>
            <IconSymbol name="rectangle.3.group" size={64} color="#bdc3c7" />
            <Text style={styles.emptyTitle}>No hay categorías</Text>
            <Text style={styles.emptyText}>
              No se encontraron categorías en el sistema
            </Text>
          </View>
        ) : (
          <View style={styles.categoriesList}>
            {categories.map((category) => (
              <View key={category.id} style={styles.categoryCard}>
                <View style={styles.categoryHeader}>
                  <View style={styles.categoryInfo}>
                    {category.image ? (
                      <Image
                        source={{ uri: category.image }}
                        style={styles.categoryImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.categoryImagePlaceholder}>
                        <IconSymbol name="photo" size={32} color="#95a5a6" />
                      </View>
                    )}
                    <View style={styles.categoryDetails}>
                      <View style={styles.categoryNameRow}>
                        <Text style={styles.categoryName}>{category.name}</Text>
                        {category.branch && (
                          <View style={styles.branchBadge}>
                            <Text style={styles.branchBadgeText}>{category.branch}</Text>
                          </View>
                        )}
                      </View>
                      {category.description && (
                        <Text style={styles.categoryDescription} numberOfLines={2}>
                          {category.description}
                        </Text>
                      )}
                      <Text style={styles.categoryId}>ID: {category.id.substring(0, 8)}...</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.categoryActions}>
                  <View style={styles.switchContainer}>
                    <Text style={styles.switchLabel}>Mostrar en tienda</Text>
                    <Switch
                      value={category.showInStore}
                      onValueChange={() => handleToggleShowInStore(category)}
                      disabled={saving === category.id}
                      trackColor={{ false: '#bdc3c7', true: '#9b59b6' }}
                      thumbColor={category.showInStore ? '#fff' : '#f4f3f4'}
                    />
                  </View>

                  <View style={styles.imageActions}>
                    <TouchableOpacity
                      style={styles.imageButton}
                      onPress={() => {
                        setSelectedCategory(category);
                        setShowImagePicker(true);
                      }}
                      disabled={uploadingImage === category.id}
                    >
                      {uploadingImage === category.id ? (
                        <ActivityIndicator size="small" color="#9b59b6" />
                      ) : (
                        <>
                          <IconSymbol name="photo" size={18} color="#9b59b6" />
                          <Text style={styles.imageButtonText}>
                            {category.image ? 'Cambiar imagen' : 'Agregar imagen'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>

                    {category.image && (
                      <TouchableOpacity
                        style={[styles.imageButton, styles.removeImageButton]}
                        onPress={() => handleRemoveImage(category)}
                        disabled={saving === category.id}
                      >
                        <IconSymbol name="xmark.circle.fill" size={18} color="#e74c3c" />
                        <Text style={[styles.imageButtonText, styles.removeImageButtonText]}>
                          Eliminar
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            ))}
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
          setSelectedCategory(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Imagen</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowImagePicker(false);
                  setSelectedCategory(null);
                }}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#95a5a6" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalDescription}>
              Selecciona una imagen para la categoría "{selectedCategory?.name}"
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
                  setSelectedCategory(null);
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
    backgroundColor: '#e8f4f8',
    padding: 16,
    margin: 16,
    borderRadius: 12,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#0984e3',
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
  categoryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryHeader: {
    marginBottom: 16,
  },
  categoryInfo: {
    flexDirection: 'row',
    gap: 12,
  },
  categoryImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
  },
  categoryImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  categoryDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  categoryNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  categoryName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    flex: 1,
    minWidth: 100,
  },
  branchBadge: {
    backgroundColor: '#e8f4f8',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#0984e3',
  },
  branchBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0984e3',
  },
  categoryDescription: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 4,
  },
  categoryId: {
    fontSize: 10,
    color: '#95a5a6',
    fontFamily: 'monospace',
    marginTop: 4,
  },
  categoryActions: {
    gap: 12,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    paddingTop: 12,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  imageActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  imageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#9b59b6',
  },
  removeImageButton: {
    backgroundColor: '#fee',
    borderColor: '#e74c3c',
  },
  imageButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9b59b6',
  },
  removeImageButtonText: {
    color: '#e74c3c',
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
    backgroundColor: '#9b59b6',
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

