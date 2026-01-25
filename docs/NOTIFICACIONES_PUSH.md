# 📱 Notificaciones Push - Guía de Implementación Futura

## Resumen

Este documento describe cómo implementar notificaciones push nativas para notificar a los administradores cuando se crea un nuevo pedido.

## Estado Actual

Actualmente, el sistema implementa:

✅ **Badge en el menú lateral** - Muestra contador de pedidos pendientes  
✅ **Polling inteligente** - Verifica nuevos pedidos cada 30 segundos cuando la app está activa  
✅ **Indicador visual en header** - Badge en la pantalla de pedidos del admin  
✅ **Actualización automática** - Los datos se refrescan cuando la pantalla recibe foco

## Implementación de Push Notifications (Opcional)

### Opción 1: Expo Notifications (Recomendado)

#### 1. Instalar dependencias

```bash
cd mariam-store-app
npx expo install expo-notifications
```

#### 2. Configurar permisos

En `app.json` o `app.config.js`:

```json
{
  "expo": {
    "plugins": [
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png",
          "color": "#0984e3",
          "sounds": ["./assets/notification-sound.wav"]
        }
      ]
    ]
  }
}
```

#### 3. Crear servicio de notificaciones

Crear `services/notificationsService.ts`:

```typescript
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// Configurar cómo se manejan las notificaciones cuando la app está en primer plano
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotifications() {
  if (!Device.isDevice) {
    console.warn('Las notificaciones push solo funcionan en dispositivos físicos');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('Permisos de notificación denegados');
    return null;
  }

  const token = (await Notifications.getExpoPushTokenAsync()).data;
  console.log('Push token:', token);

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0984e3',
    });
  }

  return token;
}

export function setupNotificationListeners(navigation: any) {
  // Listener para cuando se recibe una notificación en primer plano
  Notifications.addNotificationReceivedListener(notification => {
    console.log('Notificación recibida:', notification);
  });

  // Listener para cuando el usuario toca una notificación
  Notifications.addNotificationResponseReceivedListener(response => {
    console.log('Usuario tocó la notificación:', response);
    const data = response.notification.request.content.data;
    
    if (data?.orderId) {
      navigation.navigate('/(tabs)/admin/pedidos', {
        screen: 'pedidos/[id]',
        params: { id: data.orderId },
      });
    }
  });
}
```

#### 4. Registrar token en el backend

Cuando un admin inicia sesión, enviar el token al backend:

```typescript
// En el contexto de autenticación o después del login
const token = await registerForPushNotifications();
if (token) {
  await api.post('/users/push-token', { token });
}
```

#### 5. Backend: Enviar notificación cuando se crea un pedido

En `mariam-pos-web-api/src/controllers/ordersController.js`:

```javascript
import { Expo } from 'expo-server-sdk';

const expo = new Expo();

export const createOrder = async (req, res) => {
  try {
    // ... código existente para crear el pedido ...

    // Obtener tokens de push de todos los administradores
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: { pushToken: true }
    });

    const messages = admins
      .filter(admin => admin.pushToken && Expo.isExpoPushToken(admin.pushToken))
      .map(admin => ({
        to: admin.pushToken,
        sound: 'default',
        title: '🛒 Nuevo Pedido',
        body: `Pedido #${order.folio} por ${order.user.name} - $${order.total.toFixed(2)}`,
        data: { orderId: order.id },
        badge: 1,
      }));

    // Enviar notificaciones en lotes
    const chunks = expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      try {
        await expo.sendPushNotificationsAsync(chunk);
      } catch (error) {
        console.error('Error enviando notificaciones:', error);
      }
    }

    res.status(201).json({
      message: 'Pedido creado exitosamente',
      order
    });
  } catch (error) {
    // ... manejo de errores ...
  }
};
```

#### 6. Instalar SDK en backend

```bash
cd mariam-pos-web-api
npm install expo-server-sdk
```

### Opción 2: Firebase Cloud Messaging (FCM)

Para una solución más robusta y escalable, se puede usar FCM directamente.

### Opción 3: WebSockets (Tiempo Real)

Para actualizaciones en tiempo real sin polling:

1. Instalar `socket.io` en backend
2. Instalar `socket.io-client` en frontend
3. Conectar cuando la app está activa
4. Emitir evento cuando se crea un pedido
5. Escuchar eventos en el frontend

## Recomendaciones

1. **Corto plazo**: Usar la solución actual (badge + polling) - ya implementada ✅
2. **Mediano plazo**: Agregar Expo Notifications para notificaciones push
3. **Largo plazo**: Considerar WebSockets para actualizaciones en tiempo real

## Consideraciones

- **Batería**: El polling cada 30 segundos es eficiente y no consume mucha batería
- **Costo**: Push notifications requieren servidor de Expo o FCM
- **Complejidad**: La solución actual es simple y funciona bien
- **Escalabilidad**: Para muchos administradores, push notifications son más eficientes

## Próximos Pasos

Si decides implementar push notifications:

1. Instalar `expo-notifications`
2. Crear el servicio de notificaciones
3. Modificar el backend para enviar notificaciones
4. Probar en dispositivos físicos (no funciona en emuladores)

