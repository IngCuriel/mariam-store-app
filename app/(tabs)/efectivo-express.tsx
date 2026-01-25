import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SideMenu } from '@/components/side-menu';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'expo-router';
import { 
  createCashExpressRequest, 
  CashExpressRequest, 
  getCashExpressConfig, 
  CashExpressConfig,
  getSuggestedAvailability,
  SuggestedAvailability,
  getBankAccounts,
  BankAccount,
} from '@/services/cashExpressApi';
import { formatPrice } from '@/utils/formatters';
import * as Linking from 'expo-linking';

export default function EfectivoExpressScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [createdRequest, setCreatedRequest] = useState<CashExpressRequest | null>(null);
  const [showBankAccounts, setShowBankAccounts] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [config, setConfig] = useState<CashExpressConfig | null>(null);
  const [suggestedAvailability, setSuggestedAvailability] = useState<SuggestedAvailability | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showContactModal, setShowContactModal] = useState(false);

  // Calcular total a depositar usando valores de configuración
  const amountNum = parseFloat(amount) || 0;
  const maxAmount = config?.maxAmount || 1000;
  const commissionPercentage = config?.commissionPercentage || 6.5;
  // Calcular comisión redondeando siempre hacia arriba a 2 decimales (centavos)
  const commission = amountNum > 0 ? Math.ceil((amountNum * commissionPercentage) / 100 * 100) / 100 : 0;
  const totalToDeposit = amountNum + commission;
  const isValidAmount = amountNum > 0 && amountNum <= maxAmount;
  // Solo validar el monto, los datos del remitente y destinatario se pedirán después
  const isFormValid = isValidAmount;

  // Cargar configuración y cuentas bancarias al montar el componente
  useEffect(() => {
    loadConfig();
    loadBankAccounts();
  }, []);

  const loadBankAccounts = async () => {
    try {
      const accounts = await getBankAccounts();
      setBankAccounts(accounts);
    } catch (error) {
      console.error('Error cargando cuentas bancarias:', error);
    }
  };

  const loadConfig = async () => {
    try {
      const data = await getCashExpressConfig();
      setConfig(data);
    } catch (error) {
      console.error('Error cargando configuración:', error);
      // Si falla, usar valores por defecto
      setConfig({
        id: 0,
        serviceDays: [1, 2, 3, 4, 5],
        startTime: '09:00',
        endTime: '20:00',
        holidays: [],
        nonWorkingDayMessage: 'Tu solicitud será procesada el próximo día hábil.',
        availableBalance: 0,
        dailyMinimumDeposit: 500,
        maxAmount: 1000,
        commissionPercentage: 6.5,
      });
    }
  };

  // Cargar fecha estimada de entrega después de crear la solicitud
  useEffect(() => {
    const loadEstimatedDate = async () => {
      if (createdRequest && createdRequest.amount) {
        try {
          setLoadingSuggestion(true);
          const suggestion = await getSuggestedAvailability(createdRequest.amount);
          setSuggestedAvailability(suggestion);
        } catch (error) {
          console.error('Error cargando fecha estimada:', error);
          setSuggestedAvailability(null);
        } finally {
          setLoadingSuggestion(false);
        }
      }
    };

    if (createdRequest) {
      loadEstimatedDate();
    }
  }, [createdRequest]);

  // Validar si el servicio está disponible
  const isServiceAvailable = (): { available: boolean; message: string } => {
    if (!config) {
      return { available: true, message: '' };
    }

    const now = new Date();
    const currentDay = now.getDay(); // 0 = domingo, 1 = lunes, ..., 6 = sábado
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const todayDate = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;

    // Verificar si es día festivo
    if (config.holidays.includes(todayDate)) {
      return {
        available: false,
        message: config.nonWorkingDayMessage || 'El servicio no está disponible hoy por ser día festivo.',
      };
    }

    // Verificar si es día de servicio
    if (!config.serviceDays.includes(currentDay)) {
      // Calcular próximo día hábil
      let nextWorkingDay = new Date(now);
      let daysToAdd = 1;
      while (daysToAdd <= 7) {
        nextWorkingDay = new Date(now);
        nextWorkingDay.setDate(now.getDate() + daysToAdd);
        const nextDay = nextWorkingDay.getDay();
        const nextDate = `${nextWorkingDay.getFullYear()}-${(nextWorkingDay.getMonth() + 1).toString().padStart(2, '0')}-${nextWorkingDay.getDate().toString().padStart(2, '0')}`;
        
        if (config.serviceDays.includes(nextDay) && !config.holidays.includes(nextDate)) {
          const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
          return {
            available: false,
            message: `El servicio no está disponible los fines de semana. Tu solicitud será procesada el próximo ${dayNames[nextDay]}.`,
          };
        }
        daysToAdd++;
      }
      return {
        available: false,
        message: config.nonWorkingDayMessage || 'Tu solicitud será procesada el próximo día hábil.',
      };
    }

    // Verificar horario
    const [startHour, startMin] = config.startTime.split(':').map(Number);
    const [endHour, endMin] = config.endTime.split(':').map(Number);
    const [currentHour, currentMin] = currentTime.split(':').map(Number);
    
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    const currentMinutes = currentHour * 60 + currentMin;

    if (currentMinutes < startMinutes || currentMinutes >= endMinutes) {
      return {
        available: false,
        message: `El servicio está disponible de ${config.startTime} a ${config.endTime}. Tu solicitud será procesada en el próximo horario de servicio.`,
      };
    }

    return { available: true, message: '' };
  };

  const handleAmountChange = (text: string) => {
    // Solo permitir números y un punto decimal
    const cleaned = text.replace(/[^0-9.]/g, '');
    // Evitar múltiples puntos decimales
    const parts = cleaned.split('.');
    if (parts.length > 2) return;
    
    setAmount(cleaned);
  };

  const handleQuickAmount = (value: number) => {
    setAmount(value.toString());
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      Alert.alert(
        'Inicio de sesión requerido',
        'Necesitas iniciar sesión para crear una solicitud de envío.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Iniciar Sesión',
            onPress: () => router.push('/(auth)/login'),
          },
        ]
      );
      return;
    }

    if (!isFormValid) {
      Alert.alert(
        'Información incompleta',
        'Por favor completa todos los campos requeridos.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Validar disponibilidad del servicio
    const availability = isServiceAvailable();
    if (!availability.available) {
      Alert.alert(
        'Servicio no disponible',
        availability.message,
        [{ text: 'Entendido' }]
      );
      return;
    }

    Alert.alert(
      '📋 Resumen del Envío',
      `Monto a enviar: $${amountNum.toFixed(2)}\n` +
      `Comisión (${commissionPercentage}%): $${commission.toFixed(2)}\n` +
      `Total a depositar: $${totalToDeposit.toFixed(2)}\n\n` +
      `Los datos del remitente y destinatario se solicitarán después de validar el depósito.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            try {
              setLoading(true);
              const response = await createCashExpressRequest({
                amount: amountNum,
              });
              
              // Guardar la solicitud creada y mostrar cuentas bancarias
              setCreatedRequest(response.request || response);
              setShowBankAccounts(true);
              
              // Limpiar formulario
              setAmount('');
            } catch (error: any) {
              Alert.alert(
                'Error',
                error.response?.data?.error || 'No se pudo crear la solicitud. Intenta nuevamente.'
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <SideMenu visible={showMenu} onClose={() => setShowMenu(false)} />
      
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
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
          <Text style={styles.title}>⚡ Efectivo Express</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView 
          style={styles.content} 
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Botón para ver información del servicio */}
          <TouchableOpacity
            style={styles.howItWorksButton}
            onPress={() => setShowHowItWorks(true)}
            activeOpacity={0.7}
          >
            <IconSymbol name="info.circle.fill" size={20} color="#0984e3" />
            <Text style={styles.howItWorksButtonText}>¿Cómo funciona?</Text>
            <IconSymbol name="chevron.right" size={18} color="#0984e3" />
          </TouchableOpacity>

          {/* Monto a enviar */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>💰 Monto a Enviar</Text>
            <Text style={styles.sectionSubtitle}>
              Máximo: ${formatPrice(maxAmount)} | Comisión: ${commissionPercentage}%
            </Text>
            
            <View style={styles.amountContainer}>
              <View style={styles.amountInputContainer}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                  style={[styles.amountInput, !isValidAmount && amount !== '' && styles.amountInputError]}
                  value={amount}
                  onChangeText={handleAmountChange}
                  placeholder="0.00"
                  placeholderTextColor="#999"
                  keyboardType="decimal-pad"
                  maxLength={6}
                />
              </View>
              {amountNum > maxAmount && (
                <Text style={styles.errorText}>
                  El monto máximo es {formatPrice(maxAmount)}
                </Text>
              )}
            </View>


            {/* Botones rápidos */}
            <View style={styles.quickAmounts}>
              <Text style={styles.quickAmountLabel}>Cantidades rápidas:</Text>
              <View style={styles.quickAmountButtons}>
                {[500, 750, 1000].map((value) => (
                  <TouchableOpacity
                    key={value}
                    style={[
                      styles.quickAmountButton,
                      amountNum === value && styles.quickAmountButtonActive
                    ]}
                    onPress={() => handleQuickAmount(value)}
                  >
                    <Text style={[
                      styles.quickAmountText,
                      amountNum === value && styles.quickAmountTextActive
                    ]}>
                      ${value}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Resumen del cálculo */}
            {isValidAmount && (
              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Monto a enviar:</Text>
                  <Text style={styles.summaryValue}>${amountNum.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Comisión:</Text>
                  <Text style={styles.summaryValue}>
                    {formatPrice(commission)} ({commissionPercentage}%)
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryTotalLabel}>Total a depositar:</Text>
                  <Text style={styles.summaryTotalValue}>${totalToDeposit.toFixed(2)}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Información importante - Simplificada */}
          <View style={styles.infoCard}>
            <IconSymbol name="info.circle.fill" size={20} color="#0984e3" />
            <Text style={styles.infoCardText}>
              Los datos del remitente y destinatario se solicitarán después de subir el comprobante de depósito.
            </Text>
          </View>

          {/* Botón de envío */}
          <TouchableOpacity
            style={[styles.submitButton, (!isFormValid || loading) && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={!isFormValid || loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitButtonText}>
                Crear Solicitud
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de ¿Cómo funciona? */}
      <Modal
        visible={showHowItWorks}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowHowItWorks(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <IconSymbol name="info.circle.fill" size={24} color="#0984e3" />
                <Text style={styles.modalTitle}>¿Cómo funciona?</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowHowItWorks(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
              <View style={styles.howItWorksContent}>
                <View style={styles.stepCard}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Completa el formulario</Text>
                    <Text style={styles.stepDescription}>
                      Ingresa los datos del envío: monto, remitente y destinatario
                    </Text>
                  </View>
                </View>

                <View style={styles.stepCard}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Realiza el depósito</Text>
                    <Text style={styles.stepDescription}>
                      Deposita el total indicado en cualquiera de las cuentas proporcionadas
                    </Text>
                  </View>
                </View>

                <View style={styles.stepCard}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>3</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Sube el comprobante</Text>
                    <Text style={styles.stepDescription}>
                      Toma una foto del comprobante de depósito y súbelo en "Mis Solicitudes"
                    </Text>
                  </View>
                </View>

                <View style={styles.stepCard}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>4</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Validamos tu depósito</Text>
                    <Text style={styles.stepDescription}>
                      Nuestro equipo revisa y valida tu comprobante de depósito
                    </Text>
                  </View>
                </View>

                <View style={styles.stepCard}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>5</Text>
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Entregamos el dinero</Text>
                    <Text style={styles.stepDescription}>
                      Una vez validado, entregamos el dinero a tu familiar en Yuta
                    </Text>
                  </View>
                </View>

                <View style={styles.importantInfoCard}>
                  <IconSymbol name="exclamationmark.triangle.fill" size={20} color="#f39c12" />
                  <View style={styles.importantInfoContent}>
                    <Text style={styles.importantInfoTitle}>Información importante</Text>
                    <Text style={styles.importantInfoText}>
                      • El monto máximo por envío es de {formatPrice(maxAmount)}{'\n'}
                      • La comisión es del {commissionPercentage}% sobre el monto a enviar{'\n'}
                      • El dinero se entrega solo después de validar el depósito{'\n'}
                      • Puedes seguir el estado de tu solicitud en "Mis Solicitudes"
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => setShowHowItWorks(false)}
              >
                <Text style={styles.modalButtonText}>Entendido</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Cuentas Bancarias */}
      <Modal
        visible={showBankAccounts}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowBankAccounts(false);
          router.push('/(tabs)/mis-solicitudes');
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>✅ Solicitud Creada</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowBankAccounts(false);
                  router.push('/(tabs)/mis-solicitudes');
                }}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScrollContent}>
              {createdRequest && (
                <View style={styles.requestInfo}>
                  <Text style={styles.requestInfoTitle}>Folio: {createdRequest.folio}</Text>
                  <Text style={styles.requestInfoText}>
                    Total a depositar: ${createdRequest.totalToDeposit.toFixed(2)}
                  </Text>
                </View>
              )}

              {/* Fecha Estimada de Entrega */}
              {createdRequest && (
                <View style={styles.estimatedDeliveryCard}>
                  {loadingSuggestion ? (
                    <View style={styles.estimatedDeliveryLoading}>
                      <ActivityIndicator size="small" color="#0984e3" />
                      <Text style={styles.estimatedDeliveryLoadingText}>Calculando fecha estimada...</Text>
                    </View>
                  ) : suggestedAvailability ? (
                    <>
                      <View style={styles.estimatedDeliveryHeader}>
                        <IconSymbol 
                          name={suggestedAvailability.isAvailableNow ? "checkmark.circle.fill" : "clock.fill"} 
                          size={20} 
                          color={suggestedAvailability.isAvailableNow ? "#27ae60" : "#0984e3"} 
                        />
                        <Text style={[
                          styles.estimatedDeliveryTitle,
                          suggestedAvailability.isAvailableNow && styles.estimatedDeliveryTitleAvailable,
                        ]}>
                          {suggestedAvailability.isAvailableNow 
                            ? 'Entrega Inmediata' 
                            : 'Fecha Estimada de Entrega'}
                        </Text>
                      </View>
                      <Text style={styles.estimatedDeliveryDate}>
                        {suggestedAvailability.isAvailableNow 
                          ? 'Una vez validado el depósito'
                          : suggestedAvailability.formattedDate}
                      </Text>
                      <Text style={styles.estimatedDeliveryNote}>
                        ⚠️ Esta fecha puede variar según factores del proceso de validación del depósito.
                      </Text>
                    </>
                  ) : null}
                </View>
              )}

              <View style={styles.bankAccountsSection}>
                <Text style={styles.bankAccountsTitle}>
                  💳 Deposita en cualquiera de estas cuentas:
                </Text>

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
                    <View key={account.id} style={styles.bankAccountCard}>
                      <View style={styles.bankAccountHeader}>
                        <IconSymbol 
                          name="creditcard.fill" 
                          size={24} 
                          color={index % 2 === 0 ? "#0984e3" : "#e74c3c"} 
                        />
                        <Text style={styles.bankAccountName}>
                          {account.bankName || 'Banco'}
                        </Text>
                      </View>
                      {account.beneficiaryName && (
                        <View style={styles.bankAccountBeneficiary}>
                          <Text style={styles.bankAccountBeneficiaryLabel}>Beneficiario:</Text>
                          <Text style={styles.bankAccountBeneficiaryValue}>
                            {account.beneficiaryName}
                          </Text>
                        </View>
                      )}
                      <View style={styles.bankAccountInfo}>
                        <View style={styles.bankAccountRow}>
                          <Text style={styles.bankAccountLabel}>Cuenta:</Text>
                          <Text style={styles.bankAccountValue} selectable>
                            {account.accountNumber}
                          </Text>
                        </View>
                        {account.clabe && (
                          <View style={styles.bankAccountRow}>
                            <Text style={styles.bankAccountLabel}>CLABE:</Text>
                            <Text style={styles.bankAccountValue} selectable>
                              {account.clabe}
                            </Text>
                          </View>
                        )}
                        {account.concept && (
                          <View style={styles.bankAccountRow}>
                            <Text style={styles.bankAccountLabel}>Concepto:</Text>
                            <Text style={styles.bankAccountValue}>
                              {account.concept}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  ))
                )}

                <View style={styles.importantNote}>
                  <IconSymbol name="exclamationmark.triangle.fill" size={20} color="#f39c12" />
                  <Text style={styles.importantNoteText}>
                    ⚠️ IMPORTANTE: Después de depositar, sube el comprobante en "Mis Solicitudes" para validar tu depósito.
                  </Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => {
                  setShowBankAccounts(false);
                  router.push('/(tabs)/mis-solicitudes');
                }}
              >
                <Text style={styles.modalButtonText}>Ver Mis Solicitudes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  keyboardView: {
    flex: 1,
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
  menuButton: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f8f9fa',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
    flex: 1,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  howItWorksButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#e8f4f8',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#b8e0f0',
    gap: 8,
  },
  howItWorksButtonText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#0984e3',
    marginLeft: 8,
  },
  howItWorksContent: {
    padding: 16,
  },
  stepCard: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 12,
  },
  stepNumber: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0984e3',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  stepNumberText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 14,
    color: '#636e72',
    lineHeight: 20,
  },
  importantInfoCard: {
    flexDirection: 'row',
    backgroundColor: '#fff3cd',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#ffc107',
    gap: 12,
  },
  importantInfoContent: {
    flex: 1,
  },
  importantInfoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#856404',
    marginBottom: 8,
  },
  importantInfoText: {
    fontSize: 14,
    color: '#856404',
    lineHeight: 22,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#636e72',
    marginBottom: 16,
  },
  amountContainer: {
    marginBottom: 16,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0984e3',
    borderRadius: 12,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0984e3',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2d3436',
    paddingVertical: 8,
  },
  amountInputError: {
    color: '#e74c3c',
  },
  errorText: {
    fontSize: 12,
    color: '#e74c3c',
    marginTop: 8,
    fontWeight: '600',
  },
  quickAmounts: {
    marginTop: 16,
  },
  quickAmountLabel: {
    fontSize: 14,
    color: '#636e72',
    marginBottom: 8,
    fontWeight: '600',
  },
  quickAmountButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  quickAmountButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  quickAmountButtonActive: {
    backgroundColor: '#0984e3',
    borderColor: '#0984e3',
  },
  quickAmountText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  quickAmountTextActive: {
    color: '#fff',
  },
  summaryCard: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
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
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  summaryTotalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0984e3',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
    color: '#2d3436',
  },
  accountCard: {
    backgroundColor: '#e8f5e9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#c8e6c9',
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  accountTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#26de81',
  },
  accountText: {
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 20,
  },
  submitButton: {
    backgroundColor: '#0984e3',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#0984e3',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: '#bdc3c7',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  footer: {
    padding: 16,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  footerText: {
    fontSize: 14,
    color: '#856404',
    textAlign: 'center',
    lineHeight: 20,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#e8f4f8',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#0984e3',
  },
  infoCardText: {
    flex: 1,
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 20,
  },
  availabilityCard: {
    backgroundColor: '#f0f7ff',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    borderWidth: 2,
    borderColor: '#0984e3',
  },
  availabilityLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  availabilityLoadingText: {
    fontSize: 14,
    color: '#636e72',
  },
  availabilityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  availabilityTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0984e3',
    letterSpacing: 0.3,
  },
  availabilityTitleAvailable: {
    color: '#27ae60',
  },
  availabilityMessage: {
    fontSize: 14,
    color: '#2d3436',
    lineHeight: 22,
    marginTop: 12,
    marginBottom: 8,
    fontWeight: '500',
  },
  availabilityMetrics: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    marginBottom: 8,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metricText: {
    fontSize: 13,
    color: '#636e72',
    fontWeight: '500',
  },
  availabilityNote: {
    fontSize: 12,
    color: '#636e72',
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 16,
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#0984e3',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    width: '90%',
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  modalScrollContent: {
    maxHeight: 500,
  },
  requestInfo: {
    padding: 16,
    backgroundColor: '#e8f4f8',
    margin: 16,
    borderRadius: 12,
  },
  requestInfoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0984e3',
    marginBottom: 8,
  },
  requestInfoText: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: '600',
  },
  estimatedDeliveryCard: {
    backgroundColor: '#f0f7ff',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    marginBottom: 16,
    marginHorizontal: 16,
    borderWidth: 2,
    borderColor: '#0984e3',
  },
  estimatedDeliveryLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
    padding: 8,
  },
  estimatedDeliveryLoadingText: {
    fontSize: 14,
    color: '#636e72',
  },
  estimatedDeliveryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  estimatedDeliveryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0984e3',
  },
  estimatedDeliveryTitleAvailable: {
    color: '#27ae60',
  },
  estimatedDeliveryDate: {
    fontSize: 15,
    color: '#2d3436',
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 28,
  },
  estimatedDeliveryNote: {
    fontSize: 12,
    color: '#636e72',
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 16,
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#f39c12',
  },
  bankAccountsSection: {
    padding: 16,
  },
  bankAccountsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
    marginBottom: 16,
    textAlign: 'center',
  },
  bankAccountCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  bankAccountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  bankAccountName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  bankAccountInfo: {
    gap: 8,
  },
  bankAccountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  bankAccountLabel: {
    fontSize: 14,
    color: '#636e72',
    fontWeight: '600',
  },
  bankAccountValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  bankAccountBeneficiary: {
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  bankAccountBeneficiaryLabel: {
    fontSize: 12,
    color: '#636e72',
    fontWeight: '600',
    marginBottom: 4,
  },
  bankAccountBeneficiaryValue: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '600',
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
  importantNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fff3cd',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffc107',
    marginTop: 8,
  },
  importantNoteText: {
    flex: 1,
    fontSize: 14,
    color: '#856404',
    lineHeight: 20,
  },
  modalActions: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  modalButton: {
    backgroundColor: '#0984e3',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  contactButton: {
    backgroundColor: '#0984e3',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 15,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  contactButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalCloseButton: {
    padding: 5,
  },
  contactModalBody: {
    gap: 15,
  },
  contactModalDescription: {
    fontSize: 15,
    color: '#636e72',
    textAlign: 'center',
    marginBottom: 10,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e9ecef',
    gap: 15,
  },
  contactItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0f2f7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactItemContent: {
    flex: 1,
  },
  contactItemLabel: {
    fontSize: 13,
    color: '#636e72',
    fontWeight: '500',
  },
  contactItemValue: {
    fontSize: 16,
    color: '#2d3436',
    fontWeight: 'bold',
  },
});
