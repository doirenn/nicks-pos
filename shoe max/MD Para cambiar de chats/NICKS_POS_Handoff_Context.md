# NICKS POS — Documento de Handoff / Contexto Completo

Este documento resume todo lo trabajado hasta ahora para poder continuar en un chat nuevo sin perder contexto. Súbelo junto con el tracker de progreso (NICKS_POS_Project_Outline.md) al iniciar la nueva conversación.

---

## 1. Qué es este proyecto

David (dueño de **Novelty Shoe & Leather Repair** y **Nick's Shoe Repair**, ambos en Toronto) usa actualmente **ShoeMax** (de Arbelsoft), un POS especializado para talleres de reparación de calzado, con licencia de ~$95-140 USD/mes.

El objetivo es replicar ShoeMax dentro de **AI Studio (GoHighLevel)**, construyendo un front-end con vibe coding llamado **"NICKS POS"**, que:
- Se vea y funcione como ShoeMax (para que Sam y Kamal, el staff, no sientan resistencia al cambio)
- Eventualmente lea y escriba directamente sobre GHL como backend (contactos, pipeline de órdenes, workflows de SMS)
- Se conecta a GHL vía **Make** y/o **Zapier** como intermediario (para resolver el problema de CORS al llamar la API de GHL desde el browser)

**Alcance confirmado:** réplica completa de ShoeMax, incluyendo los módulos de Management, Reports y Marketing (no solo el flujo básico de mostrador).

**Credenciales GHL:** Ya se tiene el Private Integration Token + Location ID de **Nick's**. Pendiente el de **Novelty**.

---

## 2. Estrategia de construcción acordada

1. **Primero front-end completo con datos mock/locales**, sin conexión real a GHL — para poder mostrarle algo funcional a David rápido y no bloquear el avance con la integración.
2. **Después la capa de datos local** (estado de la app).
3. **Al final la integración backend** (Make/Zapier → GHL).

Esto quedó decidido explícitamente porque intentar resolver Make/Zapier en paralelo se sintió abrumador ("esto fue muy sobre mi cabeza") — se pausó esa vía y se enfocó 100% en construir el front-end primero.

**Orden de construcción de pantallas** (de más usado a menos usado en el día a día):
1. Login
2. Home / Main Menu
3. Main Customer/POS Screen (el hub central)
4. Sub-pantallas de Drop & Pickup (New Customer, New Order, Edit Customer, Edit Ticket, Last 20 Customers, Payment History, Ticket History, Pickup Order, Quick Drop)
5. Ticket Search
6. Racking
7. Operations
8. Sales Item
9. Schedule / Message
10. Management (grande, ~12 sub-módulos)
11. Marketing (al final)

---

## 3. Brand Kit / Estilo visual (CRÍTICO — usar siempre estos valores exactos)

Se combina el **Brand Kit oficial de Nick's Shoe Repair** (documento de marca para redes sociales) con una estética retro de terminal POS.

### Paleta de colores (hex exactos)
| Color | Hex | Uso |
|---|---|---|
| Deep Leather Brown | `#4A2E1E` | Fondo principal, barras superiores, márgenes exteriores |
| Cognac Leather | `#B5713C` | Acentos, botones primarios, estados seleccionados/activos |
| Warm Sand | `#E8D9C3` | Fondos de paneles secundarios, botones secundarios, inputs |
| Cream White | `#FAF6F0` | Texto sobre fondos oscuros |
| Charcoal | `#2B2622` | Texto sobre fondos claros |
| Deep Forest Green | `#1F3329` | Uso puntual/estacional (no usado en el POS por ahora) |

### Tipografía
- **Wordmark "NICKS POS" / headers**: Prata o Playfair Display, ALL CAPS, tracking apretado
- **Botones y labels**: Poppins Bold, ALL CAPS
- **Texto secundario**: Poppins SemiBold/Medium

### Estilo de botones
"Beveled retro" — un ligero look 3D (sombra interior sutil + borde con highlight), no botones flat modernos. Esto le da la sensación de terminal POS antiguo combinado con la paleta nueva.

### ⚠️ Regla de arquitectura CRÍTICA — "Ventana fija centrada"
Después de varias iteraciones de prueba y error, se estableció este patrón como **estándar obligatorio para TODAS las pantallas**:

- Todo el contenido de cada pantalla va envuelto en un contenedor de **ancho fijo, max-width: 1280px**
- Ese contenedor se centra **horizontal Y verticalmente** en la página (flexbox: `align-items: center; justify-content: center; min-height: 100vh` en el wrapper exterior)
- El fondo de la página (fuera del contenedor) es Deep Leather Brown sólido, visible como margen en los 4 lados cuando la ventana del browser es más grande que 1280px
- **Los tamaños de fuente y padding NO se reducen para caber** — deben ser cómodos y legibles siempre (labels ~14-15px, texto de tabla ~14px, headers ~16-18px, botones ~13-14px)
- Las tablas con datos (Open Tickets, listas, etc.) usan **altura fija con scroll interno** — nunca se estiran para llenar el alto de la página completa

Este patrón nació de un problema real: al principio las pantallas o se veían gigantes (requiriendo zoom al 75% del browser) o se compactaban tanto que el texto quedaba ilegible. La solución fue fijar dimensiones exactas tipo "ventana de aplicación de escritorio" en vez de layouts fluidos.

### Bug de contraste ya resuelto
Los botones "CANCEL" en modales (Exit Program, Turn Off, Change Password, etc.) tenían texto oscuro sobre fondo oscuro, ilegible. Fix aplicado: Warm Sand background + Charcoal text (o Deep Leather Brown + Cream White, lo que dé mejor contraste), consistente en todos los modales.

---

## 4. Pantallas completadas (con detalle funcional)

### ✅ Login
Lista de usuarios (David Goel, Manager, Employee) + teclado numérico de password + Exit Program/Turn Off/Change Password (con modales de confirmación). Login navega a Home.

### ✅ Home / Main Menu
Reloj en vivo + Schedule/Message arriba, grid 4x2 de botones grandes: Drop & Pickup, Management, Sales Item, Operations, Ticket Search, Racking, (Assembly deshabilitado — no se documentó, sin acceso), Exit.

### ✅ Main Customer/POS Screen (el hub central)
Pantalla más importante — desde aquí se accede a casi todo. Tiene:
- Panel de búsqueda (Name or Phone / Ticket No / Acc No-M.ID / Pickup Order) + botones Pickup/Drop
- Panel de Customer Information (Acct No, Name, Address, Type, Last Visit, Initiated, Revenue, Ranking, Memo)
- Tabla Open Tickets + tabla Account Receivable (altura fija, scroll interno)
- Fila de botones: New Customer, Edit Customer, Edit Ticket, Last 20 Customers, Payment History, Ticket History, Pickup Order, Quick Drop
- Búsqueda mock: escribir "test" carga un cliente de prueba (Goel, David)
- **Conectada de verdad** a New Customer y New Order (no placeholders)

### ✅ New Customer
Formulario con First/Last Name, Phone, Email, Address, City, Province, Postal Code. Restilizado del navy/dorado viejo al brand kit de Nick's.
**🔧 Bug pendiente sin resolver:** el panel de cliente no se actualiza con datos reales tras guardar (sigue mostrando placeholder). Quedó pendiente de diagnosticar si el guardado es solo local o va a un webhook.

### ✅ New Order
Layout de dos columnas: izquierda (72%, scrollable) con Item Type/Color/Material/Service(R/A/S/D)/Price/Job Description; derecha (28%, fija) con Customer panel/Technician-Location/Ready Date-Pieces/Add Item/Items List/Financial Summary/Register Order. Restilizado al brand kit de Nick's.

### ✅ Ticket Search
Filtros (Ticket No/Tag No/Rack No/Customer No), tabla con Ticket No/Date/Ready/Closed/PCS/Total/Cust No/Name/Type/User, "Today's Tickets", botones View Customer/View History/Edit Ticket/Detail View/Print Ticket/Void/Close.

### ✅ Racking (Rack Assign)
Lista "To be processed" (Ticket No/Ready Date) + "Same customer's open ticket" + "Being processed" + teclado numérico para asignar Rack No + Enter/Unrack/Close.

### ✅ Operations (4 tabs)
- **Operations** (Work in Progress): tabla con columnas de categoría resaltadas (Repair/Alteration/Cleaning/Shining), filtros Today/Tomorrow/All
- **Sales History**: búsqueda + detalle con Return Item/Void/Print/Reprint
- **Update Stock**: tabla de inventario + Print Label/Print List
- **Insufficient Stock**: misma estructura filtrada

### ✅ Sales Item
Venta de retail en mostrador: grid de categorías (Brushes, Shoe Polish, Cleaner, etc.), sub-catálogo de productos, carrito con cálculo de impuestos (13%), botones de precio rápido, Taxable/Tax Exempt, Receipt/No Receipt.

### ✅ Schedule
Vista de agenda por fecha, Add New/Edit/Delete/Print, con datos mock.

### ✅ Message
Bandeja interna (No/Sender/Title/Date), View/Delete/Create/View Customer/Close.

### ✅ Sub-pantallas de Drop & Pickup — Tanda 1 (completadas)
- **Edit Customer**: reutiliza el form de New Customer, precargado con datos mock
- **Last 20 Customers**: lista de clientes recientes
- **Payment History**: lista de pagos históricos
- **Ticket History**: panel de detalle de ticket + lista de tickets del cliente, con Show Pickup Proof/Show Picture/Pick Up/Print Ticket/Void/etc.

### 🔲 Sub-pantallas de Drop & Pickup — Tanda 2 (prompt enviado, sin confirmar aún)
- **Edit Ticket**: edición de items/cantidades de un ticket existente
- **Pickup Order**: lista filtrada de tickets listos para recoger
- **Quick Drop**: intake rápido tipo "Instant Service" sin cliente completo

### 🔲 Management (prompt enviado, sin confirmar aún — EN PAUSA)
Se envió un primer prompt que construye:
- Menú principal (grid 4x3 de 12 iconos: Closing, Inventory, Manager, Petty Cash, Sales Item Inventory, Report, Route, Schedule, Setup, Statement, Supplies, Utility)
- Sub-vista **Closing** (modal con rango de fechas)
- Sub-vista **Petty Cash** (modal con journal + Expense/Receive)
- El resto de los 12 íconos quedan como placeholders para prompts futuros

**Se pausó Management a mitad de camino** para terminar primero las sub-pantallas de Drop & Pickup (Tanda 2 de arriba). Falta confirmar con screenshot si el prompt de Management ya se ejecutó.

---

## 5. Pendientes grandes que faltan por construir

Del inventario completo de ShoeMax documentado (ver capturas/PDFs ya compartidos en el chat anterior), falta:

- **Management**: Inventory, Manager (submenu: Search/Graphs/Process/Summary/Office/Employees/Forms/Message), Sales Item Inventory, **Report** (8 categorías, ~50 reportes individuales — ver detalle completo en el tracker), Route, Setup, Statement, Supplies, Utility
- **Marketing**: Customer (11 tipos de reportes de marketing), Label, Letter (8 plantillas + mail merge), Coupon, Bag Tag, Employee ID Card
- **Print Outputs**: Receipt + Barcode Labels — el prompt técnico (JsBarcode/Code128, páginas separadas, pares de labels) ya está escrito y documentado abajo, pero **nunca se confirmó su ejecución** con screenshot
- **Assembly**: sin acceso, no se pudo documentar

**Decisión pendiente para Fase 3 (integración):** evaluar si los ~50 reportes de Management se recrean 1:1 en la app o se resuelven con los reportes/dashboards nativos de GHL, para no duplicar trabajo.

---

## 6. Prompt de Print Outputs (Receipt + Barcode Labels) — pendiente de ejecutar/confirmar

Este es el prompt ya validado y mejorado (versión del usuario, superior a la primera versión de Claude) que falta confirmar que se ejecutó:

```
Fix the print/ticket system completely. There are TWO separate printable outputs, never combined on the same page.
===========================================
OUTPUT 1: RECEIPT TICKET (customer receipt)
- One receipt per ORDER (not per item).
- Lists every item in the order as a separate line, with description, service type, and price for each.
- Shows: shop name, order number (format NSR-XXXXXX), drop-off date, promised/ready date, customer name and phone, technician, location (Novelty or Nick's), subtotal, discount, tax (13% HST), total.
- One barcode at the bottom of the receipt encoding the ORDER NUMBER (NSR-XXXXXX) using Code128 format via JsBarcode (https://cdnjs.cloudflare.com/ajax/libs/JsBarcode/3.11.5/JsBarcode.all.min.js).
- Add a "PRINT RECEIPT" button. Next to it, a quantity selector (default value 2, with minus/plus controls) and a "PRINT" button that reprints the same receipt that many times. This must work at any point later too (reprint from order history), not just right after creating the order.
===========================================
OUTPUT 2: BARCODE LABELS (workshop labels)
- Completely separate print page/view from the receipt. Never rendered together.
- Generates TWO label design per ITEM in the order (if the order has 2 items, generate 2 distinct set of label designs).
- Each label design prints in a pair by default (2 copies side by side, so one can be pinned to each shoe/piece). Add a quantity selector per label (default 2, adjustable with minus/plus) in case more copies are needed.
- Each label must show, in this layout:
   1. IN date and OUT date (drop-off date / promised ready date) at the top, small text.
   2. Order number, same format and same value as the receipt (NSR-XXXXXX) — this is critical, it must match exactly what is on the receipt for that order.
   3. A real scannable barcode (Code128, via JsBarcode) encoding the SAME NSR-XXXXXX value as the receipt barcode. Not the item index, not a different number — same order barcode repeated per label.
   4. A black square/badge with a single bold white letter showing the service category for that specific item: R (Repair), A (Alteration), S (Shine), D or C (Cleaning) — match whatever code the order used for that item's service.
   5. Item description line: item type + color + material (e.g. "Women's Flat - Blue Suede").
   6. Job description line: the specific note of what needs to be done to that item (e.g. "Resole left heel"), pulled from the job description field entered for that item.
- Label size should be compact, sized for a standard shoe-repair tag/sticker (roughly 2.5in x 1.5in), not full page.
- Add a "PRINT ALL LABELS" button that prints every item's labels for the order in one job, and individual "PRINT" buttons per item label in case only one needs reprinting.
===========================================
GENERAL RULES
- Do not change the NEW ORDER screen or any other existing screen.
- Both outputs must be reachable from the order confirmation screen right after "REGISTER ORDER", and also from order history later (for reprints).
- Use browser print (window.print()) with a print-specific CSS media query so only the receipt or only the labels show when printing, hiding all app UI/buttons.
- Barcode value passed to JsBarcode must be the exact order ID string, no spaces, no extra characters.
After making these changes, show me a screenshot of the receipt view and a screenshot of the barcode labels view before we move on.
```

**Nota:** este prompt necesita actualizarse para aplicar el brand kit de Nick's y el patrón de ventana fija, ya que fue escrito antes de que existiera el brand kit — probablemente el receipt/labels salgan con el estilo viejo si no se ajusta.

---

## 7. Preguntas abiertas / decisiones pendientes

- **Letra para "Cleaning":** ¿C o D? Las capturas reales de ShoeMax muestran **D** en la práctica, pero el reporte de inteligencia del software dice que la categoría oficial es **C** (Cleaning). Falta confirmar con David cuál usar de forma consistente.
- **Hardware del counter:** ¿tienen computador con browser o solo tablet? Esto define el flujo de impresión física (afecta cómo se implementa `window.print()`).
- **Make vs Zapier:** ambos se empezaron a configurar en paralelo para el webhook de creación de contactos en GHL (Nick's), pero no se llegó a completar ninguno — se pausó para enfocarse en front-end. Falta decidir cuál queda como producción.
- **Bug de New Customer:** el panel de cliente no se actualiza tras guardar — pendiente de diagnosticar la causa raíz (¿guardado solo local o hay intento de webhook fallando silenciosamente?).

---

## 8. Archivos de referencia que existen (capturas ya compartidas en el chat anterior)

Se documentó fotográficamente el ShoeMax real completo (excepto Assembly), incluyendo: Login, Home, Main Customer/POS, New Customer (formulario completo con Account Type/Credit Card/Membership/Charges/Discounts), New Order, Ticket Detail/History, Ticket Search, Sales Item, Racking, Operations (4 sub-vistas), Schedule, Message, Management (12 sub-módulos + 50 reportes), Marketing (6 sub-módulos), recibo impreso real y etiqueta de barcode real. Estas capturas no se incluyen en este documento por espacio, pero el detalle funcional de cada una ya está reflejado en las descripciones de arriba y en el tracker de progreso (NICKS_POS_Project_Outline.md).

---

## 9. Cómo continuar en el chat nuevo

1. Sube este documento + el tracker de progreso (NICKS_POS_Project_Outline.md)
2. Indica en qué pantalla te quedaste exactamente (revisa la sección 4 y 5 de este doc)
3. Si vas a compartir más capturas de ShoeMax real para secciones aún no documentadas (Management sub-módulos, Marketing, Assembly si consigues acceso), sübelas ahí
4. El siguiente paso lógico según el plan es: confirmar Tanda 2 de Drop & Pickup (Edit Ticket/Pickup Order/Quick Drop) y el prompt de Management ya enviado, antes de seguir construyendo el resto de Management y luego Marketing
