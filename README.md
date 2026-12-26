# Su Corazón — plataforma de citas

Aplicación web de citas para mayores de 18 años. Usa Next.js 15, React 19, TypeScript, Tailwind CSS v4, Supabase (Postgres, Auth, Storage y Realtime) y Stripe.

El logotipo es un SVG original: un corazón grande con otro pequeño exactamente en su centro (`src/components/HeartLogo.tsx`, `src/app/icon.svg`).

## Qué incluye

| Área | Dónde |
|---|---|
| Página principal, cómo funciona, precios, seguridad, FAQ, sobre nosotros, contacto | `src/app/(public)` |
| Registro en 4 pasos, inicio de sesión, recuperar y restablecer contraseña, confirmación de correo | `src/app/(auth)`, `src/app/auth/callback` |
| Primeros pasos tras confirmar el correo (fotos y presentación) | `src/app/bienvenida` |
| Descubrir: deslizar, Me gusta, pasar, favoritos, deshacer (Premium), destacar, filtros | `src/app/(app)/descubrir` |
| Pantalla «¡TENÉIS UNA CONEXIÓN!» | `src/components/app/MatchModal.tsx` |
| Encuentros: tarjetas con foto por cercanía (18–100 años) y citas (proponer, aceptar, cancelar) | `src/app/(app)/encuentros` |
| Conexiones, quién te ha dado Me gusta (Premium), favoritos | `src/app/(app)/conexiones` |
| Chat en tiempo real: leído, en línea, escribiendo, fotos difuminadas, bloquear y denunciar | `src/app/(app)/chat` |
| Notificaciones con contador | `src/app/(app)/notificaciones` |
| Perfil editable, fotos con foto principal, perfil público | `src/app/(app)/perfil`, `src/app/(app)/u/[id]` |
| Ajustes: correo, contraseña, teléfono, privacidad, bloqueados, suscripción, borrar cuenta | `src/app/(app)/ajustes` |
| Verificación de fotos con selfie y gesto | `src/app/(app)/verificacion` |
| Premium y VIP con Stripe (checkout, portal y webhook) | `src/app/api/stripe/*` |
| Panel de administración | `src/app/admin` |
| Base de datos, RLS, lógica de negocio, almacenamiento y realtime | `supabase/migrations/20261218000000_schema.sql` |
| Textos legales (borradores pendientes de revisión) | `src/app/(public)/legal/*` |
| SEO: sitemap, robots, metadatos, imagen OG, manifest PWA | `src/app/*.ts(x)` |

## Seguridad: decisiones importantes

- **Premium solo se activa por el webhook de Stripe**, verificado con la firma. Pulsar un botón no cambia el plan. El plan sale de `current_plan()`, que solo lee suscripciones `active` o `trialing` escritas por el servidor.
- **Las reglas de negocio están en la base de datos**, no en el navegador:
  - límite diario de Me gusta;
  - deshacer y destacar (solo Premium);
  - mayoría de edad (trigger `enforce_adult`; el registro de un menor falla);
  - antispam de mensajes (30 por minuto) y de denuncias;
  - nadie puede escribir sin una coincidencia.
- **RLS en todas las tablas.** Los perfiles ajenos solo se leen mediante funciones que devuelven los campos públicos. Las columnas sensibles (`photo_verified`, `is_suspended`, `is_demo`, `birthdate`…) no se pueden modificar desde el cliente.
- **Fotos en buckets privados**, servidas con URLs firmadas de una hora. Se recomprimen en el navegador para quitar el EXIF y el GPS. No se admite SVG en las subidas.
- **Ubicación aproximada:** solo el centro de la ciudad, con la distancia redondeada a 5 km.
- **Intentos de inicio de sesión limitados:** 5 por correo y 20 por IP cada 15 minutos (tabla `login_attempts`), además de los límites propios de Supabase Auth.
- **Administración:**
  - permisos separados (`admin_users`);
  - cada acción comprueba `is_admin` en el servidor y queda en `admin_audit_log`;
  - leer una conversación denunciada también queda registrado;
  - el selfie de verificación se borra después de revisarlo.
