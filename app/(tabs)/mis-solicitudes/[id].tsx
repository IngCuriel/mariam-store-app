import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
  Platform,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { 
  getCashExpressRequestById, 
  uploadDepositReceipt, 
  confirmDepositReceipt, 
  updateRecipientData,
  CashExpressRequest,
  getBankAccounts,
  BankAccount,
} from '@/services/cashExpressApi';
import { uploadImageToCloudinary } from '@/services/cloudinaryApi';
import { STATUS_COLORS, STATUS_LABELS, STATUS_ICONS } from '@/constants/cashExpress';
import { formatDate, formatPrice } from '@/utils/formatters';

export default function CashExpressDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<CashExpressRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  
  // Estados para el formulario de datos del remitente y destinatario
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [editingRecipientData, setEditingRecipientData] = useState(false);
  const [savingRecipientData, setSavingRecipientData] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showContactModal, setShowContactModal] = useState(false);

  const loadRequest = useCallback(async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      const requestData = await getCashExpressRequestById(id);
      setRequest(requestData);
      
      // Inicializar campos del formulario con los datos existentes (si hay)
      setSenderName(requestData.senderName || '');
      setSenderPhone(requestData.senderPhone || '');
      setRecipientName(requestData.recipientName || '');
      setRecipientPhone(requestData.recipientPhone || '');
      setRelationship(requestData.relationship || '');
      // Si hay datos guardados, no mostrar el formulario por defecto
      setEditingRecipientData(false);
      
      // Cargar cuentas bancarias
      loadBankAccounts();
    } catch (error: any) {
      console.error('Error cargando solicitud:', error);
      if (error.response?.status === 404) {
        // Solicitud no encontrada
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  const loadBankAccounts = async () => {
    try {
      const accounts = await getBankAccounts();
      setBankAccounts(accounts);
    } catch (error) {
      console.error('Error cargando cuentas bancarias:', error);
    }
  };

  const handleSaveRecipientData = async () => {
    if (!senderName.trim() || !senderPhone.trim() || !recipientName.trim() || !recipientPhone.trim() || !relationship.trim()) {
      Alert.alert('Error', 'Por favor completa todos los campos');
      return;
    }

    if (!id || !request) return;

    try {
      setSavingRecipientData(true);
      const updatedRequest = await updateRecipientData(id, {
        senderName: senderName.trim(),
        senderPhone: senderPhone.trim(),
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        relationship: relationship.trim(),
      });
      setRequest(updatedRequest);
      setEditingRecipientData(false); // Cerrar el formulario después de guardar
      Alert.alert('Éxito', 'Datos guardados exitosamente');
    } catch (error: any) {
      console.error('Error guardando datos:', error);
      Alert.alert('Error', error.response?.data?.error || 'No se pudieron guardar los datos');
    } finally {
      setSavingRecipientData(false);
    }
  };

  // Cargar cuando cambia el id
  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  // Recargar cada vez que la pantalla recibe foco (cuando se navega a ella)
  useFocusEffect(
    useCallback(() => {
      // Recargar los datos cada vez que se enfoca la pantalla
      loadRequest();
    }, [loadRequest])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRequest();
  };

  const handlePickImage = async () => {
    try {
      // Si ya hay un comprobante y el estado permite reemplazar
      if (request?.depositReceipt && (request.status === 'PENDIENTE' || request.status === 'REBOTADO')) {
        Alert.alert(
          'Comprobante ya subido',
          'Ya tienes un comprobante subido. ¿Qué deseas hacer?',
          [
            {
              text: 'Reemplazar',
              style: 'destructive',
              onPress: () => handleReplaceReceipt(),
            },
            {
              text: 'Enviar Comprobante',
              onPress: () => handleConfirmReceipt(),
            },
            {
              text: 'Cancelar',
              style: 'cancel',
            },
          ]
        );
        return;
      }
      
      // Si está en espera de confirmación, NO permitir reemplazar
      if (request?.depositReceipt && request.status === 'EN_ESPERA_CONFIRMACION') {
        Alert.alert(
          'Comprobante en Revisión',
          'Tu comprobante está siendo revisado por nuestro equipo. No puedes modificarlo hasta que sea validado o rechazado. Por favor, espera la respuesta del administrador.',
          [{ text: 'Entendido' }]
        );
        return;
      }

      // Si no hay comprobante, proceder normalmente
      await handleReplaceReceipt();
    } catch (error: any) {
      console.error('Error en handlePickImage:', error);
    }
  };

  const handleReplaceReceipt = async () => {
    try {
      // Solicitar permisos
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permisos requeridos',
          'Necesitamos acceso a tu galería para subir el comprobante.'
        );
        return;
      }

      // Abrir selector de imagen
      // Permite subir la imagen completa sin recortes (importante para comprobantes largos)
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false, // No permitir edición para mantener la imagen completa
        quality: 0.8, // Calidad ligeramente mejor para comprobantes
        base64: false,
      });

      if (result.canceled) {
        return;
      }

      if (!result.assets || !result.assets[0] || !result.assets[0].uri) {
        Alert.alert('Error', 'No se pudo obtener la imagen seleccionada.');
        return;
      }

      const asset = result.assets[0];
      
      try {
        setUploadingReceipt(true);
        
        // Subir imagen directamente a Cloudinary
        const imageUrl = await uploadImageToCloudinary(asset.uri);
        
        // Guardar URL de Cloudinary en la base de datos (solo guarda, no cambia estado)
        const updatedRequest = await uploadDepositReceipt(id!, imageUrl);
        setRequest(updatedRequest);
        Alert.alert(
          '✅ Comprobante subido',
          'Tu comprobante ha sido subido. Por favor, completa los datos del remitente y destinatario antes de enviarlo a revisión.'
        );
      } catch (error: any) {
        console.error('Error subiendo comprobante:', error);
        Alert.alert(
          'Error',
          error.message || 'No se pudo subir el comprobante. Intenta nuevamente.'
        );
      } finally {
        setUploadingReceipt(false);
      }
    } catch (error: any) {
      console.error('Error seleccionando imagen:', error);
      Alert.alert('Error', error.message || 'No se pudo seleccionar la imagen. Intenta nuevamente.');
    }
  };

  const handleConfirmReceipt = async () => {
    if (!request?.depositReceipt) {
      Alert.alert('Error', 'No hay comprobante para enviar. Por favor, sube un comprobante primero.');
      return;
    }

    // Verificar si los datos ya están guardados en el request
    const hasSavedData = request.senderName && request.recipientName && request.senderPhone && request.recipientPhone && request.relationship;
    
    // Si no hay datos guardados, verificar los datos del estado local
    if (!hasSavedData) {
      if (!senderName.trim() || !senderPhone.trim() || !recipientName.trim() || !recipientPhone.trim() || !relationship.trim()) {
        Alert.alert(
          'Datos incompletos',
          'Por favor, completa todos los datos del remitente y destinatario antes de enviar el comprobante a revisión.',
          [{ text: 'Entendido' }]
        );
        return;
      }

      // Guardar los datos antes de confirmar
      try {
        setUploadingReceipt(true);
        await updateRecipientData(id!, {
          senderName: senderName.trim(),
          senderPhone: senderPhone.trim(),
          recipientName: recipientName.trim(),
          recipientPhone: recipientPhone.trim(),
          relationship: relationship.trim(),
        });
        // Recargar la solicitud para obtener los datos actualizados
        await loadRequest();
      } catch (error: any) {
        console.error('Error guardando datos:', error);
        Alert.alert(
          'Error',
          error.response?.data?.error || 'No se pudieron guardar los datos. Por favor, intenta nuevamente.'
        );
        setUploadingReceipt(false);
        return;
      }
    }

    // Confirmar antes de enviar
    Alert.alert(
      'Enviar Comprobante',
      '¿Estás seguro de que deseas enviar este comprobante a revisión? Una vez enviado, no podrás modificarlo hasta que sea revisado.',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Enviar',
          onPress: async () => {
            try {
              setUploadingReceipt(true);
              
              // Confirmar el comprobante (cambia el estado a EN_ESPERA_CONFIRMACION)
              const updatedRequest = await confirmDepositReceipt(id!);
              setRequest(updatedRequest);
              Alert.alert(
                '✅ Comprobante enviado',
                'Tu comprobante ha sido enviado a revisión. Te notificaremos cuando sea validado.'
              );
            } catch (error: any) {
              console.error('Error enviando comprobante:', error);
              Alert.alert(
                'Error',
                error.response?.data?.error || error.message || 'No se pudo enviar el comprobante. Intenta nuevamente.'
              );
            } finally {
              setUploadingReceipt(false);
            }
          },
        },
      ]
    );
  };


  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            <IconSymbol name="chevron.left" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Detalle de Solicitud</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
          <Text style={styles.loadingText}>Cargando solicitud...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!request) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            <IconSymbol name="chevron.left" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Detalle de Solicitud</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorContainer}>
          <IconSymbol name="exclamationmark.triangle.fill" size={64} color="#e74c3c" />
          <Text style={styles.errorTitle}>Solicitud no encontrada</Text>
          <Text style={styles.errorText}>
            La solicitud que buscas no existe o no tienes permiso para verla.
          </Text>
          <TouchableOpacity
            style={styles.backButtonError}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        >
          <IconSymbol name="chevron.left" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle de Solicitud</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Estado y Folio */}
        <View style={styles.statusCard}>
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[request.status] + '20' }]}>
            <IconSymbol
              name={STATUS_ICONS[request.status] as any}
              size={24}
              color={STATUS_COLORS[request.status]}
            />
            <Text style={[styles.statusText, { color: STATUS_COLORS[request.status] }]}>
              {STATUS_LABELS[request.status]}
            </Text>
          </View>
          {request.folio && (
            <Text style={styles.folio}>Folio: {request.folio}</Text>
          )}
        </View>

        {/* Información General */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información de la Solicitud</Text>
          <View style={styles.infoRow}>
            <IconSymbol name="calendar" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Fecha de creación</Text>
              <Text style={styles.infoValue}>{formatDate(request.createdAt)}</Text>
            </View>
          </View>
          {request.receiptSentAt && (
            <View style={styles.infoRow}>
              <IconSymbol name="paperplane.fill" size={20} color="#3498db" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Comprobante enviado</Text>
                <Text style={styles.infoValue}>{formatDate(request.receiptSentAt)}</Text>
              </View>
            </View>
          )}
          {request.depositValidatedAt && (
            <View style={styles.infoRow}>
              <IconSymbol name="checkmark.circle.fill" size={20} color="#2ecc71" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Depósito validado</Text>
                <Text style={styles.infoValue}>{formatDate(request.depositValidatedAt)}</Text>
              </View>
            </View>
          )}
          {request.deliveredAt && (
            <View style={styles.infoRow}>
              <IconSymbol name="checkmark.seal.fill" size={20} color="#27ae60" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Entregado</Text>
                <Text style={styles.infoValue}>{formatDate(request.deliveredAt)}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Fecha Estimada de Entrega - Mientras no esté validada */}
        {request.status !== 'DEPOSITO_VALIDADO' && request.status !== 'ENTREGADO' && request.status !== 'CANCELADO' && request.estimatedDeliveryDate && (
          <View style={styles.estimatedCard}>
            <View style={styles.estimatedCardHeader}>
              <View style={styles.estimatedIconContainer}>
                <IconSymbol name="clock.fill" size={32} color="#fff" />
              </View>
              <View style={styles.estimatedCardContent}>
                <Text style={styles.estimatedCardTitle}>📅 Fecha Estimada de Entrega</Text>
                <Text style={styles.estimatedCardSubtitle}>
                  Fecha estimada basada en la capacidad operativa
                </Text>
              </View>
            </View>
            <View style={styles.estimatedDateContainer}>
              <View style={styles.estimatedDateRow}>
                <IconSymbol name="calendar" size={24} color="#3498db" />
                <View style={styles.estimatedDateContent}>
                  <Text style={styles.estimatedDateLabel}>Fecha estimada:</Text>
                  <Text style={styles.estimatedDateValue}>
                    {formatDate(request.estimatedDeliveryDate)}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.estimatedMessageContainer}>
              <IconSymbol name="info.circle.fill" size={18} color="#f39c12" />
              <Text style={styles.estimatedMessage}>
                Esta fecha es una estimación y puede variar según el proceso de validación del depósito.
              </Text>
            </View>
          </View>
        )}

        {/* Fecha de Disponibilidad - Sección Destacada */}
        {request.status === 'DEPOSITO_VALIDADO' && request.availableFrom && (
          <View style={styles.availableCard}>
            <View style={styles.availableCardHeader}>
              <View style={styles.availableIconContainer}>
                <IconSymbol name="checkmark.circle.fill" size={32} color="#fff" />
              </View>
              <View style={styles.availableCardContent}>
                <Text style={styles.availableCardTitle}>✅ Depósito Validado</Text>
                <Text style={styles.availableCardSubtitle}>
                  Tu dinero está listo para recoger
                </Text>
              </View>
            </View>
            <View style={styles.availableDateContainer}>
              <View style={styles.availableDateRow}>
                <IconSymbol name="calendar" size={24} color="#2ecc71" />
                <View style={styles.availableDateContent}>
                  <Text style={styles.availableDateLabel}>Disponible desde:</Text>
                  <Text style={styles.availableDateValue}>
                    {formatDate(request.availableFrom)}
                  </Text>
                </View>
              </View>
            </View>
            {request.recipientName ? (
              <View style={styles.availableMessageContainer}>
                <IconSymbol name="info.circle.fill" size={18} color="#f39c12" />
                <Text style={styles.availableMessage}>
                  Informa a {request.recipientName} que puede pasar a recoger el dinero apartir de la fecha y hora indicada.
                </Text>
              </View>
            ) : (
              <View style={styles.availableMessageContainer}>
                <IconSymbol name="info.circle.fill" size={18} color="#f39c12" />
                <Text style={styles.availableMessage}>
                  Completa los datos del remitente y destinatario para continuar con la entrega.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Formulario para completar datos del remitente y destinatario */}
        {/* Mostrar cuando hay comprobante subido y faltan datos (PENDIENTE, REBOTADO), cuando está validado y faltan datos, o cuando se está editando */}
        {(((request.status === 'PENDIENTE' || request.status === 'REBOTADO') && request.depositReceipt && (!request.senderName || editingRecipientData)) ||
         (request.status === 'DEPOSITO_VALIDADO' && !request.senderName)) && (
          <View style={styles.recipientDataForm}>
            <View style={styles.formHeader}>
              <IconSymbol name="person.fill" size={24} color="#0984e3" />
              <Text style={styles.formTitle}>
                {request.status === 'DEPOSITO_VALIDADO' 
                  ? 'Completar Datos de Entrega' 
                  : 'Datos del Remitente y Destinatario'}
              </Text>
            </View>
            <Text style={styles.formDescription}>
              {request.status === 'DEPOSITO_VALIDADO'
                ? 'Por favor, proporciona los datos del remitente y destinatario para proceder con la entrega.'
                : 'Completa los datos del remitente y destinatario antes de enviar el comprobante a revisión. Todos los campos son obligatorios.'}
            </Text>

            {/* Datos del Remitente */}
            <View style={styles.formSection}>
              <Text style={styles.formSectionTitle}>👤 Datos del Remitente</Text>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombre completo *</Text>
                <TextInput
                  style={styles.input}
                  value={senderName}
                  onChangeText={setSenderName}
                  placeholder="Ej: Juan Pérez"
                  placeholderTextColor="#999"
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Teléfono *</Text>
                <TextInput
                  style={styles.input}
                  value={senderPhone}
                  onChangeText={setSenderPhone}
                  placeholder="Ej: 9991234567"
                  placeholderTextColor="#999"
                  keyboardType="phone-pad"
                  maxLength={10}
                />
              </View>
            </View>

            {/* Datos del Destinatario */}
            <View style={styles.formSection}>
              <Text style={styles.formSectionTitle}>📬 Datos del Destinatario</Text>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombre completo *</Text>
                <TextInput
                  style={styles.input}
                  value={recipientName}
                  onChangeText={setRecipientName}
                  placeholder="Ej: María González"
                  placeholderTextColor="#999"
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Teléfono *</Text>
                <TextInput
                  style={styles.input}
                  value={recipientPhone}
                  onChangeText={setRecipientPhone}
                  placeholder="Ej: 9991234567"
                  placeholderTextColor="#999"
                  keyboardType="phone-pad"
                  maxLength={10}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Relación con el destinatario *</Text>
                <TextInput
                  style={styles.input}
                  value={relationship}
                  onChangeText={setRelationship}
                  placeholder="Ej: Hermano, Madre, Hijo, etc."
                  placeholderTextColor="#999"
                />
              </View>
            </View>

            <View style={styles.formActions}>
              {editingRecipientData && (
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    setEditingRecipientData(false);
                    // Restaurar valores originales
                    setSenderName(request.senderName || '');
                    setSenderPhone(request.senderPhone || '');
                    setRecipientName(request.recipientName || '');
                    setRecipientPhone(request.recipientPhone || '');
                    setRelationship(request.relationship || '');
                  }}
                  disabled={savingRecipientData}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.saveButton, 
                  (savingRecipientData || !senderName.trim() || !senderPhone.trim() || !recipientName.trim() || !recipientPhone.trim() || !relationship.trim()) && styles.saveButtonDisabled
                ]}
                onPress={handleSaveRecipientData}
                disabled={savingRecipientData || !senderName.trim() || !senderPhone.trim() || !recipientName.trim() || !recipientPhone.trim() || !relationship.trim()}
              >
                {savingRecipientData ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <IconSymbol name="checkmark.circle.fill" size={20} color="#fff" />
                    <Text style={styles.saveButtonText}>
                      {request.status === 'DEPOSITO_VALIDADO' ? 'Guardar Datos' : 'Guardar Datos'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Motivo de Rechazo */}
        {request.status === 'REBOTADO' && request.rejectionReason && (
          <View style={styles.rejectionCard}>
            <View style={styles.rejectionHeader}>
              <IconSymbol name="exclamationmark.triangle.fill" size={24} color="#e74c3c" />
              <Text style={styles.rejectionTitle}>Solicitud Rebotada</Text>
            </View>
            <Text style={styles.rejectionText}>{request.rejectionReason}</Text>
            <Text style={styles.rejectionSubtext}>
              Por favor, corrige los datos y vuelve a subir el comprobante.
            </Text>
          </View>
        )}

        {/* Cuentas Bancarias - Siempre mostrar cuando está pendiente */}
        {request.status === 'PENDIENTE' && (
          <View style={styles.bankAccountsCard}>
            <Text style={styles.bankAccountsTitle}>💳 Cuentas para Depósito</Text>
            {bankAccounts.length === 0 ? (
              <View style={styles.noAccountsCard}>
                <IconSymbol name="creditcard" size={32} color="#bdc3c7" />
                <Text style={styles.noAccountsText}>
                  No hay cuentas configuradas. Contacta al administrador.
                </Text>
                <TouchableOpacity
                  style={styles.contactButton}
                  onPress={() => setShowContactModal(true)}
                >
                  <IconSymbol name="envelope.fill" size={18} color="#0984e3" />
                  <Text style={styles.contactButtonText}>Ver Datos de Contacto</Text>
                </TouchableOpacity>
              </View>
            ) : (
              bankAccounts.map((account, index) => (
                <View key={account.id} style={styles.bankAccountItem}>
                  <View style={styles.bankAccountItemHeader}>
                    <IconSymbol 
                      name="creditcard.fill" 
                      size={20} 
                      color={index % 2 === 0 ? "#0984e3" : "#e74c3c"} 
                    />
                    <Text style={styles.bankAccountName}>
                      {account.bankName || 'Banco'}
                    </Text>
                  </View>
                  {account.beneficiaryName && (
                    <Text style={styles.bankAccountBeneficiary}>
                      Beneficiario: {account.beneficiaryName}
                    </Text>
                  )}
                  <Text style={styles.bankAccountDetail} selectable>
                    {account.accountNumber}
                    {account.clabe && ` | CLABE: ${account.clabe}`}
                  </Text>
                  {account.concept && (
                    <Text style={styles.bankAccountConcept}>
                      Concepto: {account.concept}
                    </Text>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {/* Comprobante de Depósito */}
        {request.depositReceipt ? (
          <View style={styles.receiptCard}>
            <View style={styles.receiptHeader}>
              <IconSymbol name="checkmark.circle.fill" size={20} color="#2ecc71" />
              <Text style={styles.receiptTitle}>Comprobante Subido</Text>
            </View>
            <View style={styles.receiptImageContainer}>
              <Image
                source={{ uri: request.depositReceipt }}
                style={styles.receiptImage}
                resizeMode="contain"
              />
            </View>
            {/* Botón de acción: Reemplazar */}
            {/* Solo mostrar cuando el estado permite modificar el comprobante */}
            {(request.status === 'PENDIENTE' || request.status === 'REBOTADO') && (
              <View style={styles.receiptActions}>
                <TouchableOpacity
                  style={styles.replaceReceiptButton}
                  onPress={handlePickImage}
                  disabled={uploadingReceipt}
                >
                  {uploadingReceipt ? (
                    <ActivityIndicator color="#0984e3" />
                  ) : (
                    <>
                      <IconSymbol name="photo" size={18} color="#0984e3" />
                      <Text style={styles.replaceReceiptText}>Reemplazar Comprobante</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
            
            {/* Si está en espera de confirmación, NO permitir reemplazar */}
            {/* El comprobante está siendo revisado por el admin */}
          </View>
        ) : (request.status === 'PENDIENTE' || request.status === 'REBOTADO') && (
          <TouchableOpacity
            style={styles.uploadReceiptButton}
            onPress={handlePickImage}
            disabled={uploadingReceipt}
          >
            {uploadingReceipt ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconSymbol name="photo" size={20} color="#fff" />
                <Text style={styles.uploadReceiptText}>Subir Comprobante de Depósito</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Mensajes de estado - Consolidados y simplificados */}
        {request.status === 'EN_ESPERA_CONFIRMACION' && (
          <View style={styles.statusMessageCard}>
            <IconSymbol name="hourglass" size={20} color="#3498db" />
            <Text style={styles.statusMessageText}>
              Tu comprobante está en revisión. Te notificaremos cuando sea validado.
            </Text>
          </View>
        )}

        {request.status === 'REBOTADO' && request.rejectionReason && (
          <View style={styles.rejectionCard}>
            <IconSymbol name="xmark.circle.fill" size={20} color="#e74c3c" />
            <Text style={styles.rejectionTitle}>Solicitud Rechazada</Text>
            <Text style={styles.rejectionText}>{request.rejectionReason}</Text>
            <Text style={styles.rejectionSubtext}>
              Sube un nuevo comprobante para continuar.
            </Text>
          </View>
        )}

        {/* Datos del Remitente y Destinatario - Solo mostrar si existen Y hay comprobante Y no se está editando */}
        {(request.senderName || request.recipientName) && request.depositReceipt && !editingRecipientData && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderWithButton}>
              <Text style={styles.sectionTitle}>Datos de Entrega</Text>
              {/* Botón para editar datos cuando el estado lo permite */}
              {(request.status === 'PENDIENTE' || request.status === 'REBOTADO') && (
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => setEditingRecipientData(true)}
                >
                  <IconSymbol name="pencil" size={16} color="#0984e3" />
                  <Text style={styles.editButtonText}>Editar</Text>
                </TouchableOpacity>
              )}
            </View>
            
            {request.senderName && (
              <>
                <View style={styles.subsectionHeader}>
                  <IconSymbol name="person.fill" size={18} color="#0984e3" />
                  <Text style={styles.subsectionTitle}>Remitente</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nombre:</Text>
                  <Text style={styles.infoValue}>{request.senderName}</Text>
                </View>
                {request.senderPhone && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Teléfono:</Text>
                    <Text style={styles.infoValue}>{request.senderPhone}</Text>
                  </View>
                )}
              </>
            )}

            {request.recipientName && (
              <>
                {request.senderName && <View style={styles.sectionDivider} />}
                <View style={styles.subsectionHeader}>
                  <IconSymbol name="person.2.fill" size={18} color="#0984e3" />
                  <Text style={styles.subsectionTitle}>Destinatario</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nombre:</Text>
                  <Text style={styles.infoValue}>{request.recipientName}</Text>
                </View>
                {request.recipientPhone && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Teléfono:</Text>
                    <Text style={styles.infoValue}>{request.recipientPhone}</Text>
                  </View>
                )}
                {request.relationship && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Relación:</Text>
                    <Text style={styles.infoValue}>{request.relationship}</Text>
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* Resumen Financiero */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Resumen del Envío</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Monto a enviar</Text>
            <Text style={styles.summaryValue}>{formatPrice(request.amount)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Comisión</Text>
            <Text style={styles.summaryValue}>{formatPrice(request.commission)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTotalLabel}>Total a depositar</Text>
            <Text style={styles.summaryTotalValue}>
              {formatPrice(request.totalToDeposit)}
            </Text>
          </View>
        </View>

        {/* Botón para enviar comprobante - Aparece al final cuando hay comprobante y datos completos */}
        {(request.status === 'PENDIENTE' || request.status === 'REBOTADO') && request.depositReceipt && request.senderName && request.recipientName && !editingRecipientData && (
          <TouchableOpacity
            style={styles.sendReceiptButton}
            onPress={handleConfirmReceipt}
            disabled={uploadingReceipt}
          >
            {uploadingReceipt ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconSymbol name="paperplane.fill" size={20} color="#fff" />
                <Text style={styles.sendReceiptButtonText}>Enviar Comprobante a Validar</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Información adicional */}
        {/*<View style={styles.infoCard}>
          <IconSymbol name="info.circle.fill" size={20} color="#0984e3" />
          <Text style={styles.infoCardText}>
            {request.status === 'PENDIENTE' && 'Tu solicitud está pendiente. Realiza el depósito del total indicado y sube el comprobante. Una vez validado, el dinero será entregado al destinatario.'}
            {request.status === 'REBOTADO' && 'Tu solicitud fue rebotada. Revisa el motivo y corrige los datos necesarios.'}
            {request.status === 'EN_ESPERA_CONFIRMACION' && 'Tu depósito está siendo revisado por nuestro equipo. Te notificaremos cuando sea validado.'}
            {request.status === 'DEPOSITO_VALIDADO' && request.availableFrom && `Tu depósito ha sido validado. El dinero estará disponible desde ${formatDate(request.availableFrom)}.`}
            {request.status === 'ENTREGADO' && 'El dinero ha sido entregado exitosamente al destinatario. ¡Gracias por usar Efectivo Express!'}
            {request.status === 'CANCELADO' && 'Esta solicitud ha sido cancelada. Si tienes dudas, contacta a la tienda.'}
          </Text>
        </View>*/}

        {/* Instrucciones simplificadas - Solo cuando es necesario */}
        {(request.status === 'PENDIENTE' || request.status === 'REBOTADO') && !request.depositReceipt && (
          <View style={styles.instructionsCard}>
            <IconSymbol name="info.circle.fill" size={20} color="#f39c12" />
            <Text style={styles.instructionsText}>
              Realiza el depósito del total indicado y sube el comprobante para continuar.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Modal de Contacto del Administrador */}
      <Modal
        visible={showContactModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowContactModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>📞 Datos de Contacto</Text>
              <TouchableOpacity
                onPress={() => setShowContactModal(false)}
                style={styles.modalCloseButton}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#95a5a6" />
              </TouchableOpacity>
            </View>

            <View style={styles.contactModalBody}>
              <Text style={styles.contactModalDescription}>
                Para cualquier duda o consulta, puedes contactarnos a través de:
              </Text>

              <TouchableOpacity
                style={styles.contactItem}
                onPress={() => {
                  Linking.openURL('mailto:minisuper.curiel@gmail.com?subject=Consulta Efectivo Express');
                }}
              >
                <View style={styles.contactItemIcon}>
                  <IconSymbol name="envelope.fill" size={24} color="#0984e3" />
                </View>
                <View style={styles.contactItemContent}>
                  <Text style={styles.contactItemLabel}>Correo Electrónico</Text>
                  <Text style={styles.contactItemValue}>minisuper.curiel@gmail.com</Text>
                </View>
                <IconSymbol name="chevron.right" size={20} color="#95a5a6" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.contactItem}
                onPress={() => {
                  Linking.openURL('https://www.facebook.com/minisuper.curiel');
                }}
              >
                <View style={styles.contactItemIcon}>
                  <IconSymbol name="link" size={24} color="#1877f2" />
                </View>
                <View style={styles.contactItemContent}>
                  <Text style={styles.contactItemLabel}>Facebook</Text>
                  <Text style={styles.contactItemValue}>MiniSuper Curiel</Text>
                </View>
                <IconSymbol name="chevron.right" size={20} color="#95a5a6" />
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
    backgroundColor: '#f7f7f7',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    flex: 1,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#636e72',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2d3436',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#636e72',
    textAlign: 'center',
    marginBottom: 24,
  },
  backButtonError: {
    backgroundColor: '#0984e3',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  statusCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    gap: 8,
    marginBottom: 12,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
  },
  folio: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '500',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionHeaderWithButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    flex: 1,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#e8f4f8',
    borderWidth: 1,
    borderColor: '#0984e3',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0984e3',
  },
  subsectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0984e3',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '600',
    minWidth: 80,
  },
  infoValue: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '500',
    flex: 1,
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#636e72',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 12,
  },
  summaryTotalLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  summaryTotalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  bankAccountItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  bankAccountBeneficiary: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 6,
    fontWeight: '600',
  },
  bankAccountConcept: {
    fontSize: 12,
    color: '#636e72',
    marginTop: 6,
    fontStyle: 'italic',
  },
  noAccountsCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  noAccountsText: {
    fontSize: 14,
    color: '#636e72',
    marginTop: 12,
    textAlign: 'center',
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: '#0984e3',
    borderRadius: 8,
  },
  contactButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  modalCloseButton: {
    padding: 4,
  },
  contactModalBody: {
    padding: 20,
  },
  contactModalDescription: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 20,
    lineHeight: 20,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  contactItemIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e8f4f8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contactItemContent: {
    flex: 1,
  },
  contactItemLabel: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
    fontWeight: '600',
  },
  contactItemValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '500',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#e8f4f8',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  infoCardText: {
    flex: 1,
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 20,
  },
  instructionsCard: {
    backgroundColor: '#fff3cd',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  instructionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#856404',
  },
  instructionsContent: {
    paddingLeft: 28,
  },
  instructionsText: {
    fontSize: 14,
    color: '#856404',
    lineHeight: 22,
  },
  rejectionCard: {
    backgroundColor: '#fee',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e74c3c',
    gap: 8,
  },
  rejectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  rejectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#e74c3c',
    marginTop: 4,
  },
  rejectionText: {
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 20,
  },
  rejectionSubtext: {
    fontSize: 13,
    color: '#636e72',
    fontStyle: 'italic',
    marginTop: 4,
  },
  bankAccountsCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bankAccountsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 12,
  },
  bankAccountItem: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  bankAccountName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0984e3',
    marginBottom: 6,
  },
  bankAccountDetail: {
    fontSize: 13,
    color: '#2d3436',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    lineHeight: 18,
  },
  receiptCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  receiptTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  receiptImageContainer: {
    width: '100%',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: 12,
    padding: 8,
  },
  receiptImage: {
    width: '100%',
    minHeight: 200,
    maxHeight: 800, // Altura máxima mayor para comprobantes largos
    resizeMode: 'contain', // Asegura que la imagen completa se muestre
  },
  receiptActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  replaceReceiptButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0984e3',
  },
  replaceReceiptText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0984e3',
  },
  confirmReceiptButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#2ecc71',
    borderRadius: 8,
  },
  confirmReceiptButtonDisabled: {
    backgroundColor: '#bdc3c7',
    opacity: 0.6,
  },
  confirmReceiptText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  statusMessageCard: {
    flexDirection: 'row',
    backgroundColor: '#e3f2fd',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#3498db',
  },
  statusMessageContent: {
    flex: 1,
  },
  statusMessageTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  statusMessageText: {
    fontSize: 14,
    color: '#636e72',
    lineHeight: 20,
  },
  uploadReceiptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0984e3',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  uploadReceiptText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  availableCard: {
    backgroundColor: '#e8f5e9',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#2ecc71',
    shadowColor: '#2ecc71',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  availableCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  availableIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2ecc71',
    justifyContent: 'center',
    alignItems: 'center',
  },
  availableCardContent: {
    flex: 1,
  },
  availableCardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#27ae60',
    marginBottom: 4,
  },
  availableCardSubtitle: {
    fontSize: 14,
    color: '#636e72',
  },
  availableDateContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  availableDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  availableDateContent: {
    flex: 1,
  },
  availableDateLabel: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
    fontWeight: '600',
  },
  availableDateValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2ecc71',
  },
  availableMessageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#f39c12',
  },
  availableMessage: {
    flex: 1,
    fontSize: 14,
    color: '#856404',
    lineHeight: 20,
  },
  estimatedCard: {
    backgroundColor: '#e3f2fd',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#3498db',
    shadowColor: '#3498db',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  estimatedCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  estimatedIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#3498db',
    justifyContent: 'center',
    alignItems: 'center',
  },
  estimatedCardContent: {
    flex: 1,
  },
  estimatedCardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2980b9',
    marginBottom: 4,
  },
  estimatedCardSubtitle: {
    fontSize: 14,
    color: '#636e72',
  },
  estimatedDateContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  estimatedDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  estimatedDateContent: {
    flex: 1,
  },
  estimatedDateLabel: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
    fontWeight: '600',
  },
  estimatedDateValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3498db',
  },
  estimatedMessageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#f39c12',
  },
  estimatedMessage: {
    flex: 1,
    fontSize: 14,
    color: '#856404',
    lineHeight: 20,
  },
  recipientDataForm: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  formDescription: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 20,
    lineHeight: 20,
  },
  formSection: {
    marginBottom: 24,
  },
  formSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2d3436',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
    color: '#2d3436',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#636e72',
  },
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0984e3',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  sendReceiptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2ecc71',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 10,
    shadowColor: '#2ecc71',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  sendReceiptButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
});

