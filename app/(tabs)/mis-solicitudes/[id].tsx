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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { getCashExpressRequestById, uploadDepositReceipt, confirmDepositReceipt, CashExpressRequest } from '@/services/cashExpressApi';
import { uploadImageToCloudinary } from '@/services/cloudinaryApi';

const STATUS_COLORS: Record<string, string> = {
  PENDIENTE: '#f39c12',
  EN_ESPERA_CONFIRMACION: '#3498db',
  REBOTADO: '#e74c3c',
  DEPOSITO_VALIDADO: '#2ecc71',
  ENTREGADO: '#27ae60',
  CANCELADO: '#95a5a6',
};

const STATUS_LABELS: Record<string, string> = {
  PENDIENTE: 'Pendiente de Depósito',
  EN_ESPERA_CONFIRMACION: 'En Espera de Confirmación',
  REBOTADO: 'Rechazado',
  DEPOSITO_VALIDADO: 'Depósito Validado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

const STATUS_ICONS: Record<string, string> = {
  PENDIENTE: 'clock.fill',
  EN_ESPERA_CONFIRMACION: 'hourglass',
  REBOTADO: 'xmark.circle.fill',
  DEPOSITO_VALIDADO: 'checkmark.circle.fill',
  ENTREGADO: 'checkmark.seal.fill',
  CANCELADO: 'xmark.circle.fill',
};

// Números de cuenta bancaria (dummy)
const BANK_ACCOUNTS = {
  bancoppel: {
    name: 'BanCoppel',
    account: '4169 1601 0000 0000',
    clabe: '137 110 0000 0000 0000',
  },
  bancoAzteca: {
    name: 'Banco Azteca',
    account: '1234 5678 9012 3456',
    clabe: '127 180 0000 0000 0000',
  },
};

export default function CashExpressDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<CashExpressRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  const loadRequest = useCallback(async () => {
    if (!id) return;
    
    try {
      setLoading(true);
      const requestData = await getCashExpressRequestById(id);
      setRequest(requestData);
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
          'Tu comprobante ha sido subido. Ahora puedes revisarlo y presionar "Enviar Comprobante" para enviarlo a revisión.'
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

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString('es-MX', {
        timeZone: 'America/Mexico_City',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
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
            <View style={styles.availableMessageContainer}>
              <IconSymbol name="info.circle.fill" size={18} color="#f39c12" />
              <Text style={styles.availableMessage}>
                Informa a {request.recipientName} que puede pasar a recoger el dinero en la fecha y hora indicada.
              </Text>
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

        {/* Cuentas Bancarias (si está pendiente o rebotada) */}
        {(request.status === 'PENDIENTE' || request.status === 'REBOTADO') && (
          <View style={styles.bankAccountsCard}>
            <View style={styles.bankAccountsHeader}>
              <IconSymbol name="creditcard.fill" size={20} color="#0984e3" />
              <Text style={styles.bankAccountsTitle}>Cuentas para Depósito</Text>
            </View>
            <View style={styles.bankAccountItem}>
              <Text style={styles.bankAccountName}>{BANK_ACCOUNTS.bancoppel.name}</Text>
              <Text style={styles.bankAccountDetail} selectable>
                Cuenta: {BANK_ACCOUNTS.bancoppel.account}
              </Text>
              <Text style={styles.bankAccountDetail} selectable>
                CLABE: {BANK_ACCOUNTS.bancoppel.clabe}
              </Text>
            </View>
            <View style={styles.bankAccountItem}>
              <Text style={styles.bankAccountName}>{BANK_ACCOUNTS.bancoAzteca.name}</Text>
              <Text style={styles.bankAccountDetail} selectable>
                Cuenta: {BANK_ACCOUNTS.bancoAzteca.account}
              </Text>
              <Text style={styles.bankAccountDetail} selectable>
                CLABE: {BANK_ACCOUNTS.bancoAzteca.clabe}
              </Text>
            </View>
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
            {/* Botones de acción: Reemplazar y Enviar Comprobante */}
            {/* Solo mostrar botones cuando el estado permite modificar el comprobante */}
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
                      <Text style={styles.replaceReceiptText}>Reemplazar</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmReceiptButton}
                  onPress={handleConfirmReceipt}
                  disabled={uploadingReceipt}
                >
                  {uploadingReceipt ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <IconSymbol name="paperplane.fill" size={18} color="#fff" />
                      <Text style={styles.confirmReceiptText}>Enviar Comprobante</Text>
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

        {/* Mensaje de estado */}
        {request.status === 'EN_ESPERA_CONFIRMACION' && (
          <View style={styles.statusMessageCard}>
            <IconSymbol name="hourglass" size={24} color="#3498db" />
            <View style={styles.statusMessageContent}>
              <Text style={styles.statusMessageTitle}>En Revisión</Text>
              <Text style={styles.statusMessageText}>
                Tu comprobante está siendo revisado por nuestro equipo. Te notificaremos cuando sea validado.
              </Text>
            </View>
          </View>
        )}

        {request.status === 'REBOTADO' && request.rejectionReason && (
          <View style={styles.rejectionCard}>
            <View style={styles.rejectionHeader}>
              <IconSymbol name="xmark.circle.fill" size={24} color="#e74c3c" />
              <Text style={styles.rejectionTitle}>Solicitud Rechazada</Text>
            </View>
            <Text style={styles.rejectionText}>{request.rejectionReason}</Text>
            <Text style={styles.rejectionSubtext}>
              Por favor, sube un nuevo comprobante o corrige el problema indicado.
            </Text>
          </View>
        )}

        {/* Datos del Remitente */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <IconSymbol name="person.fill" size={20} color="#0984e3" />
            <Text style={styles.sectionTitle}>Datos del Remitente</Text>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="person.circle.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{request.senderName}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="phone.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Teléfono</Text>
              <Text style={styles.infoValue}>{request.senderPhone}</Text>
            </View>
          </View>
        </View>

        {/* Datos del Destinatario */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <IconSymbol name="person.2.fill" size={20} color="#0984e3" />
            <Text style={styles.sectionTitle}>Datos del Destinatario</Text>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="person.circle.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{request.recipientName}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="phone.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Teléfono</Text>
              <Text style={styles.infoValue}>{request.recipientPhone}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="heart.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Relación</Text>
              <Text style={styles.infoValue}>{request.relationship}</Text>
            </View>
          </View>
        </View>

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

        {/* Instrucciones de depósito */}
        {(request.status === 'PENDIENTE' || request.status === 'REBOTADO') && (
          <View style={styles.instructionsCard}>
            <View style={styles.instructionsHeader}>
              <IconSymbol name="creditcard.fill" size={20} color="#f39c12" />
              <Text style={styles.instructionsTitle}>Instrucciones de Depósito</Text>
            </View>
            <View style={styles.instructionsContent}>
              <Text style={styles.instructionsText}>
                1. Realiza el depósito por el monto total indicado.{'\n'}
                2. Toma una foto clara del comprobante donde se vea la fecha y hora.{'\n'}
                3. Sube el comprobante usando el botón arriba.{'\n'}
                4. Espera la validación del depósito.{'\n'}
                5. Una vez validado, el dinero será entregado al destinatario.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '500',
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
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e74c3c',
  },
  rejectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  rejectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e74c3c',
  },
  rejectionText: {
    fontSize: 16,
    color: '#2d3436',
    marginBottom: 8,
    lineHeight: 22,
  },
  rejectionSubtext: {
    fontSize: 14,
    color: '#636e72',
    fontStyle: 'italic',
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
  bankAccountsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  bankAccountsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  bankAccountItem: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  bankAccountName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0984e3',
    marginBottom: 8,
  },
  bankAccountDetail: {
    fontSize: 14,
    color: '#2d3436',
    marginBottom: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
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
});

