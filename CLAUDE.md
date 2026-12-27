# Mami Yoyita App (`mami-yoyita-app`)

Aplicación web de gestión de pedidos, producción, domicilios, gastos, contabilidad y catálogo público para **Delicias de la Mami Yoyita** (Ibagué, Colombia).

- **Carpeta local:** `D:\proyectos\mami-yoyita-app`
- **App en producción (GitHub Pages):** `https://andres12311.github.io/mami-yoyita-app/`
- **Catálogo público:** `https://andres12311.github.io/mami-yoyita-app/#/catalogo`
- **Admin de catálogo:** `https://andres12311.github.io/mami-yoyita-app/#/admin-catalogo`
- **Repositorio GitHub:** `https://github.com/andres12311/mami-yoyita-app` (rama `main`)
- **Proyecto Firebase:** `mami-yoyita` (Firestore + Auth Email/Password + Storage)

---

## Stack técnico

- **Frontend:** React 19 + Vite 8 (`vite.config.js` usa `base: '/mami-yoyita-app/'`)
- **Iconos y exportación:** `lucide-react`, `html2canvas` (exporta lista de domicilios como PNG)
- **Backend / Datos:** Firebase v12 (`src/firebase.js`), inicializado con variables `VITE_FIREBASE_*` desde `.env` en local y desde GitHub Secrets en `.github/workflows/deploy.yml`.

---

## Flujo de trabajo y despliegue

```bash
# 1. Probar en local (usa .env de la raíz)
npm run dev

# 2. Verificar que compile sin errores ANTES de subir cambios
npm run build

# 3. Publicar cambios en producción
#    Al hacer push a main, GitHub Actions (.github/workflows/deploy.yml)
#    corre `npm ci && npm run build` y publica `dist/` en la rama `gh-pages`.
git status
git add <archivos>
git commit -m "descripcion clara del cambio"
git push origin main

# 4. Si se modificaron reglas de Firebase (requiere `firebase login`)
firebase deploy --only firestore:rules
firebase deploy --only storage
```

---

## Mapa rápido: dónde mirar según el cambio que necesites hacer

| Si quieres cambiar... | Archivos a revisar / editar |
| :--- | :--- |
| **Flujo general, filtros por fecha/búsqueda, ordenamiento, WhatsApp o rutas (`#/catalogo`, `#/admin-catalogo`)** | `src/App.jsx` |
| **Barra superior (selector de fecha, búsqueda, botones de modales, botón Operativo/Admin)** | `src/components/Header.jsx` |
| **Tarjetas de métricas del día (pedidos, ventas, gastos, utilidad, contadores de estado)** | `src/components/Dashboard.jsx` |
| **Tarjeta individual de pedido (estado, botón editar, eliminar, WhatsApp, datos mostrados)** | `src/components/OrderCard.jsx` |
| **Papelera de pedidos (ver y restaurar eliminados)** | `src/components/Modals/TrashModal.jsx`, `src/hooks/usePedidos.js` |
| **Pagos, abonos y aviso de duplicados** | `src/utils/pedidos.js`, `src/components/OrderCard.jsx`, `src/App.jsx` |
| **Formulario de crear / editar pedido** | `src/components/Modals/EditOrderModal.jsx` |
| **Lista exportable de domicilios en imagen PNG** | `src/components/Modals/DeliveryExportModal.jsx` |
| **Resumen de producción e ingredientes / materias primas** | `src/components/Modals/SummaryModal.jsx`, `src/data/recipes.js`, `src/hooks/useStats.js` |
| **Modal de gastos diarios** | `src/components/Modals/ExpenseModal.jsx` |
| **Contabilidad / estadísticas diarias, mensuales y globales** | `src/components/Modals/AccountingModal.jsx`, `src/hooks/useStats.js` |
| **Modo Operativo vs Admin y PIN de desbloqueo** | `src/hooks/useViewMode.js`, `src/components/Modals/PinModal.jsx` |
| **Login y bloqueo por intentos fallidos** | `src/components/Login.jsx`, `src/hooks/useAuth.js` |
| **Catálogo público para clientes** | `src/components/PublicCatalog.jsx`, `src/hooks/useCatalog.js` |
| **Panel de administración del catálogo e imágenes** | `src/components/CatalogAdminPage.jsx`, `src/services/catalogService.js` |
| **Lectura en tiempo real de pedidos, producción y gastos** | `src/hooks/usePedidos.js` |
| **Guardado, sanitización, borrado y rate-limit en Firestore** | `src/services/firebaseService.js` |
| **Formateo de horas, moneda o helpers** | `src/utils/formatters.js`, `src/utils/logger.js` |
| **Estilos globales y diseño responsive** | `src/styles/main.css`, `src/App.css` |
| **Permisos, límites de campos y seguridad de BD / archivos** | `firestore.rules`, `storage.rules` |
| **Despliegue automático a GitHub Pages** | `.github/workflows/deploy.yml`, `vite.config.js` |

