# 📧 Análisis: Verificación de Correo Electrónico en Registro

## 📋 Resumen Ejecutivo

Este documento analiza los requisitos técnicos, costos y opciones para implementar verificación de correo electrónico cuando un nuevo cliente se registra en la aplicación.

**Estado Actual:**
- ✅ Registro de usuarios funcional
- ❌ No hay verificación de correo electrónico
- ❌ No hay servicio de email configurado
- ❌ El modelo `User` no tiene campos para verificación

---

## 🎯 Requisitos Técnicos

### 1. Cambios en Base de Datos (Prisma Schema)

**Archivo:** `mariam-pos-web-api/prisma/schema.prisma`

Necesitas agregar los siguientes campos al modelo `User`:

```prisma
model User {
  id                Int       @id @default(autoincrement())
  email             String    @unique
  name              String
  phone             String?
  password          String
  role              UserRole  @default(CLIENTE)
  isActive          Boolean   @default(true)
  
  // Nuevos campos para verificación de email
  emailVerified     Boolean   @default(false)
  emailVerifiedAt   DateTime?
  verificationToken String?   @unique
  verificationTokenExpiresAt DateTime?
  
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  // ... relaciones existentes
}
```

**Migración requerida:**
```bash
cd mariam-pos-web-api
npx prisma migrate dev --name add_email_verification
```

### 2. Servicio de Envío de Emails

Necesitas elegir e integrar un servicio de email. Opciones principales:

#### Opción A: Resend (Recomendado para empezar)
- **Costo:** Gratis hasta 3,000 emails/mes, luego $20/mes
- **Ventajas:** 
  - API simple y moderna
  - Excelente documentación
  - Plan gratuito generoso
  - Buen deliverability
- **Desventajas:** Menos conocido que SendGrid

#### Opción B: SendGrid
- **Costo:** Gratis hasta 100 emails/día, luego desde $19.95/mes
- **Ventajas:**
  - Muy popular y confiable
  - Excelente deliverability
  - Dashboard completo
- **Desventajas:** Plan gratuito limitado

#### Opción C: Nodemailer + SMTP (Gmail/Outlook)
- **Costo:** Gratis (con límites)
- **Ventajas:**
  - Sin costo adicional
  - Control total
- **Desventajas:**
  - Límites estrictos (Gmail: 500 emails/día)
  - No recomendado para producción
  - Puede ir a spam

#### Opción D: AWS SES
- **Costo:** $0.10 por 1,000 emails (muy económico)
- **Ventajas:**
  - Muy económico a escala
  - Integración con AWS
  - Escalable
- **Desventajas:**
  - Configuración más compleja
  - Requiere cuenta AWS

### 3. Dependencias Necesarias

**Backend (`mariam-pos-web-api`):**

```json
{
  "dependencies": {
    "resend": "^3.0.0",  // O "nodemailer": "^6.9.0" si usas SMTP
    "crypto": "^1.0.0"   // Para generar tokens (ya viene con Node.js)
  }
}
```

### 4. Cambios en el Backend

#### 4.1 Nuevo Servicio de Email

**Archivo:** `mariam-pos-web-api/src/services/emailService.js`

```javascript
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export const sendVerificationEmail = async (email, name, token) => {
  const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
  
  try {
    await resend.emails.send({
      from: 'Mariam Store <noreply@tudominio.com>',
      to: email,
      subject: 'Verifica tu correo electrónico - Mariam Store',
      html: `
        <h2>¡Bienvenido a Mariam Store, ${name}!</h2>
        <p>Por favor, verifica tu correo electrónico haciendo clic en el siguiente enlace:</p>
        <a href="${verificationUrl}">Verificar correo electrónico</a>
        <p>Este enlace expirará en 24 horas.</p>
        <p>Si no creaste esta cuenta, puedes ignorar este correo.</p>
      `
    });
  } catch (error) {
    console.error('Error enviando email de verificación:', error);
    throw error;
  }
};
```

#### 4.2 Modificar Controlador de Registro

**Archivo:** `mariam-pos-web-api/src/controllers/authController.js`

Cambios necesarios:
1. Generar token de verificación
2. Guardar token en la base de datos
3. Enviar email de verificación
4. NO generar JWT de sesión hasta verificar email
5. Retornar mensaje indicando que debe verificar email

