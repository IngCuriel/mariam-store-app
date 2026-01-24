import React, { useState, useEffect } from 'react';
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
  Modal,
  Platform,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { getCashExpressRequestById, CashExpressRequest, uploadSignedReceipt } from '@/services/cashExpressApi';
import { uploadImageToCloudinary } from '@/services/cloudinaryApi';
import api from '@/app/api/api';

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

export default function AdminCashExpressDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<CashExpressRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [signedReceiptModalVisible, setSignedReceiptModalVisible] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingSignedReceipt, setDownloadingSignedReceipt] = useState(false);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [validateModalVisible, setValidateModalVisible] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [availableDateTime, setAvailableDateTime] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [deliverModalVisible, setDeliverModalVisible] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [uploadingSignedReceipt, setUploadingSignedReceipt] = useState(false);

  const loadRequest = async () => {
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
  };

  useEffect(() => {
    loadRequest();
  }, [id]);

  const onRefresh = () => {
    setRefreshing(true);
    loadRequest();
  };

  const updateStatus = async (newStatus: string, rejectionReason?: string, availableFrom?: string) => {
    if (!id || !request) return;

    try {
      setUpdating(true);
      const payload: any = { status: newStatus };
      if (rejectionReason) payload.rejectionReason = rejectionReason;
      if (availableFrom) payload.availableFrom = availableFrom;
      
      await api.patch(`/cash-express/${id}/status`, payload);
      await loadRequest();
      Alert.alert('✅ Éxito', `Estado actualizado a "${STATUS_LABELS[newStatus]}"`);
      
      // Limpiar modales
      setRejectModalVisible(false);
      setValidateModalVisible(false);
      setRejectionReason('');
      setAvailableDateTime(new Date());
      setShowDatePicker(false);
      setShowTimePicker(false);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'No se pudo actualizar el estado');
    } finally {
      setUpdating(false);
    }
  };

  const handleReject = () => {
    if (!request) return;
    setRejectModalVisible(true);
  };

  const handleConfirmReject = () => {
    if (!rejectionReason.trim()) {
      Alert.alert('Error', 'Por favor, ingresa un motivo de rechazo');
      return;
    }
    updateStatus('REBOTADO', rejectionReason.trim());
  };

  const handleValidate = () => {
    if (!request) return;
    setValidateModalVisible(true);
  };

  const handleConfirmValidate = () => {
    // Formatear fecha y hora a ISO string
    const dateTimeString = availableDateTime.toISOString();
    updateStatus('DEPOSITO_VALIDADO', undefined, dateTimeString);
  };

  const formatDateTime = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  const formatDateOnly = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatTimeOnly = (date: Date) => {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      // Mantener la hora actual y solo actualizar la fecha
      const newDate = new Date(selectedDate);
      newDate.setHours(availableDateTime.getHours());
      newDate.setMinutes(availableDateTime.getMinutes());
      setAvailableDateTime(newDate);
    }
  };

  const handleTimeChange = (event: any, selectedTime?: Date) => {
    setShowTimePicker(false);
    if (selectedTime) {
      // Mantener la fecha actual y solo actualizar la hora
      const newDate = new Date(availableDateTime);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setAvailableDateTime(newDate);
    }
  };

  const handleMarkAsDelivered = () => {
    if (!request) return;
    setDeliverModalVisible(true);
  };

  const generateReceiptPDF = async () => {
    if (!request) return;

    try {
      setGeneratingPdf(true);

      // Crear el HTML del recibo con dos copias (media hoja cada una)
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            @page {
              size: letter;
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              font-family: Arial, sans-serif;
              font-size: 12px;
            }
            .container {
              display: flex;
              width: 100%;
              height: 100vh;
            }
            .receipt {
              width: 50%;
              height: 100vh;
              padding: 20px;
              box-sizing: border-box;
              border-right: 1px solid #ddd;
              page-break-after: always;
            }
            .receipt:last-child {
              border-right: none;
            }
            .header {
              text-align: center;
              border-bottom: 2px solid #000;
              padding-bottom: 10px;
              margin-bottom: 15px;
            }
            .header h1 {
              margin: 0;
              font-size: 18px;
              font-weight: bold;
            }
            .header h2 {
              margin: 5px 0;
              font-size: 14px;
              font-weight: normal;
            }
            .info-section {
              margin-bottom: 15px;
            }
            .info-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 8px;
              padding: 4px 0;
              border-bottom: 1px dotted #ccc;
            }
            .info-label {
              font-weight: bold;
              flex: 1;
            }
            .info-value {
              flex: 2;
              text-align: right;
            }
            .total-section {
              margin-top: 15px;
              padding-top: 10px;
              border-top: 2px solid #000;
            }
            .total-row {
              display: flex;
              justify-content: space-between;
              font-size: 14px;
              font-weight: bold;
              margin-bottom: 5px;
            }
            .signature-section {
              margin-top: 30px;
              padding-top: 15px;
              border-top: 1px solid #000;
            }
            .signature-line {
              border-top: 1px solid #000;
              margin-top: 50px;
              text-align: center;
              padding-top: 5px;
            }
            .footer {
              margin-top: 20px;
              text-align: center;
              font-size: 10px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="container">
          <div class="receipt">
            <div class="header">
              <h1>COMPROBANTE DE ENTREGA</h1>
              <h2>EFECTIVO EXPRESS</h2>
            </div>
            <div class="info-section">
              <div class="info-row">
                <span class="info-label">Folio:</span>
                <span class="info-value">${request.folio || 'N/A'}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Fecha:</span>
                <span class="info-value">${formatDateOnly(new Date())}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Hora:</span>
                <span class="info-value">${formatTimeOnly(new Date())}</span>
              </div>
            </div>
            <div class="info-section">
              <div class="info-row">
                <span class="info-label">Remitente:</span>
                <span class="info-value">${request.senderName}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Teléfono:</span>
                <span class="info-value">${request.senderPhone}</span>
              </div>
            </div>
            <div class="info-section">
              <div class="info-row">
                <span class="info-label">Destinatario:</span>
                <span class="info-value">${request.recipientName}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Teléfono:</span>
                <span class="info-value">${request.recipientPhone}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Relación:</span>
                <span class="info-value">${request.relationship}</span>
              </div>
            </div>
            <div class="total-section">
              <div class="total-row">
                <span>Monto Enviado:</span>
                <span>${formatPrice(request.amount)}</span>
              </div>
              <div class="total-row">
                <span>Comisión:</span>
                <span>${formatPrice(request.commission)}</span>
              </div>
              <div class="total-row" style="font-size: 16px;">
                <span>Total Recibido:</span>
                <span>${formatPrice(request.amount)}</span>
              </div>
            </div>
            <div class="signature-section">
              <div class="signature-line">
                Firma del Cliente
              </div>
            </div>
            <div class="footer">
              <p>COPIA PARA EL CLIENTE</p>
              <p>Este documento es un comprobante de entrega</p>
            </div>
          </div>
          <div class="receipt">
            <div class="header">
              <h1>COMPROBANTE DE ENTREGA</h1>
              <h2>EFECTIVO EXPRESS</h2>
            </div>
            <div class="info-section">
              <div class="info-row">
                <span class="info-label">Folio:</span>
                <span class="info-value">${request.folio || 'N/A'}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Fecha:</span>
                <span class="info-value">${formatDateOnly(new Date())}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Hora:</span>
                <span class="info-value">${formatTimeOnly(new Date())}</span>
              </div>
            </div>
            <div class="info-section">
              <div class="info-row">
                <span class="info-label">Remitente:</span>
                <span class="info-value">${request.senderName}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Teléfono:</span>
                <span class="info-value">${request.senderPhone}</span>
              </div>
            </div>
            <div class="info-section">
              <div class="info-row">
                <span class="info-label">Destinatario:</span>
                <span class="info-value">${request.recipientName}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Teléfono:</span>
                <span class="info-value">${request.recipientPhone}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Relación:</span>
                <span class="info-value">${request.relationship}</span>
              </div>
            </div>
            <div class="total-section">
              <div class="total-row">
                <span>Monto Enviado:</span>
                <span>${formatPrice(request.amount)}</span>
              </div>
              <div class="total-row">
                <span>Comisión:</span>
                <span>${formatPrice(request.commission)}</span>
              </div>
              <div class="total-row" style="font-size: 16px;">
                <span>Total Recibido:</span>
                <span>${formatPrice(request.amount)}</span>
              </div>
            </div>
            <div class="signature-section">
              <div class="signature-line">
                Firma del Cliente
              </div>
            </div>
            <div class="footer">
              <p>COPIA PARA LA EMPRESA</p>
              <p>Este documento es un comprobante de entrega</p>
            </div>
          </div>
          </div>
        </body>
        </html>
      `;

      // Generar el PDF
      const { uri } = await Print.printToFileAsync({
        html: htmlContent,
        base64: false,
      });

      // En web, abrir en nueva pestaña
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.open) {
          window.open(uri, '_blank');
          Alert.alert('✅ PDF Generado', 'El comprobante se abrió en una nueva pestaña. Puedes descargarlo desde allí.');
        }
      } else {
        // En móvil, usar Sharing para compartir/guardar el PDF
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Compartir Comprobante de Entrega',
            UTI: 'com.adobe.pdf',
          });
          Alert.alert('✅ PDF Generado', 'El comprobante está listo para compartir o guardar.');
        } else {
          // Si Sharing no está disponible, mostrar mensaje informativo
          Alert.alert(
            '✅ PDF Generado',
            'El PDF se generó correctamente, pero no se puede compartir automáticamente en este dispositivo. Por favor, intenta nuevamente o reinicia la aplicación.',
            [{ text: 'OK' }]
          );
        }
      }
    } catch (error: any) {
      console.error('Error generando PDF:', error);
      Alert.alert('Error', 'No se pudo generar el PDF. Por favor, intenta nuevamente.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleUploadSignedReceipt = async () => {
    if (!request || !id) return;

    try {
      // Solicitar permisos
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permisos', 'Se necesitan permisos para acceder a la galería');
        return;
      }

      // Abrir selector de imagen
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      setUploadingSignedReceipt(true);

      // Subir a Cloudinary
      const imageUri = result.assets[0].uri;
      const cloudinaryUrl = await uploadImageToCloudinary(imageUri);

      // Subir URL al backend
      await uploadSignedReceipt(id, cloudinaryUrl);

      // Recargar la solicitud
      await loadRequest();

      Alert.alert('✅ Éxito', 'Comprobante firmado subido correctamente');
      setDeliverModalVisible(false);
    } catch (error: any) {
      console.error('Error subiendo comprobante firmado:', error);
      Alert.alert('Error', error.response?.data?.error || 'No se pudo subir el comprobante firmado');
    } finally {
      setUploadingSignedReceipt(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!id || !request) return;

    try {
      setUpdating(true);
      await updateStatus('ENTREGADO');
      setDeliverModalVisible(false);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.error || 'No se pudo marcar como entregado');
    } finally {
      setUpdating(false);
    }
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
    } catch (e) {
      return dateString;
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(price);
  };

  const handleViewReceipt = () => {
    if (request?.depositReceipt) {
      setImageModalVisible(true);
    }
  };

  const handleDownloadReceipt = () => {
    if (!request?.depositReceipt) return;

    setDownloading(true);

    // Función simple que solo abre la URL en el navegador
    const openInBrowser = () => {
      if (Platform.OS === 'web') {
        // En web, usar window.open directamente
        if (typeof window !== 'undefined' && window.open) {
          window.open(request.depositReceipt!, '_blank');
          Alert.alert(
            '✅ Imagen abierta',
            'El comprobante se abrió en una nueva pestaña. Puedes guardarlo haciendo clic derecho y "Guardar imagen como..."'
          );
        }
      } else {
        // En móvil, usar Linking para abrir la URL
        Linking.openURL(request.depositReceipt).then(() => {
          // Éxito - la imagen se abrió
        }).catch(() => {
          Alert.alert(
            'Error',
            'No se pudo abrir el comprobante. Por favor, intenta nuevamente.'
          );
        });
      }
      setDownloading(false);
    };

    // Ejecutar inmediatamente
    openInBrowser();
  };

  const handleViewSignedReceipt = () => {
    if (request?.signedReceipt) {
      setSignedReceiptModalVisible(true);
    }
  };

  const handleDownloadSignedReceipt = () => {
    if (!request?.signedReceipt) return;

    setDownloadingSignedReceipt(true);

    // Función simple que solo abre la URL en el navegador
    const openInBrowser = () => {
      if (Platform.OS === 'web') {
        // En web, usar window.open directamente
        if (typeof window !== 'undefined' && window.open) {
          window.open(request.signedReceipt!, '_blank');
          Alert.alert(
            '✅ Imagen abierta',
            'El comprobante firmado se abrió en una nueva pestaña. Puedes guardarlo haciendo clic derecho y "Guardar imagen como..."'
          );
        }
      } else {
        // En móvil, usar Linking para abrir la URL
        Linking.openURL(request.signedReceipt).then(() => {
          // Éxito - la imagen se abrió
        }).catch(() => {
          Alert.alert(
            'Error',
            'No se pudo abrir el comprobante firmado. Por favor, intenta nuevamente.'
          );
        });
      }
      setDownloadingSignedReceipt(false);
    };

    // Ejecutar inmediatamente
    openInBrowser();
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

  const canReject = request.status === 'EN_ESPERA_CONFIRMACION';
  const canValidate = request.status === 'EN_ESPERA_CONFIRMACION' && request.depositReceipt;
  const canMarkDelivered = request.status === 'DEPOSITO_VALIDADO';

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

        {/* Información del Usuario */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información del Usuario</Text>
          <View style={styles.infoRow}>
            <IconSymbol name="person.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nombre</Text>
              <Text style={styles.infoValue}>{request.user?.name || 'N/A'}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <IconSymbol name="envelope.fill" size={20} color="#636e72" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{request.user?.email || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Información de la Solicitud */}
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

        {/* Comprobante de Depósito */}
        {request.depositReceipt ? (
          <View style={styles.receiptCard}>
            <View style={styles.receiptHeader}>
              <IconSymbol name="checkmark.circle.fill" size={20} color="#2ecc71" />
              <Text style={styles.receiptTitle}>Comprobante de Depósito</Text>
            </View>
            <TouchableOpacity
              onPress={handleViewReceipt}
              activeOpacity={0.8}
              style={styles.receiptImageContainer}
            >
              <Image
                source={{ uri: request.depositReceipt }}
                style={styles.receiptImage}
                resizeMode="contain"
              />
            </TouchableOpacity>
            <View style={styles.receiptActions}>
              <TouchableOpacity
                style={styles.viewButton}
                onPress={handleViewReceipt}
                activeOpacity={0.7}
              >
                <IconSymbol name="eye.fill" size={18} color="#0984e3" />
                <Text style={styles.viewButtonText}>Ver Completo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.downloadButton}
                onPress={handleDownloadReceipt}
                disabled={downloading}
                activeOpacity={0.7}
              >
                {downloading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <IconSymbol name="arrow.down.circle.fill" size={18} color="#fff" />
                    <Text style={styles.downloadButtonText}>Descargar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.noReceiptCard}>
            <IconSymbol name="photo" size={48} color="#bdc3c7" />
            <Text style={styles.noReceiptText}>No hay comprobante subido</Text>
            <Text style={styles.noReceiptSubtext}>
              El usuario aún no ha subido el comprobante de depósito
            </Text>
          </View>
        )}

        {/* Comprobante Firmado (solo si está entregado) */}
        {request.status === 'ENTREGADO' && request.signedReceipt && (
          <View style={styles.receiptCard}>
            <View style={styles.receiptHeader}>
              <IconSymbol name="checkmark.seal.fill" size={20} color="#27ae60" />
              <Text style={styles.receiptTitle}>Comprobante de Entrega Firmado</Text>
            </View>
            <TouchableOpacity
              onPress={handleViewSignedReceipt}
              activeOpacity={0.8}
              style={styles.receiptImageContainer}
            >
              <Image
                source={{ uri: request.signedReceipt }}
                style={styles.receiptImage}
                resizeMode="contain"
              />
            </TouchableOpacity>
            <View style={styles.receiptActions}>
              <TouchableOpacity
                style={styles.viewButton}
                onPress={handleViewSignedReceipt}
                activeOpacity={0.7}
              >
                <IconSymbol name="eye.fill" size={18} color="#0984e3" />
                <Text style={styles.viewButtonText}>Ver Completo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.downloadButton}
                onPress={handleDownloadSignedReceipt}
                disabled={downloadingSignedReceipt}
                activeOpacity={0.7}
              >
                {downloadingSignedReceipt ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <IconSymbol name="arrow.down.circle.fill" size={18} color="#fff" />
                    <Text style={styles.downloadButtonText}>Descargar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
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

        {/* Botones de Acción del Admin */}
        {canValidate && (
          <View style={styles.actionButtonsContainer}>
            <TouchableOpacity
              style={[styles.validateButton, updating && styles.updateButtonDisabled]}
              onPress={handleValidate}
              disabled={updating}
            >
              {updating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <IconSymbol name="checkmark.circle.fill" size={20} color="#fff" />
                  <Text style={styles.validateButtonText}>Validar Depósito</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.rejectButton, updating && styles.updateButtonDisabled]}
              onPress={handleReject}
              disabled={updating}
            >
              {updating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <IconSymbol name="xmark.circle.fill" size={20} color="#fff" />
                  <Text style={styles.rejectButtonText}>Rechazar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {canMarkDelivered && (
          <TouchableOpacity
            style={[styles.deliveredButton, updating && styles.updateButtonDisabled]}
            onPress={handleMarkAsDelivered}
            disabled={updating}
          >
            {updating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconSymbol name="checkmark.seal.fill" size={20} color="#fff" />
                <Text style={styles.deliveredButtonText}>Marcar como Entregado</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Mostrar motivo de rechazo si existe */}
        {request.status === 'REBOTADO' && request.rejectionReason && (
          <View style={styles.rejectionCard}>
            <IconSymbol name="xmark.circle.fill" size={24} color="#e74c3c" />
            <View style={styles.rejectionContent}>
              <Text style={styles.rejectionTitle}>Motivo de Rechazo</Text>
              <Text style={styles.rejectionReason}>{request.rejectionReason}</Text>
            </View>
          </View>
        )}

        {/* Mostrar fecha de disponibilidad si está validado */}
        {request.status === 'DEPOSITO_VALIDADO' && request.availableFrom && (
          <View style={styles.availableCard}>
            <IconSymbol name="checkmark.circle.fill" size={24} color="#2ecc71" />
            <View style={styles.availableContent}>
              <Text style={styles.availableTitle}>Disponible para Recoger</Text>
              <Text style={styles.availableDate}>{formatDate(request.availableFrom)}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Modal para ver imagen en pantalla completa */}
      <Modal
        visible={imageModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setImageModalVisible(false)}
      >
        <View style={styles.imageModalContainer}>
          <View style={styles.imageModalHeader}>
            <Text style={styles.imageModalTitle}>Comprobante de Depósito</Text>
            <TouchableOpacity
              onPress={() => setImageModalVisible(false)}
              style={styles.closeButton}
            >
              <IconSymbol name="xmark.circle.fill" size={32} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={styles.imageModalContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
          >
            <Image
              source={{ uri: request?.depositReceipt }}
              style={styles.imageModalImage}
              resizeMode="contain"
            />
          </ScrollView>
        </View>
      </Modal>

      {/* Modal para ver comprobante firmado en pantalla completa */}
      <Modal
        visible={signedReceiptModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSignedReceiptModalVisible(false)}
      >
        <View style={styles.imageModalContainer}>
          <View style={styles.imageModalHeader}>
            <Text style={styles.imageModalTitle}>Comprobante de Entrega Firmado</Text>
            <TouchableOpacity
              onPress={() => setSignedReceiptModalVisible(false)}
              style={styles.closeButton}
            >
              <IconSymbol name="xmark.circle.fill" size={32} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={styles.imageModalContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
          >
            <Image
              source={{ uri: request?.signedReceipt }}
              style={styles.imageModalImage}
              resizeMode="contain"
            />
          </ScrollView>
        </View>
      </Modal>

      {/* Modal para Rechazar */}
      <Modal
        visible={rejectModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Rechazar Solicitud</Text>
            <Text style={styles.modalSubtitle}>
              Por favor, indica el motivo del rechazo. El usuario podrá ver este mensaje.
            </Text>
            <TextInput
              style={styles.textInput}
              placeholder="Ej: El comprobante no es claro, falta información, monto incorrecto..."
              placeholderTextColor="#95a5a6"
              multiline
              numberOfLines={4}
              value={rejectionReason}
              onChangeText={setRejectionReason}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setRejectModalVisible(false);
                  setRejectionReason('');
                }}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleConfirmReject}
                disabled={updating || !rejectionReason.trim()}
              >
                {updating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalButtonConfirmText}>Rechazar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal para Validar */}
      <Modal
        visible={validateModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          setValidateModalVisible(false);
          setShowDatePicker(false);
          setShowTimePicker(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Validar Depósito</Text>
            <Text style={styles.modalSubtitle}>
              Indica la fecha y hora en que el dinero estará disponible para recoger.
            </Text>
            
            <Text style={styles.inputLabel}>Fecha de Disponibilidad</Text>
            {Platform.OS === 'web' ? (
              <View style={styles.dateTimeButton}>
                <IconSymbol name="calendar" size={20} color="#0984e3" />
                <TextInput
                  style={[styles.dateTimeButtonText, { flex: 1, padding: 0 }]}
                  value={formatDateOnly(availableDateTime)}
                  onChangeText={(text) => {
                    if (text && /^\d{4}-\d{2}-\d{2}$/.test(text)) {
                      const [year, month, day] = text.split('-');
                      const newDate = new Date(availableDateTime);
                      newDate.setFullYear(parseInt(year), parseInt(month) - 1, parseInt(day));
                      setAvailableDateTime(newDate);
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#95a5a6"
                />
              </View>
            ) : (
              <TouchableOpacity
                style={styles.dateTimeButton}
                onPress={() => setShowDatePicker(true)}
                activeOpacity={0.7}
              >
                <IconSymbol name="calendar" size={20} color="#0984e3" />
                <Text style={styles.dateTimeButtonText}>
                  {formatDateOnly(availableDateTime)}
                </Text>
                <IconSymbol name="chevron.right" size={18} color="#95a5a6" />
              </TouchableOpacity>
            )}

            <Text style={styles.inputLabel}>Hora de Disponibilidad</Text>
            {Platform.OS === 'web' ? (
              <View style={styles.dateTimeButton}>
                <IconSymbol name="clock.fill" size={20} color="#0984e3" />
                <TextInput
                  style={[styles.dateTimeButtonText, { flex: 1, padding: 0 }]}
                  value={formatTimeOnly(availableDateTime)}
                  onChangeText={(text) => {
                    if (text && /^\d{2}:\d{2}$/.test(text)) {
                      const [hours, minutes] = text.split(':');
                      const newDate = new Date(availableDateTime);
                      newDate.setHours(parseInt(hours), parseInt(minutes));
                      setAvailableDateTime(newDate);
                    }
                  }}
                  placeholder="HH:MM"
                  placeholderTextColor="#95a5a6"
                />
              </View>
            ) : (
              <TouchableOpacity
                style={styles.dateTimeButton}
                onPress={() => setShowTimePicker(true)}
                activeOpacity={0.7}
              >
                <IconSymbol name="clock.fill" size={20} color="#0984e3" />
                <Text style={styles.dateTimeButtonText}>
                  {formatTimeOnly(availableDateTime)}
                </Text>
                <IconSymbol name="chevron.right" size={18} color="#95a5a6" />
              </TouchableOpacity>
            )}

            {Platform.OS !== 'web' && showDatePicker && (
              <DateTimePicker
                value={availableDateTime}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleDateChange}
                minimumDate={new Date()}
                locale="es-MX"
              />
            )}

            {Platform.OS !== 'web' && showTimePicker && (
              <DateTimePicker
                value={availableDateTime}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleTimeChange}
                locale="es-MX"
              />
            )}

            <View style={styles.selectedDateTimeContainer}>
              <Text style={styles.selectedDateTimeLabel}>Fecha y hora seleccionada:</Text>
              <Text style={styles.selectedDateTimeValue}>
                {formatDateTime(availableDateTime)}
              </Text>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setValidateModalVisible(false);
                  setAvailableDateTime(new Date());
                  setShowDatePicker(false);
                  setShowTimePicker(false);
                }}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleConfirmValidate}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalButtonConfirmText}>Validar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal para Marcar como Entregado */}
      <Modal
        visible={deliverModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setDeliverModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Marcar como Entregado</Text>
            <Text style={styles.modalSubtitle}>
              Genera el comprobante de entrega para que el cliente lo firme. Después de la firma, sube el comprobante firmado.
            </Text>

            <TouchableOpacity
              style={[styles.pdfButton, generatingPdf && styles.buttonDisabled]}
              onPress={generateReceiptPDF}
              disabled={generatingPdf}
              activeOpacity={0.7}
            >
              {generatingPdf ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <IconSymbol name="doc.text.fill" size={20} color="#fff" />
                  <Text style={styles.pdfButtonText}>Generar y Descargar PDF</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.uploadButton, uploadingSignedReceipt && styles.buttonDisabled]}
              onPress={handleUploadSignedReceipt}
              disabled={uploadingSignedReceipt}
              activeOpacity={0.7}
            >
              {uploadingSignedReceipt ? (
                <ActivityIndicator color="#0984e3" />
              ) : (
                <>
                  <IconSymbol name="photo" size={20} color="#0984e3" />
                  <Text style={styles.uploadButtonText}>Subir Comprobante Firmado</Text>
                </>
              )}
            </TouchableOpacity>

            {request.signedReceipt && (
              <View style={styles.signedReceiptInfo}>
                <IconSymbol name="checkmark.circle.fill" size={20} color="#2ecc71" />
                <Text style={styles.signedReceiptText}>Comprobante firmado ya subido</Text>
              </View>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setDeliverModalVisible(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleConfirmDelivery}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalButtonConfirmText}>Marcar como Entregado</Text>
                )}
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
  updateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0984e3',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  updateButtonDisabled: {
    opacity: 0.6,
  },
  updateButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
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
    marginBottom: 16,
  },
  receiptTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  receiptImageContainer: {
    width: '100%',
    height: 300,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f7f7f7',
    marginBottom: 16,
  },
  receiptImage: {
    width: '100%',
    height: '100%',
  },
  receiptActions: {
    flexDirection: 'row',
    gap: 12,
  },
  viewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#e3f2fd',
    borderRadius: 8,
    padding: 12,
  },
  viewButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0984e3',
  },
  downloadButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0984e3',
    borderRadius: 8,
    padding: 12,
  },
  downloadButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  noReceiptCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 32,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  noReceiptText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#636e72',
    marginTop: 16,
    marginBottom: 8,
  },
  noReceiptSubtext: {
    fontSize: 14,
    color: '#95a5a6',
    textAlign: 'center',
  },
  imageModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  imageModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 16,
  },
  imageModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    padding: 4,
  },
  imageModalContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageModalImage: {
    width: '100%',
    height: '100%',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  validateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2ecc71',
    borderRadius: 12,
    padding: 16,
  },
  validateButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#e74c3c',
    borderRadius: 12,
    padding: 16,
  },
  rejectButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  deliveredButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#27ae60',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  deliveredButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  rejectionCard: {
    flexDirection: 'row',
    backgroundColor: '#ffebee',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#e74c3c',
  },
  rejectionContent: {
    flex: 1,
  },
  rejectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#c0392b',
    marginBottom: 8,
  },
  rejectionReason: {
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 20,
  },
  availableCard: {
    flexDirection: 'row',
    backgroundColor: '#e8f5e9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2ecc71',
  },
  availableContent: {
    flex: 1,
  },
  availableTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#27ae60',
    marginBottom: 4,
  },
  availableDate: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '500',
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
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 20,
    lineHeight: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 8,
    marginTop: 12,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#2d3436',
    backgroundColor: '#f8f9fa',
    minHeight: Platform.OS === 'web' ? 48 : 100,
    textAlignVertical: 'top',
  },
  dateTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 14,
    backgroundColor: '#f8f9fa',
    marginBottom: 12,
  },
  dateTimeButtonText: {
    flex: 1,
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '500',
  },
  selectedDateTimeContainer: {
    backgroundColor: '#e3f2fd',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    marginBottom: 8,
  },
  selectedDateTimeLabel: {
    fontSize: 12,
    color: '#636e72',
    marginBottom: 4,
  },
  selectedDateTimeValue: {
    fontSize: 16,
    color: '#0984e3',
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  modalButtonCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#636e72',
  },
  modalButtonConfirm: {
    backgroundColor: '#0984e3',
  },
  modalButtonConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  pdfButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0984e3',
    borderRadius: 8,
    padding: 14,
    marginBottom: 12,
  },
  pdfButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#e3f2fd',
    borderRadius: 8,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#0984e3',
  },
  uploadButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0984e3',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  signedReceiptInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#e8f5e9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  signedReceiptText: {
    fontSize: 14,
    color: '#2ecc71',
    fontWeight: '500',
  },
});