---

## Esquema de Firestore (`mami-yoyita`)

1. **`pedidos/{pedidoId}`** *(lectura y escritura solo cuentas del negocio)*
   - `internalId`: normalmente `new-<timestamp_ms>`
   - `Unnamed: 0`: número de orden del día: el primero libre entre los pedidos activos (llena huecos), asignado automáticamente en `src/App.jsx` (`getNextOrderNumber`) y no editable en el modal.
   - `fechaEntrega`: string `YYYY-MM-DD` (zona horaria Colombia `America/Bogota`).
   - Campos de texto: `Pedido` (≤200), `nombre cliente` (≤150), `Direccion` (≤300), `Telefono` (≤25), `telefonoReceptor`, `Hora entrega` (≤30), `Ingredientes` (≤1000), `ingredientesProduccion`.
   - Campos numéricos: `precioDesayuno` (0..50M), `precioDomicilio` (0..5M).
   - `status`: `'pendiente' | 'proceso' | 'listo'`.
   - `abono` (número, lo recibido) y `metodoPago` (≤30): el estado del pago y la deuda se calculan con `getPago` (`src/utils/pedidos.js`) solo sobre `precioDesayuno`. **El domicilio (`precioDomicilio`) nunca se suma:** es una referencia para las fichas impresas. Si `abono` no existe es un pedido antiguo: "sin registrar".
   - `Hora entrega` se elige con `src/components/TimePicker.jsx` y se guarda como `2:00 pm`.
   - `lastModifiedAt`: ISO timestamp.
   - `eliminado` (bool) y `eliminadoAt` (ISO): solo existen si el pedido está en la papelera.
   - **Cuidado con `firestore.rules`:** exige `request.resource.data.keys().size() <= 25` y valida tipos/longitudes. Si agregas campos nuevos a un pedido, revisa `firestore.rules` y `sanitizePedido` en `src/services/firebaseService.js`.
2. **`config/produccion`** y **`config/gastos`** *(solo cuentas del negocio; límite `keys().size() <= 400`)*.
3. **`catalogo/{productoId}`** *(lectura pública; escritura solo cuentas del negocio; `keys().size() <= 15`)*.
4. **`config/catalogo`** *(lectura pública; escritura solo cuentas del negocio)*.

---

## Reglas críticas que NUNCA debes romper

1. **Zona horaria Colombia (`America/Bogota`):** usar siempre `new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())` para obtener la fecha de hoy. Nunca usar `toISOString().slice(0, 10)` (en la noche de Colombia cambia al día siguiente en UTC y "pierde" pedidos).
2. **Borrado de pedidos:** `deletePedidoCloud` hace borrado lógico (`eliminado: true`, `eliminadoAt`) y `restorePedidoCloud` lo revierte. El número de un pedido eliminado se puede reutilizar; si al restaurar está ocupado, el restaurado recibe el siguiente libre. `firestore.rules` prohíbe el borrado definitivo. `usePedidos` separa `pedidos` (activos) de `pedidosEliminados`: listas, producción y contabilidad usan solo `pedidos`.
   **Cuentas con acceso:** `isStaff()` en `firestore.rules` y `storage.rules` lista los UID permitidos. Al crear un usuario nuevo hay que agregar su UID en ambos archivos y desplegar las reglas.
3. **No subir secretos ni datos sensibles:** `.env` está en `.gitignore` y nunca debe commitearse. (Nota: el repo tiene archivos heredados como `users.json`, `check_pedidos.cjs`, `dump.cjs` — no agregar más credenciales).
4. **Probar `npm run build` antes de cada `git push origin main`:** todo push a `main` despliega directamente a la app en producción que usa el negocio a diario.
