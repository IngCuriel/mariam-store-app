// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolWeight, SymbolViewProps } from 'expo-symbols';
import { ComponentProps } from 'react';
import { OpaqueColorValue, type StyleProp, type TextStyle } from 'react-native';

type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING: Record<string, MaterialIconName> = {
  // Navegación y UI básica
  'house.fill': 'home',
  'paperplane.fill': 'send',
  'chevron.left.forwardslash.chevron.right': 'code',
  'chevron.right': 'chevron-right',
  'chevron.left': 'chevron-left',
  'chevron.up': 'keyboard-arrow-up',
  'chevron.down': 'keyboard-arrow-down',
  'xmark': 'close',
  'xmark.circle.fill': 'cancel',
  'line.3.horizontal': 'menu',
  
  // Búsqueda y filtros
  'magnifyingglass': 'search',
  'slider.horizontal.3': 'tune',
  'square.grid.2x2': 'apps',
  'rectangle.3.group': 'category',
  
  // Productos y tienda
  'bag': 'shopping-bag',
  'bag.fill': 'shopping-bag',
  'tray': 'inventory',
  'photo': 'image',
  'cube.box.fill': 'inventory-2',
  'shippingbox': 'inventory',
  'shippingbox.fill': 'inventory',
  
  // Documentos y ventas
  'doc.text': 'description',
  'doc.text.fill': 'description',
  'note.text': 'note',
  
  // Estadísticas y gráficos
  'chart.bar': 'bar-chart',
  'chart.bar.fill': 'bar-chart',
  'number.circle.fill': 'looks-one',
  'dollarsign.circle.fill': 'attach-money',
  
  // Estado y notificaciones
  'exclamationmark.triangle.fill': 'warning',
  'checkmark.circle.fill': 'check-circle',
  'checkmark.seal.fill': 'verified',
  'checkmark': 'check',
  'arrow.down.circle.fill': 'arrow-downward',
  'arrow.up.circle.fill': 'arrow-upward',
  'arrow.forward.circle.fill': 'arrow-forward',
  'gearshape.fill': 'settings',
  'lock.fill': 'lock',
  
  // Información y detalles
  'calendar': 'calendar-today',
  'mappin.circle.fill': 'place',
  'creditcard.fill': 'credit-card',
  'banknote.fill': 'money',
  'person.fill': 'person',
  'person.circle.fill': 'account-circle',
  'person.2.fill': 'people',
  'phone.fill': 'phone',
  'clock.fill': 'access-time',
  'info.circle.fill': 'info',
  'heart.fill': 'favorite',
  'bolt': 'flash-on',
  'bolt.fill': 'flash-on',
  'bolt.circle.fill': 'flash-on',
  
  // Estados y tiempo
  'hourglass': 'hourglass-empty',
  
  // Notificaciones
  'bell.fill': 'notifications',
  
  // Email y comunicación
  'envelope.fill': 'email',
  'envelope': 'email',
  'link': 'link',
  
  // Visualización
  'eye.fill': 'visibility',
  'eye': 'visibility',
  'plus.circle.fill': 'add-circle',
  'questionmark.circle.fill': 'help',
  'photo.on.rectangle': 'photo-library',
  'cube': 'inventory',
  'photo.on.rectangle': 'photo-library',
  'chevron.up': 'keyboard-arrow-up',
  'chevron.down': 'keyboard-arrow-down',
  'plus.circle.fill': 'add-circle',
  'cube': 'inventory',
  
  // Operaciones matemáticas
  'plus': 'add',
  'minus': 'remove',
  'plus.circle': 'add-circle',
  'minus.circle': 'remove-circle',
};

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: string;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  const iconName = MAPPING[name];
  
  if (!iconName) {
    console.warn(`IconSymbol: No mapping found for "${name}". Using "help" as fallback.`);
    return <MaterialIcons color={color || '#000'} size={size} name="help" style={style} />;
  }
  
  // Asegurar que el color sea válido
  const validColor = color || '#000';
  
  return <MaterialIcons color={validColor} size={size} name={iconName} style={style} />;
}
