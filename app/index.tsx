import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';

export default function IndexScreen() {
  const router = useRouter();
  const { loading } = useAuth();

  useEffect(() => {
    // Esperar a que termine de cargar la autenticación
    if (!loading) {
      // Redirigir siempre a la tienda, sin importar si está logueado o no
      router.replace('/(tabs)/');
    }
  }, [loading, router]);

  // Mostrar un loading mientras redirige
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#0984e3" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});