#### 4.3 Nuevo Endpoint de Verificación

**Archivo:** `mariam-pos-web-api/src/controllers/authController.js`

```javascript
export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    
    // Buscar usuario con este token
    const user = await prisma.user.findUnique({
      where: { verificationToken: token }
    });
    
    if (!user) {
      return res.status(400).json({
        error: 'Token de verificación inválido'
      });
    }
    
    // Verificar que no haya expirado
    if (user.verificationTokenExpiresAt < new Date()) {
      return res.status(400).json({
        error: 'El token de verificación ha expirado'
      });
    }
    
    // Marcar email como verificado
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifiedAt: new Date(),
        verificationToken: null,
        verificationTokenExpiresAt: null
      }
    });
    
    res.json({
      message: 'Correo electrónico verificado exitosamente'
    });
  } catch (error) {
    console.error('Error verificando email:', error);
    res.status(500).json({
      error: 'Error al verificar correo electrónico'
    });
  }
};
```

#### 4.4 Modificar Login para Requerir Verificación

**Archivo:** `mariam-pos-web-api/src/controllers/authController.js`

Agregar validación en el login:

```javascript
if (!user.emailVerified) {
  return res.status(403).json({
    error: 'Por favor verifica tu correo electrónico antes de iniciar sesión'
  });
}
```

### 5. Cambios en el Frontend (App Móvil)

#### 5.1 Pantalla de Verificación

**Archivo:** `mariam-store-app/app/(auth)/verify-email.tsx`

Nueva pantalla que:
- Recibe el token por URL (deep linking)
- Llama al endpoint de verificación
- Muestra mensaje de éxito/error
- Redirige al login

#### 5.2 Modificar Pantalla de Registro

**Archivo:** `mariam-store-app/app/(auth)/register.tsx`

Cambiar el mensaje de éxito para indicar que debe verificar su email:

```typescript
Alert.alert(
  '¡Registro exitoso!', 
  'Te hemos enviado un correo de verificación. Por favor revisa tu bandeja de entrada.',
  [{ text: 'OK', onPress: () => router.replace('/(auth)/login') }]
);
```

#### 5.3 Modificar Login

**Archivo:** `mariam-store-app/app/(auth)/login.tsx`

Manejar el error cuando el email no está verificado y ofrecer reenvío.

#### 5.4 Deep Linking Configuration

**Archivo:** `mariam-store-app/app.json`

Agregar configuración para deep linking:

```json
{
  "expo": {
    "scheme": "mariamstoreapp",
    "android": {
      "intentFilters": [
        {
          "action": "VIEW",
          "data": [
            {
              "scheme": "mariamstoreapp",
              "host": "verify-email"
            }
          ],
          "category": ["BROWSABLE", "DEFAULT"]
        }
      ]
    }
  }
}
```

---

## 💰 Análisis de Costos

### Escenario 1: Tráfico Bajo (< 100 registros/mes)
- **Recomendación:** Resend (Plan Gratuito)
- **Costo:** $0/mes
- **Límite:** 3,000 emails/mes

### Escenario 2: Tráfico Medio (100-1,000 registros/mes)
- **Recomendación:** Resend (Plan Starter)
- **Costo:** $20/mes
- **Límite:** 50,000 emails/mes

### Escenario 3: Tráfico Alto (> 1,000 registros/mes)
- **Recomendación:** AWS SES
- **Costo:** ~$0.10 por 1,000 emails
- **Ejemplo:** 10,000 emails = $1/mes

### Comparativa de Costos (Mensual)

| Servicio | Plan Gratuito | Plan Pago | 1,000 emails | 10,000 emails |
|----------|---------------|-----------|--------------|---------------|
| **Resend** | 3,000/mes | $20/mes (50k) | $0 | $20 |
| **SendGrid** | 100/día | $19.95/mes (40k) | $0 | $19.95 |
| **AWS SES** | N/A | $0.10/1k | $0.10 | $1.00 |
| **Nodemailer (Gmail)** | 500/día | N/A | $0 | $0* |

*No recomendado para producción

---

## ⏱️ Estimación de Tiempo de Implementación

