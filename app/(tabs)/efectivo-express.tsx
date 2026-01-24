import React, { useState } from 'react';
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
import { createCashExpressRequest, CashExpressRequest } from '@/services/cashExpressApi';

const MAX_AMOUNT = 1000;
const COMMISSION = 65;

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

  // Calcular total a depositar
  const amountNum = parseFloat(amount) || 0;
  const totalToDeposit = amountNum + COMMISSION;
  const isValidAmount = amountNum > 0 && amountNum <= MAX_AMOUNT;
  const isFormValid = isValidAmount && senderName.trim() && senderPhone.trim() && 
                     recipientName.trim() && recipientPhone.trim() && relationship.trim();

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

    Alert.alert(
      '📋 Resumen del Envío',
      `Monto a enviar: $${amountNum.toFixed(2)}\n` +
      `Comisión: $${COMMISSION.toFixed(2)}\n` +
      `Total a depositar: $${totalToDeposit.toFixed(2)}\n\n` +
      `Remitente: ${senderName}\n` +
      `Teléfono: ${senderPhone}\n\n` +
      `Destinatario: ${recipientName}\n` +
      `Teléfono: ${recipientPhone}\n` +
      `Relación: ${relationship}\n\n` +
      `Una vez validado el depósito, se entregará el dinero al destinatario.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            try {
              setLoading(true);
              const response = await createCashExpressRequest({
                amount: amountNum,
                senderName,
                senderPhone,
                recipientName,
                recipientPhone,
                relationship,
              });
              
              // Guardar la solicitud creada y mostrar cuentas bancarias
              setCreatedRequest(response.request || response);
              setShowBankAccounts(true);
              
              // Limpiar formulario
              setAmount('');
              setSenderName('');
              setSenderPhone('');
              setRecipientName('');
              setRecipientPhone('');
              setRelationship('');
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
              Máximo: ${MAX_AMOUNT.toFixed(2)} | Comisión: ${COMMISSION.toFixed(2)} por envío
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
              {amountNum > MAX_AMOUNT && (
                <Text style={styles.errorText}>
                  El monto máximo es ${MAX_AMOUNT.toFixed(2)}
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
                  <Text style={styles.summaryValue}>${COMMISSION.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryTotalLabel}>Total a depositar:</Text>
                  <Text style={styles.summaryTotalValue}>${totalToDeposit.toFixed(2)}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Datos del remitente */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>👤 Datos del Remitente</Text>
            <Text style={styles.sectionSubtitle}>
              Persona que realiza el depósito (fuera de Yuta)
            </Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre completo *</Text>
              <TextInput
                style={styles.input}
                value={senderName}
                onChangeText={setSenderName}
                placeholder="Ej: Juan Pérez"
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Teléfono *</Text>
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

          {/* Datos del destinatario */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📬 Datos del Destinatario</Text>
            <Text style={styles.sectionSubtitle}>
              Persona que recibirá el dinero (en Yuta)
            </Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre completo *</Text>
              <TextInput
                style={styles.input}
                value={recipientName}
                onChangeText={setRecipientName}
                placeholder="Ej: María González"
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Teléfono *</Text>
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
              <Text style={styles.label}>Relación con el destinatario *</Text>
              <TextInput
                style={styles.input}
                value={relationship}
                onChangeText={setRelationship}
                placeholder="Ej: Hermano, Madre, Hijo, etc."
                placeholderTextColor="#999"
              />
            </View>
          </View>

          {/* Información de cuenta */}
          <View style={styles.accountCard}>
            <View style={styles.accountHeader}>
              <IconSymbol name="creditcard.fill" size={24} color="#26de81" />
              <Text style={styles.accountTitle}>Información para Depósito</Text>
            </View>
            <Text style={styles.accountText}>
              Una vez completado el formulario, te proporcionaremos los datos de la cuenta donde realizar el depósito.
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
                Crear Solicitud de Envío
              </Text>
            )}
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              💡 Recuerda: El dinero se entregará solo después de validar el depósito.
            </Text>
          </View>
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
                      • El monto máximo por envío es de ${MAX_AMOUNT.toFixed(2)}{'\n'}
                      • La comisión fija es de ${COMMISSION.toFixed(2)} por envío{'\n'}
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

              <View style={styles.bankAccountsSection}>
                <Text style={styles.bankAccountsTitle}>
                  💳 Deposita en cualquiera de estas cuentas:
                </Text>

                {/* Cuenta BanCoppel */}
                <View style={styles.bankAccountCard}>
                  <View style={styles.bankAccountHeader}>
                    <IconSymbol name="creditcard.fill" size={24} color="#0984e3" />
                    <Text style={styles.bankAccountName}>{BANK_ACCOUNTS.bancoppel.name}</Text>
                  </View>
                  <View style={styles.bankAccountInfo}>
                    <View style={styles.bankAccountRow}>
                      <Text style={styles.bankAccountLabel}>Cuenta:</Text>
                      <Text style={styles.bankAccountValue} selectable>
                        {BANK_ACCOUNTS.bancoppel.account}
                      </Text>
                    </View>
                    <View style={styles.bankAccountRow}>
                      <Text style={styles.bankAccountLabel}>CLABE:</Text>
                      <Text style={styles.bankAccountValue} selectable>
                        {BANK_ACCOUNTS.bancoppel.clabe}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Cuenta Banco Azteca */}
                <View style={styles.bankAccountCard}>
                  <View style={styles.bankAccountHeader}>
                    <IconSymbol name="creditcard.fill" size={24} color="#e74c3c" />
                    <Text style={styles.bankAccountName}>{BANK_ACCOUNTS.bancoAzteca.name}</Text>
                  </View>
                  <View style={styles.bankAccountInfo}>
                    <View style={styles.bankAccountRow}>
                      <Text style={styles.bankAccountLabel}>Cuenta:</Text>
                      <Text style={styles.bankAccountValue} selectable>
                        {BANK_ACCOUNTS.bancoAzteca.account}
                      </Text>
                    </View>
                    <View style={styles.bankAccountRow}>
                      <Text style={styles.bankAccountLabel}>CLABE:</Text>
                      <Text style={styles.bankAccountValue} selectable>
                        {BANK_ACCOUNTS.bancoAzteca.clabe}
                      </Text>
                    </View>
                  </View>
                </View>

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
});
