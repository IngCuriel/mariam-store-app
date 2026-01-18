import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="pedidos" />
      <Stack.Screen name="solicitudes" />
      <Stack.Screen name="pedidos/[id]" />
      <Stack.Screen name="solicitudes/[id]" />
    </Stack>
  );
}