| Tarea | Tiempo Estimado |
|-------|----------------|
| Modificar schema Prisma | 15 min |
| Crear migración | 5 min |
| Implementar servicio de email | 1-2 horas |
| Modificar controlador de registro | 1 hora |
| Crear endpoint de verificación | 1 hora |
| Modificar login | 30 min |
| Crear pantalla de verificación (frontend) | 2 horas |
| Configurar deep linking | 1 hora |
| Testing y ajustes | 2 horas |
| **TOTAL** | **8-10 horas** |

---

## 🚀 Plan de Implementación Recomendado

### Fase 1: Configuración Inicial (2 horas)
1. ✅ Elegir servicio de email (Recomendado: Resend)
2. ✅ Crear cuenta y obtener API key
3. ✅ Agregar variables de entorno
4. ✅ Instalar dependencias

### Fase 2: Backend (4 horas)
1. ✅ Modificar schema Prisma
2. ✅ Crear migración
3. ✅ Implementar servicio de email
4. ✅ Modificar controlador de registro
5. ✅ Crear endpoint de verificación
6. ✅ Modificar login para requerir verificación

### Fase 3: Frontend (3 horas)
1. ✅ Crear pantalla de verificación
2. ✅ Modificar pantalla de registro
3. ✅ Modificar pantalla de login
4. ✅ Configurar deep linking

### Fase 4: Testing (1 hora)
1. ✅ Probar flujo completo
2. ✅ Probar expiración de tokens
3. ✅ Probar reenvío de emails
4. ✅ Ajustes finales

---

## 🔒 Consideraciones de Seguridad

1. **Tokens de Verificación:**
   - Generar tokens únicos y seguros (crypto.randomBytes)
   - Expiración de 24-48 horas
   - Invalidar después de uso

2. **Rate Limiting:**
   - Limitar intentos de verificación
   - Limitar reenvío de emails (ej: 1 cada 5 minutos)

3. **Validación:**
   - Validar formato de email
   - Prevenir enumeración de emails

4. **Logs:**
   - No registrar tokens en logs
   - Registrar intentos de verificación

---

## 📝 Variables de Entorno Necesarias

**Backend (`mariam-pos-web-api/.env`):**

```env
# Email Service (Resend)
RESEND_API_KEY=re_xxxxxxxxxxxxx

# Frontend URL (para links en emails)
FRONTEND_URL=https://tudominio.com
# O para desarrollo:
# FRONTEND_URL=mariamstoreapp://verify-email

# JWT Secret (ya deberías tenerlo)
JWT_SECRET=tu-secret-key
```

---

## ✅ Checklist de Implementación

- [ ] Crear cuenta en servicio de email (Resend/SendGrid)
- [ ] Obtener API key
- [ ] Agregar variables de entorno
- [ ] Modificar schema Prisma
- [ ] Ejecutar migración
- [ ] Instalar dependencias de email
- [ ] Crear servicio de email
- [ ] Modificar controlador de registro
- [ ] Crear endpoint de verificación
- [ ] Modificar login
- [ ] Crear pantalla de verificación (frontend)
- [ ] Modificar pantalla de registro (frontend)
- [ ] Configurar deep linking
- [ ] Probar flujo completo
- [ ] Documentar para el equipo

---

## 🎯 Recomendación Final

**Para empezar rápidamente:**
- ✅ Usar **Resend** (plan gratuito)
- ✅ Implementar verificación básica
- ✅ Migrar a plan de pago cuando sea necesario

**Ventajas de esta opción:**
- Costo inicial: $0
- Implementación rápida
- API moderna y fácil de usar
- Escalable cuando crezcas

**Próximos pasos:**
1. Crear cuenta en Resend: https://resend.com
2. Obtener API key
3. Seguir el plan de implementación arriba

---

## 📚 Recursos Adicionales

- [Documentación de Resend](https://resend.com/docs)
- [Documentación de SendGrid](https://docs.sendgrid.com/)
- [AWS SES Documentation](https://docs.aws.amazon.com/ses/)
- [Expo Deep Linking](https://docs.expo.dev/guides/linking/)

---

**Última actualización:** Diciembre 2024
**Autor:** Análisis técnico para Mariam Store POS

