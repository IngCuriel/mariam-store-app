import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/AuthContext';
import { 
  getCashExpressConfig, 
  updateCashExpressConfig, 
  CashExpressConfig,
  addBalance,
  getBalanceHistory,
  BalanceHistory,
  BankAccount,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
} from '@/services/cashExpressApi';
import DateTimePicker from '@react-native-community/datetimepicker';

const DAYS_OF_WEEK = [
  { value: 0, label: 'Domingo', short: 'Dom' },
  { value: 1, label: 'Lunes', short: 'Lun' },
  { value: 2, label: 'Martes', short: 'Mar' },
  { value: 3, label: 'Miércoles', short: 'Mié' },
  { value: 4, label: 'Jueves', short: 'Jue' },
  { value: 5, label: 'Viernes', short: 'Vie' },
  { value: 6, label: 'Sábado', short: 'Sáb' },
];

export default function ConfigEfectivoExpressScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<CashExpressConfig | null>(null);

  // Estados para días de servicio
  const [serviceDays, setServiceDays] = useState<number[]>([]);

  // Estados para horarios
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('20:00');
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [startTimeDate, setStartTimeDate] = useState(new Date());
  const [endTimeDate, setEndTimeDate] = useState(new Date());

  // Estados para días festivos
  const [holidays, setHolidays] = useState<string[]>([]);
  const [newHoliday, setNewHoliday] = useState('');
  const [showHolidayPicker, setShowHolidayPicker] = useState(false);
  const [holidayDate, setHolidayDate] = useState(new Date());

  // Mensaje personalizado
  const [nonWorkingDayMessage, setNonWorkingDayMessage] = useState('');

  // Estados para monto máximo y comisión
  const [maxAmount, setMaxAmount] = useState(1000);
  const [commissionPercentage, setCommissionPercentage] = useState(6.5);

  // Estados para saldo
  const [availableBalance, setAvailableBalance] = useState(0);
  const [dailyMinimumDeposit, setDailyMinimumDeposit] = useState(500);
  const [balanceHistory, setBalanceHistory] = useState<BalanceHistory[]>([]);
  const [showAddBalanceModal, setShowAddBalanceModal] = useState(false);
  const [newBalanceAmount, setNewBalanceAmount] = useState('');
  const [newBalanceDescription, setNewBalanceDescription] = useState('');
  const [addingBalance, setAddingBalance] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Estados para cuentas bancarias
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showBankAccountModal, setShowBankAccountModal] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<BankAccount | null>(null);
  const [bankAccountForm, setBankAccountForm] = useState({
    beneficiaryName: '',
    accountNumber: '',
    clabe: '',
    concept: '',
    bankName: '',
  });
  const [savingBankAccount, setSavingBankAccount] = useState(false);

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('Acceso denegado', 'Solo los administradores pueden acceder a esta configuración');
      router.back();
      return;
    }
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const data = await getCashExpressConfig();
      setConfig(data);
      setServiceDays(data.serviceDays);
      setStartTime(data.startTime);
      setEndTime(data.endTime);
      setHolidays(data.holidays);
      setNonWorkingDayMessage(data.nonWorkingDayMessage);
      setAvailableBalance(data.availableBalance || 0);
      setDailyMinimumDeposit(data.dailyMinimumDeposit || 500);
      setMaxAmount(data.maxAmount || 1000);
      setCommissionPercentage(data.commissionPercentage || 6.5);
      setBankAccounts(data.bankAccounts || []);

      // Cargar historial de saldo
      loadBalanceHistory();

      // Configurar fechas para los pickers
      const [startHour, startMin] = data.startTime.split(':').map(Number);
      const [endHour, endMin] = data.endTime.split(':').map(Number);
      const start = new Date();
      start.setHours(startHour, startMin, 0, 0);
      const end = new Date();
      end.setHours(endHour, endMin, 0, 0);
      setStartTimeDate(start);
      setEndTimeDate(end);
    } catch (error: any) {
      console.error('Error cargando configuración:', error);
      Alert.alert('Error', 'No se pudo cargar la configuración');
    } finally {
      setLoading(false);
    }
  };

  const toggleDay = (day: number) => {
    if (serviceDays.includes(day)) {
      setServiceDays(serviceDays.filter(d => d !== day));
    } else {
      setServiceDays([...serviceDays, day].sort());
    }
  };

  const handleStartTimeChange = (event: any, selectedDate?: Date) => {
    setShowStartTimePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setStartTimeDate(selectedDate);
      const hours = selectedDate.getHours().toString().padStart(2, '0');
      const minutes = selectedDate.getMinutes().toString().padStart(2, '0');
      setStartTime(`${hours}:${minutes}`);
    }
  };

  const handleEndTimeChange = (event: any, selectedDate?: Date) => {
    setShowEndTimePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setEndTimeDate(selectedDate);
      const hours = selectedDate.getHours().toString().padStart(2, '0');
      const minutes = selectedDate.getMinutes().toString().padStart(2, '0');
      setEndTime(`${hours}:${minutes}`);
    }
  };

  const handleHolidayDateChange = (event: any, selectedDate?: Date) => {
    setShowHolidayPicker(Platform.OS === 'ios');
    if (selectedDate) {
      setHolidayDate(selectedDate);
      const year = selectedDate.getFullYear();
      const month = (selectedDate.getMonth() + 1).toString().padStart(2, '0');
      const day = selectedDate.getDate().toString().padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      
      if (!holidays.includes(dateString)) {
        setHolidays([...holidays, dateString].sort());
      }
      setNewHoliday('');
    }
  };

  const removeHoliday = (date: string) => {
    setHolidays(holidays.filter(d => d !== date));
  };

  const formatHolidayDate = (dateString: string) => {
    try {
      const date = new Date(dateString + 'T00:00:00');
      return date.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  const loadBalanceHistory = async () => {
    try {
      setLoadingHistory(true);
      const data = await getBalanceHistory(20, 0);
      setBalanceHistory(data.history);
    } catch (error: any) {
      console.error('Error cargando historial:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleAddBalance = async () => {
    const amount = parseFloat(newBalanceAmount);
    if (!amount || amount <= 0) {
      Alert.alert('Error', 'Ingresa un monto válido mayor a 0');
      return;
    }

    try {
      setAddingBalance(true);
      const result = await addBalance(amount, newBalanceDescription || undefined);
      setAvailableBalance(result.balance.newBalance);
      setNewBalanceAmount('');
      setNewBalanceDescription('');
      setShowAddBalanceModal(false);
      await loadBalanceHistory();
      Alert.alert('Éxito', 'Abono agregado exitosamente');
    } catch (error: any) {
      console.error('Error agregando abono:', error);
      Alert.alert('Error', error.response?.data?.error || 'No se pudo agregar el abono');
    } finally {
      setAddingBalance(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const handleSave = async () => {
    if (serviceDays.length === 0) {
      Alert.alert('Error', 'Debe seleccionar al menos un día de servicio');
      return;
    }

    try {
      setSaving(true);
      await updateCashExpressConfig({
        serviceDays,
        startTime,
        endTime,
        holidays,
        nonWorkingDayMessage: nonWorkingDayMessage || 'Tu solicitud será procesada el próximo día hábil.',
        dailyMinimumDeposit,
        maxAmount,
        commissionPercentage,
      });
      Alert.alert('Éxito', 'Configuración guardada exitosamente', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      console.error('Error guardando configuración:', error);
      Alert.alert('Error', error.response?.data?.error || 'No se pudo guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0984e3" />
          <Text style={styles.loadingText}>Cargando configuración...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol name="chevron.left" size={24} color="#2d3436" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <IconSymbol name="gearshape.fill" size={28} color="#0984e3" />
          <Text style={styles.headerTitle}>Configuración Efectivo Express</Text>
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Días de Servicio */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Días de Servicio</Text>
          <Text style={styles.sectionDescription}>
            Selecciona los días en los que el servicio estará disponible
          </Text>
          <View style={styles.daysContainer}>
            {DAYS_OF_WEEK.map(day => (
              <TouchableOpacity
                key={day.value}
                style={[
                  styles.dayButton,
                  serviceDays.includes(day.value) && styles.dayButtonActive,
                ]}
                onPress={() => toggleDay(day.value)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.dayButtonText,
                    serviceDays.includes(day.value) && styles.dayButtonTextActive,
                  ]}
                >
                  {day.short}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Horarios */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Horario de Servicio</Text>
          <Text style={styles.sectionDescription}>
            Define el horario en el que se aceptan solicitudes
          </Text>
          <View style={styles.timeContainer}>
            <View style={styles.timeInputGroup}>
              <Text style={styles.timeLabel}>Horario de inicio</Text>
              <TouchableOpacity
                style={styles.timeInput}
                onPress={() => setShowStartTimePicker(true)}
              >
                <IconSymbol name="clock.fill" size={20} color="#0984e3" />
                <Text style={styles.timeInputText}>{startTime}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.timeInputGroup}>
              <Text style={styles.timeLabel}>Horario de fin</Text>
              <TouchableOpacity
                style={styles.timeInput}
                onPress={() => setShowEndTimePicker(true)}
              >
                <IconSymbol name="clock.fill" size={20} color="#0984e3" />
                <Text style={styles.timeInputText}>{endTime}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Días Festivos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Días Festivos</Text>
          <Text style={styles.sectionDescription}>
            Agrega días en los que no se trabajará (feriados, días especiales)
          </Text>
          <View style={styles.holidaysList}>
            {holidays.map(date => (
              <View key={date} style={styles.holidayItem}>
                <Text style={styles.holidayText}>{formatHolidayDate(date)}</Text>
                <TouchableOpacity
                  onPress={() => removeHoliday(date)}
                  style={styles.removeHolidayButton}
                >
                  <IconSymbol name="xmark.circle.fill" size={20} color="#e74c3c" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
          <TouchableOpacity
            style={styles.addHolidayButton}
            onPress={() => setShowHolidayPicker(true)}
          >
            <IconSymbol name="plus.circle.fill" size={20} color="#0984e3" />
            <Text style={styles.addHolidayText}>Agregar día festivo</Text>
          </TouchableOpacity>
        </View>

        {/* Gestión de Saldo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Gestión de Saldo</Text>
          <Text style={styles.sectionDescription}>
            Administra el saldo disponible para procesar solicitudes
          </Text>
          
          {/* Saldo Actual */}
          <View style={styles.balanceCard}>
            <View style={styles.balanceHeader}>
              <IconSymbol name="dollarsign.circle.fill" size={24} color="#27ae60" />
              <Text style={styles.balanceLabel}>Saldo Disponible</Text>
            </View>
            <Text style={styles.balanceAmount}>{formatCurrency(availableBalance)}</Text>
          </View>

          {/* Abono Mínimo Diario */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Abono Mínimo Diario</Text>
            <Text style={styles.inputDescription}>
              Monto mínimo que se abona cada día hábil (por defecto $500)
            </Text>
            <TextInput
              style={styles.amountInput}
              value={dailyMinimumDeposit.toString()}
              onChangeText={(text) => {
                const num = parseFloat(text) || 0;
                if (!isNaN(num) && num >= 0) {
                  setDailyMinimumDeposit(num);
                }
              }}
              keyboardType="numeric"
              placeholder="500"
              placeholderTextColor="#95a5a6"
            />
          </View>

          {/* Botón Agregar Abono */}
          <TouchableOpacity
            style={styles.addBalanceButton}
            onPress={() => setShowAddBalanceModal(true)}
          >
            <IconSymbol name="plus.circle.fill" size={20} color="#fff" />
            <Text style={styles.addBalanceButtonText}>Agregar Abono</Text>
          </TouchableOpacity>

          {/* Historial de Abonos */}
          <View style={styles.historySection}>
            <Text style={styles.historyTitle}>Historial de Abonos</Text>
            {loadingHistory ? (
              <ActivityIndicator size="small" color="#0984e3" style={styles.historyLoading} />
            ) : balanceHistory.length === 0 ? (
              <Text style={styles.emptyHistory}>No hay abonos registrados</Text>
            ) : (
              <View style={styles.historyList}>
                {balanceHistory.map((item) => (
                  <View key={item.id} style={styles.historyItem}>
                    <View style={styles.historyItemHeader}>
                      <View style={styles.historyItemLeft}>
                        <IconSymbol 
                          name={item.amount > 0 ? "arrow.down.circle.fill" : "arrow.up.circle.fill"} 
                          size={18} 
                          color={item.amount > 0 ? "#27ae60" : "#e74c3c"} 
                        />
                        <Text style={styles.historyAmount}>
                          {item.amount > 0 ? '+' : ''}{formatCurrency(item.amount)}
                        </Text>
                      </View>
                      <Text style={styles.historyDate}>{formatDate(item.createdAt)}</Text>
                    </View>
                    {item.description && (
                      <Text style={styles.historyDescription}>{item.description}</Text>
                    )}
                    {item.cashExpressRequest && (
                      <View style={styles.historyRequestInfo}>
                        <View style={styles.historyRequestRow}>
                          <IconSymbol name="doc.text.fill" size={14} color="#0984e3" />
                          <Text style={styles.historyRequestLabel}>Solicitud:</Text>
                          <Text style={styles.historyRequestValue}>{item.cashExpressRequest.folio}</Text>
                        </View>
                        {item.cashExpressRequest.user && (
                          <View style={styles.historyRequestRow}>
                            <IconSymbol name="person.fill" size={14} color="#636e72" />
                            <Text style={styles.historyRequestLabel}>Cliente:</Text>
                            <Text style={styles.historyRequestValue}>{item.cashExpressRequest.user.name}</Text>
                          </View>
                        )}
                        <View style={styles.historyRequestRow}>
                          <IconSymbol name="dollarsign.circle.fill" size={14} color="#27ae60" />
                          <Text style={styles.historyRequestLabel}>Monto:</Text>
                          <Text style={styles.historyRequestValue}>{formatCurrency(item.cashExpressRequest.amount)}</Text>
                        </View>
                      </View>
                    )}
                    <View style={styles.historyBalance}>
                      <Text style={styles.historyBalanceText}>
                        Saldo anterior: {formatCurrency(item.previousBalance)}
                      </Text>
                      <Text style={styles.historyBalanceText}>
                        Saldo nuevo: {formatCurrency(item.newBalance)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Mensaje Personalizado */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mensaje para Días No Laborables</Text>
          <Text style={styles.sectionDescription}>
            Mensaje que verán los usuarios al intentar crear una solicitud fuera del horario
          </Text>
          <TextInput
            style={styles.messageInput}
            value={nonWorkingDayMessage}
            onChangeText={setNonWorkingDayMessage}
            placeholder="Tu solicitud será procesada el próximo día hábil."
            multiline
            numberOfLines={3}
            placeholderTextColor="#95a5a6"
          />
        </View>

        {/* Configuración de Montos y Comisión */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💰 Montos y Comisión</Text>
          <Text style={styles.sectionDescription}>
            Configura el monto máximo permitido y el porcentaje de comisión
          </Text>

          {/* Monto Máximo */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Monto Máximo de Envío *</Text>
            <Text style={styles.inputDescription}>
              Monto máximo que un cliente puede enviar en una sola solicitud
            </Text>
            <TextInput
              style={styles.amountInput}
              value={maxAmount.toString()}
              onChangeText={(text) => {
                const num = parseFloat(text) || 0;
                if (!isNaN(num) && num >= 0 && num <= 100000) {
                  setMaxAmount(num);
                }
              }}
              keyboardType="numeric"
              placeholder="1000"
              placeholderTextColor="#95a5a6"
            />
            <Text style={styles.inputHint}>
              Máximo permitido: $100,000
            </Text>
          </View>

          {/* Porcentaje de Comisión */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Porcentaje de Comisión *</Text>
            <Text style={styles.inputDescription}>
              Porcentaje que se cobrará como comisión sobre el monto a enviar
            </Text>
            <View style={styles.commissionInputContainer}>
              <TextInput
                style={[styles.amountInput, styles.commissionInput]}
                value={commissionPercentage.toString()}
                onChangeText={(text) => {
                  const num = parseFloat(text) || 0;
                  if (!isNaN(num) && num >= 0 && num <= 100) {
                    setCommissionPercentage(num);
                  }
                }}
                keyboardType="decimal-pad"
                placeholder="6.5"
                placeholderTextColor="#95a5a6"
              />
              <View style={styles.percentSymbol}>
                <Text style={styles.percentSymbolText}>%</Text>
              </View>
            </View>
            <Text style={styles.inputHint}>
              Ejemplo: {commissionPercentage}% sobre {formatCurrency(maxAmount)} = {formatCurrency((maxAmount * commissionPercentage) / 100)} de comisión
            </Text>
          </View>
        </View>

        {/* Gestión de Cuentas Bancarias */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>💳 Cuentas Bancarias</Text>
            <TouchableOpacity
              style={styles.addAccountButton}
              onPress={() => {
                setEditingBankAccount(null);
                setBankAccountForm({
                  beneficiaryName: '',
                  accountNumber: '',
                  clabe: '',
                  concept: '',
                  bankName: '',
                });
                setShowBankAccountModal(true);
              }}
            >
              <IconSymbol name="plus.circle.fill" size={20} color="#0984e3" />
              <Text style={styles.addAccountButtonText}>Agregar Cuenta</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.sectionDescription}>
            Configura las cuentas bancarias donde los clientes pueden realizar depósitos
          </Text>

          {bankAccounts.length === 0 ? (
            <View style={styles.emptyAccounts}>
              <IconSymbol name="creditcard" size={48} color="#bdc3c7" />
              <Text style={styles.emptyAccountsText}>No hay cuentas configuradas</Text>
              <Text style={styles.emptyAccountsSubtext}>
                Agrega al menos una cuenta para que los clientes puedan depositar
              </Text>
            </View>
          ) : (
            <View style={styles.accountsList}>
              {bankAccounts.map((account) => (
                <View key={account.id} style={styles.accountCard}>
                  <View style={styles.accountCardHeader}>
                    <View style={styles.accountCardInfo}>
                      <IconSymbol name="creditcard.fill" size={24} color="#0984e3" />
                      <View style={styles.accountCardTitle}>
                        <Text style={styles.accountBankName}>
                          {account.bankName || 'Banco'}
                        </Text>
                        <Text style={styles.accountBeneficiary}>
                          {account.beneficiaryName}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.accountCardActions}>
                      <TouchableOpacity
                        style={styles.editAccountButton}
                        onPress={() => {
                          setEditingBankAccount(account);
                          setBankAccountForm({
                            beneficiaryName: account.beneficiaryName,
                            accountNumber: account.accountNumber,
                            clabe: account.clabe || '',
                            concept: account.concept || '',
                            bankName: account.bankName || '',
                          });
                          setShowBankAccountModal(true);
                        }}
                      >
                        <IconSymbol name="pencil" size={18} color="#0984e3" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.deleteAccountButton}
                        onPress={() => {
                          Alert.alert(
                            'Eliminar Cuenta',
                            `¿Estás seguro de eliminar la cuenta de ${account.beneficiaryName}?`,
                            [
                              { text: 'Cancelar', style: 'cancel' },
                              {
                                text: 'Eliminar',
                                style: 'destructive',
                                onPress: async () => {
                                  try {
                                    await deleteBankAccount(account.id);
                                    setBankAccounts(bankAccounts.filter(a => a.id !== account.id));
                                    Alert.alert('Éxito', 'Cuenta eliminada exitosamente');
                                  } catch (error: any) {
                                    Alert.alert('Error', error.response?.data?.error || 'No se pudo eliminar la cuenta');
                                  }
                                },
                              },
                            ]
                          );
                        }}
                      >
                        <IconSymbol name="trash.fill" size={18} color="#e74c3c" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.accountDetails}>
                    <View style={styles.accountDetailRow}>
                      <Text style={styles.accountDetailLabel}>Cuenta:</Text>
                      <Text style={styles.accountDetailValue} selectable>
                        {account.accountNumber}
                      </Text>
                    </View>
                    {account.clabe && (
                      <View style={styles.accountDetailRow}>
                        <Text style={styles.accountDetailLabel}>CLABE:</Text>
                        <Text style={styles.accountDetailValue} selectable>
                          {account.clabe}
                        </Text>
                      </View>
                    )}
                    {account.concept && (
                      <View style={styles.accountDetailRow}>
                        <Text style={styles.accountDetailLabel}>Concepto:</Text>
                        <Text style={styles.accountDetailValue}>
                          {account.concept}
                        </Text>
                      </View>
                    )}
                  </View>
                  {account.isActive === false && (
                    <View style={styles.inactiveBadge}>
                      <Text style={styles.inactiveBadgeText}>Inactiva</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Botón Guardar */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <IconSymbol name="checkmark.circle.fill" size={22} color="#fff" />
              <Text style={styles.saveButtonText}>Guardar Configuración</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Modal para Agregar Abono */}
      <Modal
        visible={showAddBalanceModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddBalanceModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Agregar Abono de Saldo</Text>
              <TouchableOpacity
                onPress={() => setShowAddBalanceModal(false)}
                style={styles.modalCloseButton}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#95a5a6" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Monto *</Text>
                <TextInput
                  style={styles.amountInput}
                  value={newBalanceAmount}
                  onChangeText={setNewBalanceAmount}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#95a5a6"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Descripción (opcional)</Text>
                <TextInput
                  style={styles.messageInput}
                  value={newBalanceDescription}
                  onChangeText={setNewBalanceDescription}
                  placeholder="Ej: Abono inicial, Depósito bancario, etc."
                  multiline
                  numberOfLines={2}
                  placeholderTextColor="#95a5a6"
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancelButton}
                  onPress={() => {
                    setShowAddBalanceModal(false);
                    setNewBalanceAmount('');
                    setNewBalanceDescription('');
                  }}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalConfirmButton, addingBalance && styles.modalConfirmButtonDisabled]}
                  onPress={handleAddBalance}
                  disabled={addingBalance}
                >
                  {addingBalance ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalConfirmText}>Agregar</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Time Pickers */}
      {showStartTimePicker && (
        <DateTimePicker
          value={startTimeDate}
          mode="time"
          is24Hour={true}
          display="default"
          onChange={handleStartTimeChange}
        />
      )}
      {showEndTimePicker && (
        <DateTimePicker
          value={endTimeDate}
          mode="time"
          is24Hour={true}
          display="default"
          onChange={handleEndTimeChange}
        />
      )}
      {showHolidayPicker && (
        <DateTimePicker
          value={holidayDate}
          mode="date"
          display="default"
          onChange={handleHolidayDateChange}
          minimumDate={new Date()}
        />
      )}

      {/* Modal para Agregar/Editar Cuenta Bancaria */}
      <Modal
        visible={showBankAccountModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowBankAccountModal(false);
          setEditingBankAccount(null);
          setBankAccountForm({
            beneficiaryName: '',
            accountNumber: '',
            clabe: '',
            concept: '',
            bankName: '',
          });
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingBankAccount ? 'Editar Cuenta Bancaria' : 'Agregar Cuenta Bancaria'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setShowBankAccountModal(false);
                  setEditingBankAccount(null);
                  setBankAccountForm({
                    beneficiaryName: '',
                    accountNumber: '',
                    clabe: '',
                    concept: '',
                    bankName: '',
                  });
                }}
                style={styles.modalCloseButton}
              >
                <IconSymbol name="xmark.circle.fill" size={24} color="#95a5a6" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombre del Banco *</Text>
                <TextInput
                  style={styles.input}
                  value={bankAccountForm.bankName}
                  onChangeText={(text) => setBankAccountForm({ ...bankAccountForm, bankName: text })}
                  placeholder="Ej: BanCoppel, Banco Azteca, etc."
                  placeholderTextColor="#95a5a6"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombre del Beneficiario *</Text>
                <TextInput
                  style={styles.input}
                  value={bankAccountForm.beneficiaryName}
                  onChangeText={(text) => setBankAccountForm({ ...bankAccountForm, beneficiaryName: text })}
                  placeholder="Ej: Mini Super Curiel"
                  placeholderTextColor="#95a5a6"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Número de Cuenta *</Text>
                <TextInput
                  style={styles.input}
                  value={bankAccountForm.accountNumber}
                  onChangeText={(text) => setBankAccountForm({ ...bankAccountForm, accountNumber: text })}
                  placeholder="Ej: 4169 1601 0000 0000"
                  placeholderTextColor="#95a5a6"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>CLABE (opcional)</Text>
                <TextInput
                  style={styles.input}
                  value={bankAccountForm.clabe}
                  onChangeText={(text) => setBankAccountForm({ ...bankAccountForm, clabe: text })}
                  placeholder="Ej: 137 110 0000 0000 0000"
                  placeholderTextColor="#95a5a6"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Concepto o Referencia (opcional)</Text>
                <TextInput
                  style={styles.messageInput}
                  value={bankAccountForm.concept}
                  onChangeText={(text) => setBankAccountForm({ ...bankAccountForm, concept: text })}
                  placeholder="Ej: Efectivo Express - [Folio]"
                  placeholderTextColor="#95a5a6"
                  multiline
                  numberOfLines={2}
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancelButton}
                  onPress={() => {
                    setShowBankAccountModal(false);
                    setEditingBankAccount(null);
                    setBankAccountForm({
                      beneficiaryName: '',
                      accountNumber: '',
                      clabe: '',
                      concept: '',
                      bankName: '',
                    });
                  }}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalConfirmButton, savingBankAccount && styles.modalConfirmButtonDisabled]}
                  onPress={async () => {
                    if (!bankAccountForm.beneficiaryName.trim() || !bankAccountForm.accountNumber.trim() || !bankAccountForm.bankName.trim()) {
                      Alert.alert('Error', 'Completa los campos obligatorios (Banco, Beneficiario y Número de Cuenta)');
                      return;
                    }

                    try {
                      setSavingBankAccount(true);
                      if (editingBankAccount) {
                        const updated = await updateBankAccount(editingBankAccount.id, {
                          beneficiaryName: bankAccountForm.beneficiaryName.trim(),
                          accountNumber: bankAccountForm.accountNumber.trim(),
                          clabe: bankAccountForm.clabe.trim() || undefined,
                          concept: bankAccountForm.concept.trim() || undefined,
                          bankName: bankAccountForm.bankName.trim(),
                        });
                        setBankAccounts(bankAccounts.map(a => a.id === updated.id ? updated : a));
                        Alert.alert('Éxito', 'Cuenta actualizada exitosamente');
                      } else {
                        const newAccount = await createBankAccount({
                          beneficiaryName: bankAccountForm.beneficiaryName.trim(),
                          accountNumber: bankAccountForm.accountNumber.trim(),
                          clabe: bankAccountForm.clabe.trim() || undefined,
                          concept: bankAccountForm.concept.trim() || undefined,
                          bankName: bankAccountForm.bankName.trim(),
                        });
                        setBankAccounts([...bankAccounts, newAccount]);
                        Alert.alert('Éxito', 'Cuenta agregada exitosamente');
                      }
                      setShowBankAccountModal(false);
                      setEditingBankAccount(null);
                      setBankAccountForm({
                        beneficiaryName: '',
                        accountNumber: '',
                        clabe: '',
                        concept: '',
                        bankName: '',
                      });
                    } catch (error: any) {
                      Alert.alert('Error', error.response?.data?.error || 'No se pudo guardar la cuenta');
                    } finally {
                      setSavingBankAccount(false);
                    }
                  }}
                  disabled={savingBankAccount}
                >
                  {savingBankAccount ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalConfirmText}>
                      {editingBankAccount ? 'Guardar Cambios' : 'Agregar'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#636e72',
  },
  header: {
    backgroundColor: '#fff',
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2d3436',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 13,
    color: '#636e72',
    marginBottom: 16,
    lineHeight: 18,
  },
  daysContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dayButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e9ecef',
    backgroundColor: '#fff',
    minWidth: 70,
    alignItems: 'center',
  },
  dayButtonActive: {
    backgroundColor: '#0984e3',
    borderColor: '#0984e3',
  },
  dayButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#636e72',
  },
  dayButtonTextActive: {
    color: '#fff',
  },
  timeContainer: {
    gap: 16,
  },
  timeInputGroup: {
    gap: 8,
  },
  timeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
  },
  timeInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  timeInputText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2d3436',
  },
  holidaysList: {
    gap: 10,
    marginBottom: 12,
  },
  holidayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  holidayText: {
    fontSize: 14,
    color: '#2d3436',
    fontWeight: '500',
  },
  removeHolidayButton: {
    padding: 4,
  },
  addHolidayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#0984e3',
    borderStyle: 'dashed',
  },
  addHolidayText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0984e3',
  },
  messageInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#2d3436',
    borderWidth: 1,
    borderColor: '#e9ecef',
    textAlignVertical: 'top',
    minHeight: 80,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0984e3',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 10,
    marginTop: 8,
    shadowColor: '#0984e3',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  balanceCard: {
    backgroundColor: '#f0f7ff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#27ae60',
  },
  balanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  balanceLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#636e72',
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#27ae60',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
    marginBottom: 4,
  },
  inputDescription: {
    fontSize: 12,
    color: '#95a5a6',
    marginBottom: 8,
  },
  amountInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
    color: '#2d3436',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  addBalanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27ae60',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
    marginBottom: 20,
  },
  addBalanceButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  historySection: {
    marginTop: 8,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2d3436',
    marginBottom: 12,
  },
  historyLoading: {
    padding: 20,
  },
  emptyHistory: {
    fontSize: 14,
    color: '#95a5a6',
    textAlign: 'center',
    padding: 20,
    fontStyle: 'italic',
  },
  historyList: {
    gap: 12,
  },
  historyItem: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#0984e3',
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2d3436',
  },
  historyDate: {
    fontSize: 12,
    color: '#95a5a6',
  },
  historyDescription: {
    fontSize: 13,
    color: '#636e72',
    marginBottom: 8,
  },
  historyBalance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  historyBalanceText: {
    fontSize: 12,
    color: '#95a5a6',
  },
  historyRequestInfo: {
    backgroundColor: '#f0f7ff',
    borderRadius: 6,
    padding: 10,
    marginTop: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#0984e3',
  },
  historyRequestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  historyRequestLabel: {
    fontSize: 12,
    color: '#636e72',
    fontWeight: '600',
  },
  historyRequestValue: {
    fontSize: 12,
    color: '#2d3436',
    fontWeight: '600',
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
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2d3436',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalBody: {
    gap: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#636e72',
  },
  modalConfirmButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#27ae60',
    alignItems: 'center',
  },
  modalConfirmButtonDisabled: {
    opacity: 0.6,
  },
  modalConfirmText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addAccountButton: {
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
  addAccountButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0984e3',
  },
  emptyAccounts: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  emptyAccountsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#636e72',
    marginTop: 12,
  },
  emptyAccountsSubtext: {
    fontSize: 14,
    color: '#95a5a6',
    marginTop: 4,
    textAlign: 'center',
  },
  accountsList: {
    gap: 12,
    marginTop: 12,
  },
  accountCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e9ecef',
    position: 'relative',
  },
  accountCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  accountCardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  accountCardTitle: {
    flex: 1,
  },
  accountBankName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0984e3',
    marginBottom: 4,
  },
  accountBeneficiary: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2d3436',
  },
  accountCardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  editAccountButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#e8f4f8',
  },
  deleteAccountButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#fee',
  },
  accountDetails: {
    gap: 8,
  },
  accountDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  accountDetailLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#636e72',
    minWidth: 80,
  },
  accountDetailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#2d3436',
    flex: 1,
    textAlign: 'right',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  inactiveBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#fee',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  inactiveBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#e74c3c',
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#2d3436',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  inputHint: {
    fontSize: 12,
    color: '#95a5a6',
    marginTop: 4,
    fontStyle: 'italic',
  },
  commissionInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  commissionInput: {
    flex: 1,
  },
  percentSymbol: {
    width: 40,
    height: 48,
    backgroundColor: '#e8f4f8',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0984e3',
  },
  percentSymbolText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0984e3',
  },
});

