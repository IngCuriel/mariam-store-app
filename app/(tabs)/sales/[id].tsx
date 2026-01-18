import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import api from "../../api/api.js";
import { IconSymbol } from "@/components/ui/icon-symbol";

export default function SaleDetail() {
  const params = useLocalSearchParams<{
    id: string;
    startDate?: string;
    endDate?: string;
    selectedBranch?: string;
  }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const [sale, setSale] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('📄 SaleDetail montado, id recibido:', id);
    if (id) {
      loadSale();
    } else {
      setError("No se proporcionó un ID de venta");
      setLoading(false);
    }
  }, [id]);

  const loadSale = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get(`/sales/${id}`);
      if (res.data) {
        setSale(res.data);
      } else {
        setError("No se encontró la venta");
      }
    } catch (err: any) {
      console.error("Error al obtener venta:", err);
      setError(err.response?.data?.error || "Error al cargar el detalle de la venta");
    } finally {
      setLoading(false);
    }
  };

  const dateFormat = (date: string) => {
    try {
      const fecha = new Date(date);
      if (isNaN(fecha.getTime())) return date;
      
      return fecha.toLocaleString("es-MX", {
        timeZone: "America/Mexico_City",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch (e) {
      return date;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#34ace0" />
        <Text style={styles.loadingText}>Cargando detalle de venta...</Text>
      </View>
    );
  }

  if (error || !sale) {
    return (
      <View style={styles.errorContainer}>
        <IconSymbol name="exclamationmark.triangle.fill" size={48} color="#fc5c65" />
        <Text style={styles.errorText}>{error || "No se encontró la venta"}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadSale}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => {
            // Pasar los filtros como parámetros para restaurarlos
            router.push({
              pathname: '/(tabs)/sales',
              params: {
                startDate: params.startDate,
                endDate: params.endDate,
                selectedBranch: params.selectedBranch,
              }
            } as any);
          }}
        >
          <Text style={styles.backButtonText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const details = sale.details || [];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => {
            // Pasar los filtros como parámetros para restaurarlos
            router.push({
              pathname: '/(tabs)/sales',
              params: {
                startDate: params.startDate,
                endDate: params.endDate,
                selectedBranch: params.selectedBranch,
              }
            } as any);
          }} 
          style={styles.backButtonHeader}
        >
          <IconSymbol name="chevron.left" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalle de Venta</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Información Principal */}
        <View style={styles.mainCard}>
          <View style={styles.folioContainer}>
            <Text style={styles.folioLabel}>Folio</Text>
            <Text style={styles.folioValue}>{sale.folio || `TK ${sale.id}`}</Text>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <IconSymbol name="calendar" size={20} color="#666" />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Fecha</Text>
                <Text style={styles.infoValue}>{dateFormat(sale.createdAt)}</Text>
              </View>
            </View>

            {sale.branch && (
              <View style={styles.infoItem}>
                <IconSymbol name="mappin.circle.fill" size={20} color="#666" />
                <View style={styles.infoTextContainer}>
                  <Text style={styles.infoLabel}>Sucursal</Text>
                  <Text style={styles.infoValue}>{sale.branch}</Text>
                </View>
              </View>
            )}

            {sale.cashRegister && (
              <View style={styles.infoItem}>
                <IconSymbol name="creditcard.fill" size={20} color="#666" />
                <View style={styles.infoTextContainer}>
                  <Text style={styles.infoLabel}>Caja</Text>
                  <Text style={styles.infoValue}>{sale.cashRegister}</Text>
                </View>
              </View>
            )}

            {sale.paymentMethod && (
              <View style={styles.infoItem}>
                <IconSymbol name="banknote.fill" size={20} color="#666" />
                <View style={styles.infoTextContainer}>
                  <Text style={styles.infoLabel}>Método de Pago</Text>
                  <Text style={styles.infoValue}>{sale.paymentMethod}</Text>
                </View>
              </View>
            )}

            <View style={styles.infoItem}>
              <IconSymbol name="person.fill" size={20} color="#666" />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Cliente</Text>
                <Text style={styles.infoValue}>{sale.clientName || "Público general"}</Text>
              </View>
            </View>

            {sale.status && (
              <View style={styles.infoItem}>
                <IconSymbol name="checkmark.circle.fill" size={20} color="#666" />
                <View style={styles.infoTextContainer}>
                  <Text style={styles.infoLabel}>Estado</Text>
                  <Text style={[styles.infoValue, styles.statusValue]}>{sale.status}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Productos */}
        <View style={styles.productsCard}>
          <Text style={styles.sectionTitle}>Productos ({details.length})</Text>
          
          {details.length === 0 ? (
            <View style={styles.emptyProducts}>
              <Text style={styles.emptyProductsText}>No hay productos en esta venta</Text>
            </View>
          ) : (
            <View style={styles.productsList}>
              {details.map((item: any, index: number) => (
                <View key={item.id || index} style={styles.productItem}>
                  <View style={styles.productHeader}>
                    <Text style={styles.productName} numberOfLines={2}>
                      {item.productName || "Producto sin nombre"}
                    </Text>
                    <Text style={styles.productSubtotal}>
                      ${item.subTotal?.toFixed(2) || "0.00"}
                    </Text>
                  </View>
                  <View style={styles.productDetails}>
                    <View style={styles.productDetailRow}>
                      <Text style={styles.productDetailLabel}>Cantidad:</Text>
                      <Text style={styles.productDetailValue}>{item.quantity || 0}</Text>
                    </View>
                    <View style={styles.productDetailRow}>
                      <Text style={styles.productDetailLabel}>Precio unitario:</Text>
                      <Text style={styles.productDetailValue}>
                        ${item.price?.toFixed(2) || "0.00"}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Resumen de Totales */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total de productos:</Text>
            <Text style={styles.summaryValue}>
              {details.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0)}
            </Text>
          </View>
          <View style={[styles.summaryRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total:</Text>
            <Text style={styles.totalValue}>
              ${sale.total?.toFixed(2) || "0.00"}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f7f7f7",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  loadingText: {
    marginTop: 12,
    color: "#666",
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    color: "#fc5c65",
    marginTop: 16,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: "#34ace0",
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  backButton: {
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backButtonText: {
    color: "#666",
    fontSize: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  backButtonHeader: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  scrollView: {
    flex: 1,
  },
  mainCard: {
    backgroundColor: "#fff",
    margin: 16,
    marginBottom: 12,
    padding: 20,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  folioContainer: {
    alignItems: "center",
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: "#e0e0e0",
  },
  folioLabel: {
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
  },
  folioValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#34ace0",
  },
  infoGrid: {
    gap: 16,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: "#666",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  statusValue: {
    textTransform: "capitalize",
  },
  productsCard: {
    backgroundColor: "#fff",
    margin: 16,
    marginTop: 0,
    marginBottom: 12,
    padding: 20,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 16,
  },
  emptyProducts: {
    padding: 32,
    alignItems: "center",
  },
  emptyProductsText: {
    color: "#999",
    fontSize: 14,
  },
  productsList: {
    gap: 12,
  },
  productItem: {
    padding: 16,
    backgroundColor: "#f9f9f9",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  productHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  productName: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginRight: 12,
  },
  productSubtotal: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#26de81",
  },
  productDetails: {
    gap: 8,
  },
  productDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  productDetailLabel: {
    fontSize: 14,
    color: "#666",
  },
  productDetailValue: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  summaryCard: {
    backgroundColor: "#fff",
    margin: 16,
    marginTop: 0,
    marginBottom: 32,
    padding: 20,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 16,
    color: "#666",
  },
  summaryValue: {
    fontSize: 16,
    color: "#333",
    fontWeight: "600",
  },
  totalRow: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 2,
    borderTopColor: "#e0e0e0",
  },
  totalLabel: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  totalValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#26de81",
  },
});