- **Claves secretas** (`SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) solo en variables del servidor. El navegador solo recibe la URL y la clave pública (anon) de Supabase.
- **Perfiles de demostración** marcados con `is_demo`, con ilustraciones y la etiqueta «Demo». Se desactivan en `/admin/ajustes` o se borran con `npm run seed:demo -- --remove`.

## Instalación local

Requisitos: Node 20 o superior y Docker (para Supabase en local).

```bash
npm install
npx supabase start          # Postgres, Auth, Storage, Realtime y Mailpit (correo de pruebas)
npx supabase status -o env  # copia ANON_KEY y SERVICE_ROLE_KEY
cp .env.example .env.local  # y rellena las claves
npm run seed:demo           # opcional: 10 perfiles de demostración
npm run dev                 # http://localhost:3000
```

- **Correos de confirmación en local:** se ven en Mailpit, en http://127.0.0.1:54324.
- **Dar permisos de administración:** `npm run make-admin -- correo@ejemplo.com`.

## Publicar en Internet (Vercel + Supabase Cloud + Stripe)

1. **Supabase.** Crea un proyecto en supabase.com y aplica la migración:
   ```bash
   npx supabase link --project-ref TU_REF
   npx supabase db push
   ```
   Después, en Authentication → URL Configuration:
   - Site URL: `https://tudominio.com`;
   - Redirect URLs: `https://tudominio.com/**`;
   - activa «Confirm email».
2. **Correo.** En Authentication → SMTP, configura un SMTP propio (Resend, Postmark, SES…). El SMTP de pruebas de Supabase tiene un límite muy bajo.
3. **Teléfono (opcional).** En Authentication → Providers → Phone, activa un proveedor de SMS (Twilio, MessageBird o Vonage) con sus credenciales. Sin esto, la verificación de teléfono avisa de que no está disponible.
4. **Stripe.**
   - Crea dos productos con precio mensual recurrente (Premium 9,99 € y VIP 19,99 €) y copia sus `price_…` en `STRIPE_PRICE_PREMIUM` y `STRIPE_PRICE_VIP`. Si los dejas vacíos, se usan los precios de `/admin/ajustes`.
   - En Developers → Webhooks, crea un endpoint en `https://tudominio.com/api/stripe/webhook` con estos eventos:
     - `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`;
     - `invoice.paid`, `invoice.payment_failed`, `invoice.upcoming`.

     Copia el *signing secret* en `STRIPE_WEBHOOK_SECRET`.
   - Activa el portal de cliente en Settings → Billing → Customer portal.
   - Para probar en local: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
5. **Vercel.**
   - Importa el repositorio.
   - Añade las variables de `.env.example`, con `NEXT_PUBLIC_SITE_URL` igual a tu dominio.
   - Despliega y conecta el dominio.
6. **Primer administrador:** crea tu cuenta en la web y ejecuta `make-admin` con las claves de producción.
7. **Antes de abrir al público:**
   - desactiva los perfiles de demostración (`npm run seed:demo -- --remove`);
   - haz que un profesional revise los textos legales;
   - si lo prefieres, cambia la moderación de fotos a «antes de publicar».

## Pruebas realizadas (en local, con Supabase en Docker)

- **Flujo completo con dos usuarios en el navegador:**
  - registro, confirmación por correo y subida automática de la foto del registro;
  - Descubrir, Me gusta mutuo y pantalla de conexión;
  - chat en ambos sentidos sin recargar, imagen difuminada y confirmación de lectura;
  - notificaciones.
- **Comprobaciones de seguridad contra la base de datos:**
  - un menor no puede registrarse;
  - nadie puede verificarse, quitarse una suspensión o darse VIP desde el cliente;
  - un tercero no puede leer ni escribir en un chat ajeno, ni ver sus imágenes;
  - el límite de Me gusta y el bloqueo de funciones Premium se aplican en el servidor;
  - los perfiles descartados no se repiten;
  - las notificaciones de Me gusta no revelan quién fue.
- **Límite de intentos de inicio de sesión.**
- **Administración:** verificación de fotos, denuncia con lectura registrada, suspensión, cambio de precio y registro de acciones.
- **Stripe:**
  - sin claves, el pago avisa y el plan no cambia;
  - con eventos de prueba firmados, el webhook activa Premium, registra el pago y vuelve al plan gratis al cancelar;
  - una firma falsa se rechaza con 400.
- **Borrado de cuenta:** elimina el perfil, las coincidencias y las imágenes del chat.
- **`npm run build` y `npm run lint`** pasan sin errores.

**Sin probar:** la entrega en tiempo real por WebSocket (el contenedor de Realtime no se pudo descargar en el entorno de pruebas). El chat usó el respaldo integrado, que consulta la base de datos cada 4 s. Un cobro real con Stripe necesita tus claves.

## Siguientes mejoras recomendadas

- Moderación automática de imágenes (por ejemplo, AWS Rekognition o Sightengine) antes de la revisión humana.
- Notificaciones push (service worker con Web Push) y modo sin conexión de la PWA.
- Limitador de intentos en Redis o Upstash si se despliega en varias regiones.
- Banner de cookies si se añade analítica.
- Internacionalización (los textos están en español y centralizados en las páginas).
