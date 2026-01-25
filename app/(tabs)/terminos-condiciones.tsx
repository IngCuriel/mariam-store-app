import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';

export default function TerminosCondicionesScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <IconSymbol name="chevron.left" size={24} color="#2d3436" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <IconSymbol name="doc.text.fill" size={32} color="#0984e3" />
          <Text style={styles.headerTitle}>Términos y Condiciones</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <Text style={styles.lastUpdated}>
            Última actualización: {new Date().toLocaleDateString('es-MX', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>1. Aceptación de los Términos</Text>
            <Text style={styles.sectionText}>
              Al acceder y utilizar la aplicación Mini Super Curiel, usted acepta cumplir con estos términos y condiciones. Si no está de acuerdo con alguna parte de estos términos, no debe utilizar nuestros servicios.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>2. Descripción del Servicio</Text>
            <Text style={styles.sectionText}>
              Mini Super Curiel es una plataforma digital que permite a los usuarios:
            </Text>
            <View style={styles.listContainer}>
              <Text style={styles.listItem}>• Realizar compras de productos disponibles en nuestro catálogo</Text>
              <Text style={styles.listItem}>• Solicitar servicios de envío de efectivo (Efectivo Express)</Text>
              <Text style={styles.listItem}>• Gestionar pedidos y solicitudes</Text>
              <Text style={styles.listItem}>• Acceder a información sobre productos y servicios</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>3. Registro de Usuario</Text>
            <Text style={styles.sectionText}>
              Para utilizar nuestros servicios, debe crear una cuenta proporcionando información precisa y completa. Usted es responsable de:
            </Text>
            <View style={styles.listContainer}>
              <Text style={styles.listItem}>• Mantener la confidencialidad de su contraseña</Text>
              <Text style={styles.listItem}>• Todas las actividades que ocurran bajo su cuenta</Text>
              <Text style={styles.listItem}>• Notificarnos inmediatamente de cualquier uso no autorizado</Text>
              <Text style={styles.listItem}>• Proporcionar información veraz y actualizada</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>4. Compras y Pagos</Text>
            <Text style={styles.sectionText}>
              Al realizar una compra, usted acepta:
            </Text>
            <View style={styles.listContainer}>
              <Text style={styles.listItem}>• Proporcionar información de pago precisa y válida</Text>
              <Text style={styles.listItem}>• Pagar todos los cargos asociados con su compra</Text>
              <Text style={styles.listItem}>• Aceptar que los precios pueden cambiar sin previo aviso</Text>
              <Text style={styles.listItem}>• Entender que los productos están sujetos a disponibilidad</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>5. Servicio Efectivo Express</Text>
            <Text style={styles.sectionText}>
              El servicio de envío de efectivo está sujeto a:
            </Text>
            <View style={styles.listContainer}>
              <Text style={styles.listItem}>• Verificación de identidad del remitente y destinatario</Text>
              <Text style={styles.listItem}>• Validación de comprobantes de depósito</Text>
              <Text style={styles.listItem}>• Cumplimiento de horarios y fechas de disponibilidad</Text>
              <Text style={styles.listItem}>• Políticas de cancelación y reembolso específicas del servicio</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>6. Política de Privacidad</Text>
            <Text style={styles.sectionText}>
              Respetamos su privacidad y protegemos sus datos personales de acuerdo con nuestra Política de Privacidad. Al usar nuestros servicios, usted acepta la recopilación y uso de información según se describe en dicha política.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>7. Propiedad Intelectual</Text>
            <Text style={styles.sectionText}>
              Todo el contenido de la aplicación, incluyendo pero no limitado a textos, gráficos, logos, iconos, imágenes y software, es propiedad de Mini Super Curiel o sus proveedores de contenido y está protegido por leyes de propiedad intelectual.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>8. Limitación de Responsabilidad</Text>
            <Text style={styles.sectionText}>
              Mini Super Curiel no será responsable por:
            </Text>
            <View style={styles.listContainer}>
              <Text style={styles.listItem}>• Daños indirectos, incidentales o consecuentes</Text>
              <Text style={styles.listItem}>• Pérdida de datos o beneficios</Text>
              <Text style={styles.listItem}>• Interrupciones del servicio por causas fuera de nuestro control</Text>
              <Text style={styles.listItem}>• Errores u omisiones en el contenido</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>9. Modificaciones de los Términos</Text>
            <Text style={styles.sectionText}>
              Nos reservamos el derecho de modificar estos términos en cualquier momento. Las modificaciones entrarán en vigor inmediatamente después de su publicación. Su uso continuado del servicio constituye su aceptación de los términos modificados.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>10. Cancelación y Terminación</Text>
            <Text style={styles.sectionText}>
              Podemos suspender o terminar su acceso al servicio en cualquier momento, sin previo aviso, por cualquier motivo, incluyendo pero no limitado a violación de estos términos.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>11. Ley Aplicable</Text>
            <Text style={styles.sectionText}>
              Estos términos se rigen por las leyes de México. Cualquier disputa relacionada con estos términos será resuelta en los tribunales competentes de México.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>12. Contacto</Text>
            <Text style={styles.sectionText}>
              Si tiene preguntas sobre estos términos y condiciones, puede contactarnos a través de:
            </Text>
            <View style={styles.contactContainer}>
              <Text style={styles.contactItem}>Email: soporte@mariamstore.com</Text>
              <Text style={styles.contactItem}>Teléfono: [Número de contacto]</Text>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Al utilizar Mini Super Curiel, usted reconoce que ha leído, entendido y acepta estar sujeto a estos términos y condiciones.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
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
  content: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  lastUpdated: {
    fontSize: 12,
    color: '#95a5a6',
    marginBottom: 24,
    fontStyle: 'italic',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0984e3',
    marginBottom: 12,
  },
  sectionText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#2d3436',
    marginBottom: 8,
  },
  listContainer: {
    marginTop: 8,
    paddingLeft: 8,
  },
  listItem: {
    fontSize: 14,
    lineHeight: 22,
    color: '#2d3436',
    marginBottom: 6,
  },
  contactContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  contactItem: {
    fontSize: 14,
    lineHeight: 22,
    color: '#2d3436',
    marginBottom: 4,
  },
  footer: {
    marginTop: 32,
    padding: 16,
    backgroundColor: '#e8f4f8',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#0984e3',
  },
  footerText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#2d3436',
    fontWeight: '500',
    textAlign: 'center',
  },
});

