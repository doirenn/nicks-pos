# NICKS POS — Especificación Maestra de Reconstrucción (Genesis Document)

> **Propósito de este documento.** Este es el archivo único que permite reconstruir NICKS POS desde cero si se pierde el build, si hay que migrar de entorno, o si otra persona toma el proyecto. Contiene: la definición del proyecto, las reglas no negociables, el brand kit exacto, los patrones de arquitectura, los bloques reutilizables en inglés que se pegan en AI Studio, el "Genesis Prompt" para levantar la fundación, el inventario completo de pantallas con su estado, las decisiones ya confirmadas, los flujos aprendidos pero aún no construidos, y la secuencia recomendada de reconstrucción.
>
> **Importante:** este documento NO reemplaza a los otros tres que se mantienen por sesión (Project Outline con el tracker de avance, Handoff Context con el detalle vivo, y All Prompts con el historial). Es el plano de reconstrucción; los otros son el estado del día a día.
>
> **Regla de oro que atraviesa todo:** NICKS POS y Shoe Care Club son proyectos separados. Nunca se mezclan. Numeración distinta (NSR-XXXXXX para NICKS POS, SCM-XXXXXX para Shoe Care Club), modelo de datos distinto, build distinto. Este documento cubre SOLO NICKS POS.

---

## 1. Qué es NICKS POS

David es dueño de dos talleres en Toronto: **Novelty Shoe & Leather Repair** y **Nick's Shoe Repair** (119 Yonge St). Hoy usa **ShoeMax**, un POS especializado de ArbelSoft para talleres de reparación de calzado, con licencia de unos 95 a 140 USD al mes.

El objetivo es replicar ShoeMax dentro de **GHL AI Studio** (vibe coding), construyendo un front-end llamado **NICKS POS** que:

- Se vea y funcione como ShoeMax, para que el staff de mostrador (**Sam** y **Kamal**) no sienta fricción al cambiar.
- Eventualmente lea y escriba directo sobre **GoHighLevel** como backend (contactos, pipeline de órdenes, workflows de SMS).
- Se conecte a GHL vía **Make** o **Zapier** como intermediario, para resolver el problema de CORS al llamar la API de GHL desde el browser.

**Roles del proyecto:** Marian es builder y project manager. Los usuarios finales son Sam y Kamal (counter staff). David es el dueño y quien aprueba las decisiones de negocio.

**Alcance:** réplica completa de ShoeMax, incluyendo Management, Reports y Marketing. No solo el flujo básico de mostrador.

**Sistema de referencia:** ShoeMax de ArbelSoft. Las capturas reales de la instalación de David y el manual de usuario de ArbelSoft son las dos fuentes de verdad. Cuando el manual y una captura real chocan, **gana la captura real** (ejemplo confirmado: el código de servicio de Cleaning es D en la instalación de David, aunque el manual dice C).

**Estrategia de construcción, en 3 fases:**
1. Front-end completo con datos mock locales, sin conexión real a GHL.
2. Capa de datos local (estado de la app compartido entre pantallas).
3. Integración backend (Make/Zapier hacia GHL).

Se decidió esta secuencia explícitamente porque intentar resolver la integración en paralelo con el front-end resultó abrumador. Se pausó esa vía y se enfocó todo en el front-end primero.

**Impuesto:** 13% HST (Ontario).

---

## 2. Reglas no negociables

Estas reglas nacieron de errores reales y regresiones repetidas. No son preferencias, son requisitos. Romper cualquiera de estas causó re-trabajo en el pasado.

1. **Una pantalla o un fix por prompt.** Los prompts multi-pantalla rompen el layout de forma consistente. Cada prompt ataca un solo objetivo.

2. **Confirmación por screenshot antes de avanzar.** Nunca se construye la siguiente pantalla sin haber visto una captura real de NICKS POS confirmando la anterior. Las pantallas sin confirmar generan incertidumbre en cascada.

3. **Ventana fija centrada, sin scroll vertical.** Todo el contenido va en un contenedor de ancho fijo (max-width 1280px), centrado horizontal y verticalmente. El fondo fuera del contenedor es Deep Leather Brown sólido. Los tamaños de fuente y padding NO se reducen para caber; se reduce el espacio vertical entre secciones. Las tablas usan altura fija con scroll interno.

4. **Anti-regresión en cada prompt.** Toda instrucción a AI Studio incluye un guard que limita el cambio a la pantalla objetivo y prohíbe tocar lo demás. AI Studio no "recuerda" el patrón solo porque esté documentado; hay que reforzarlo en cada prompt.

5. **Componentes compartidos se reutilizan read-only, nunca se duplican.** El top bar, la columna derecha, el date input de los reportes, el teclado numérico, la tabla de resultados: todos se reutilizan apuntando al mismo componente. Duplicar causa que las copias se desincronicen.

6. **Encoder Code128 autocontenido, sin CDN.** El CDN de JsBarcode es poco confiable en este entorno. Los barcodes se generan con un encoder Code128 embebido en el código, sin dependencia externa.

7. **Las capturas reales ganan sobre el manual de ArbelSoft** cuando hay conflicto.

8. **Acciones sensibles: UI fiel, acción deshabilitada hasta el backend.** Cualquier acción destructiva o de infraestructura (purgar datos, cambiar servidor, resetear encriptación, backup, cargos por mora, cobros por lote) se construye visualmente fiel pero NO ejecuta nada en la fase front-end. Se habilita recién en backend, y con la decisión de David sobre qué rol puede verla.

9. **El top bar se renderiza en UN solo lugar** (el shell compartido). Ninguna pantalla individual dibuja su propio top bar. Este fue el bug que regresionó cuatro veces.

---

## 3. Brand Kit

Combina el brand kit oficial de Nick's Shoe Repair con una estética retro de terminal POS.

### Paleta (hex exactos)

| Color | Hex | Uso |
|---|---|---|
| Deep Leather Brown | `#4A2E1E` | Fondo principal, barras superiores, márgenes exteriores |
| Cognac Leather | `#B5713C` | Acentos, botones primarios, estados seleccionados/activos, badges de número |
| Warm Sand | `#E8D9C3` | Fondos de paneles secundarios, botones secundarios, inputs |
| Cream White | `#FAF6F0` | Texto sobre fondos oscuros |
| Charcoal | `#2B2622` | Texto sobre fondos claros |
| Deep Forest Green | `#1F3329` | Uso puntual/estacional, no usado en el POS por ahora |

### Tipografía
- Wordmark "NICKS POS" y headers: Prata o Playfair Display, ALL CAPS, tracking apretado.
- Botones y labels: Poppins Bold, ALL CAPS.
- Texto secundario: Poppins SemiBold/Medium.

### Estilo de botones
"Beveled retro": look 3D sutil (sombra interior + borde con highlight), no botones flat modernos. Da la sensación de terminal POS antiguo con la paleta nueva.

### Regla de contraste (bug recurrente)
Nunca texto claro sobre fondo claro, ni oscuro sobre oscuro. Este bug reapareció varias veces (panel de Customer Information, tabla de Edited Tickets, date picker, modales de Sales). Fix estándar: texto Charcoal `#2B2622` sobre fondos claros, Cream White `#FAF6F0` sobre fondos oscuros.

---

## 4. Arquitectura y patrones

### 4.1 Shell compartido (app shell)
Un layout global envuelve todas las pantallas y renderiza, una sola vez:
- El **top bar**: wordmark "NICKS POS", "USER: [nombre]", botón HOME a la derecha.
- La fila de tabs **MANAGEMENT / MARKETING / HELP**.
- La **columna derecha** en las pantallas de Management: DROP & PICKUP, OPEN DRAWER, TIME CLOCK, EXIT.

Comentario obligatorio en el shell: "TOP BAR IS RENDERED HERE ONLY. Do not add a top bar inside any individual screen."

### 4.2 Patrón de modales
Todos los modales de criterios y confirmaciones son overlays centrados: `position: fixed`, centrado horizontal y vertical, backdrop oscuro semi-transparente, `max-height: 85vh`, y scroll interno solo si el contenido excede ese alto. Nunca anclados al borde inferior ni a un botón.

### 4.3 AccessDeniedModal + mapa de permisos
Existe UN componente reutilizable `AccessDeniedModal` (título "CONFIRMATION", texto "You are not permitted to access this form.", botón OK) y un objeto central `RESTRICTED_TILES` que lista qué tiles están bloqueados para el rol actual. Cuando un tile listado se toca, aparece el modal en vez de navegar. Para bloquear o desbloquear un tile, se edita solo esa tabla.

Restringidos confirmados hasta ahora: **Management tile 11 Supplies**, **Utility tile 15 Language**.

Este mapa es un placeholder del sistema de permisos real por rol, que se define con David más adelante.

### 4.4 Acciones sensibles deshabilitadas
Ver regla 8. Lista actual de acciones con UI construida pero deshabilitada hasta backend: Purge (Utility 09), Change Server (Utility 11), Reset Encryption (Utility 17), Backup (Utility 12), Finance Charge (Statement), Auto Batch Payment (Statement).

### 4.5 Capa de datos mock
Un store compartido de clientes y tickets alimenta las pantallas conectadas (crear cliente, buscar, order, Open Tickets). La búsqueda filtra de verdad contra ese store (match case-insensitive real), con estado genuino de "No customer found" cuando no hay match. Nunca un fallback silencioso a un cliente fijo. El inventario y los reportes siguen como mocks aislados por ahora.

### 4.6 Tiles del sistema operativo
Varias pantallas de ShoeMax son atajos al sistema operativo (Windows), no funciones del POS. En el browser no se pueden replicar. El patrón honesto es un placeholder explicativo, no una ventana falsa. Casos: Display, Sound, Touch Screen (100% OS). Date & Time y Printer son mixtos (parte OS, parte útil). ShoeMax Only tiene equivalente real: fullscreen del browser.

---

## 5. Bloques reutilizables (pegar verbatim en inglés)

Estos dos bloques van, sin cambios, en TODO prompt que se manda a AI Studio.

### 5.1 Critical Layout Rule

```
CRITICAL LAYOUT RULE: The entire screen must fit within the fixed 1280px-wide container with NO vertical scrolling at 100% browser zoom on a standard 1366x768+ screen. Do NOT shrink font sizes or padding below the established comfortable sizes (labels ~14-15px, table text ~14px, headers ~16-18px, buttons ~13-14px) to make it fit — reduce vertical whitespace/gaps between sections instead. If content genuinely cannot fit without shrinking text or scrolling, STOP and tell me instead of guessing.
```

### 5.2 Anti-Regression Guard (plantilla, se ajusta la pantalla objetivo)

```
ANTI-REGRESSION GUARD: Do NOT modify, restyle, or change the layout, data, or logic of any screen or shared component other than the target of this prompt. If the target uses a shared component (top bar, right-side column, tab row, date input, numeric keypad, results table, AccessDeniedModal), reuse it read-only and confirm you did not change how it renders on any other screen. Do not change ticket numbering or the mock data model.
```

### 5.3 Brand Kit block (para prompts que crean o restilizan UI)

```
BRAND KIT (use these exact values):
- Deep Leather Brown #4A2E1E: container background, top bars, outer margins.
- Cognac #B5713C: accents, primary buttons, selected/active states, number badges.
- Warm Sand #E8D9C3: secondary panels, secondary buttons, inputs.
- Cream White #FAF6F0: text on dark backgrounds.
- Charcoal #2B2622: text on light backgrounds.
Buttons use a beveled retro 3D style (subtle inner shadow + highlight border), not flat.
Wordmarks/headers in Prata or Playfair Display, ALL CAPS. UI labels/buttons in Poppins Bold, ALL CAPS.
Never place light text on light background or dark text on dark background.
```

---

## 6. GENESIS PROMPT (fundación)

> **Nota importante:** no existe un solo prompt que construya toda la app de una vez. Los prompts multi-pantalla rompen el layout (lección documentada). Este Genesis Prompt levanta SOLO la fundación: el shell, el sistema de layout, el brand kit, los componentes compartidos base, y la capa de datos mock. Después se construye pantalla por pantalla siguiendo la secuencia de la sección 12.

```
Create the foundation of a point-of-sale web app called "NICKS POS", a browser-based replica of the ShoeMax shoe-repair POS, styled with the brand kit below. Build ONLY the foundation described here; do not build individual feature screens yet.

BRAND KIT (use these exact values):
- Deep Leather Brown #4A2E1E: container background, top bars, outer margins.
- Cognac #B5713C: accents, primary buttons, selected/active states, number badges.
- Warm Sand #E8D9C3: secondary panels, secondary buttons, inputs.
- Cream White #FAF6F0: text on dark backgrounds.
- Charcoal #2B2622: text on light backgrounds.
Buttons use a beveled retro 3D style (subtle inner shadow + highlight border), not flat.
Wordmarks/headers in Prata or Playfair Display, ALL CAPS. UI labels/buttons in Poppins Bold, ALL CAPS.
Never place light text on light background or dark text on dark background.

1) FIXED-WINDOW LAYOUT SYSTEM:
Every screen renders inside a fixed-width container, max-width 1280px, centered horizontally AND vertically (flex wrapper: align-items center, justify-content center, min-height 100vh). Outside the container the page background is solid Deep Leather Brown #4A2E1E, visible as margins on all four sides. No vertical scrolling at 100% browser zoom on a 1366x768+ screen. Data tables use fixed height with internal scroll, never stretching to fill the page. Do not shrink fonts/padding to fit; reduce vertical gaps instead.

2) SHARED APP SHELL (rendered once, wraps all screens):
- A top bar containing: the "NICKS POS" wordmark, a "USER: [name]" label, and a HOME button on the right. Add a code comment: "TOP BAR IS RENDERED HERE ONLY. Do not add a top bar inside any individual screen."
- A tab row: MANAGEMENT / MARKETING / HELP.
- A right-side action column used on Management screens: DROP & PICKUP, OPEN DRAWER, TIME CLOCK, and EXIT buttons.
Individual screens must never render their own top bar; they rely on this shell.

3) SHARED COMPONENTS (build these once, to be reused read-only later):
- CenteredModal: a fixed, centered overlay with a dimmed backdrop, max-height 85vh, internal scroll only if needed. Never anchored to the bottom or to a button.
- AccessDeniedModal: uses CenteredModal; title "CONFIRMATION", body "You are not permitted to access this form.", single OK button.
- A central RESTRICTED_TILES config object (empty for now) that maps which tiles are blocked for the current role; clicking a restricted tile shows AccessDeniedModal.
- NumericKeypad: reusable 3x4 keypad (7 8 9 / 4 5 6 / 1 2 3 / C 0 [extra]) with a display, used later by Login, Racking, Credit Card History, PIN gates, and Payment.
- DateInput: masked MM/DD/YYYY input, reused by report modals and other date fields.
- ResultsTable: reusable fixed-height table with internal scroll, header row Deep Leather Brown #4A2E1E with Cream White text, body rows alternating Cream White #FAF6F0 / Warm Sand #E8D9C3 with Charcoal text, selected row Cognac #B5713C with Cream White text.

4) MOCK DATA LAYER:
A shared in-memory store for customers and tickets, shared across screens (create customer -> search -> order -> open tickets). Search filters the store with a real case-insensitive match and returns a genuine "No customer found" state when there is no match. Never fall back to a fixed default customer. Ticket numbers use the format NSR-XXXXXX. Tax is 13% HST.

5) CONSTANTS:
- Service category codes: R = Repair, A = Alteration, S = Shine, D = Cleaning. (D for Cleaning is intentional and confirmed for this shop, even though ShoeMax docs list C.)
- Shop identity: Nick's Shoe Repair / Novelty Shoe & Leather Repair, Toronto.

Do not build Login, Home, Management, or any feature screen in this prompt. After building the foundation, show me a screenshot of an empty shell (top bar + tab row + right column + empty centered container) so I can confirm the layout system before we build screens.
```

---

## 7. Inventario de pantallas (estado y detalle)

Leyenda de estado: **[OK]** confirmada con screenshot, **[SIN CONF]** construida pero sin confirmar, **[PLACEHOLDER]** sin contenido real, **[NO CONSTRUIDA]**, **[FUERA DE ALCANCE]**.

### Núcleo del mostrador

**Login [OK].** Lista de usuarios (David Goel, Manager, Employee) + teclado numérico de password + Exit Program / Turn Off / Change Password con modales de confirmación. Navega a Home.

**Home / Main Menu [OK].** Reloj en vivo + Schedule/Message arriba. Grid 4x2 de botones grandes: Drop & Pickup, Management, Sales Item, Operations, Ticket Search, Racking, Assembly (deshabilitado), Exit.

**Main Customer/POS [OK].** Hub central. Panel de búsqueda (Name or Phone / Ticket No / Acc No-M.ID / Pickup Order) + botones Pickup/Drop. Panel de Customer Information (Acct No, Name, Address, Type, Last Visit, Initiated, Revenue, Ranking, Memo). Tabla Open Tickets + tabla Account Receivable (altura fija, scroll interno). Fila de botones: New Customer, Edit Customer, Edit Ticket, Last 20 Customers, Payment History, Ticket History, Pickup Order, Quick Drop. Bug de búsqueda "siempre David" resuelto y confirmado.

**New Customer [OK].** First/Last Name, Phone, Email, Address, City, Province, Postal Code. Bug pendiente: el panel de cliente no se actualiza con datos reales tras guardar (falta diagnosticar si es local o webhook).

**New Order [OK].** Dos columnas. Izquierda (72%, scrollable): Item Type, Color, Material, Service (R/A/S/D), Price, Job Description. Derecha (28%, fija): Customer panel, Technician-Location, Ready Date-Pieces, Add Item, Items List, Financial Summary, Register Order. Incluye dropdown **BRAND** (lista curada de lujo + work/western, alfabética, "Other" al final) y "Brand & Memo".

**Ticket Search [OK, con fix sin confirmar].** Filtros (Ticket No/Tag No/Rack No/Customer No), tabla (Ticket No/Date/Ready/Closed/PCS/Total/Cust No/Name/Type/User), "Today's Tickets", botones View Customer/View History/Edit Ticket/Detail View/Print Ticket/Void/Close. Fix pendiente de confirmar: View Customer autocarga el cliente del ticket seleccionado, y Print Ticket abre el modal de reimpresión.

**Racking (Rack Assign) [OK].** Lista "To be processed", "Same customer's open ticket", "Being processed", teclado numérico para asignar Rack No, Enter/Unrack/Close.

**Operations [OK].** 4 tabs: Operations (Work in Progress, con columnas de categoría resaltadas y filtros Today/Tomorrow/All), Sales History, Update Stock, Insufficient Stock.

**Sales Item [OK].** Venta de retail en mostrador: grid de categorías, sub-catálogo, carrito con impuesto 13%, precios rápidos, Taxable/Tax Exempt, Receipt/No Receipt.

**Schedule [OK].** Agenda por fecha, Add New/Edit/Delete/Print, datos mock.

**Message [OK].** Bandeja interna (No/Sender/Title/Date), View/Delete/Create/View Customer/Close.

### Sub-pantallas Drop & Pickup

Tanda 1 [OK]: Edit Customer, Last 20 Customers, Payment History, Ticket History.
Tanda 2 [SIN CONF / PLACEHOLDER]: Edit Ticket, Pickup Order, Quick Drop.

### Management (12 tiles) [OK grid]

Closing, Inventory, Manager, Petty Cash, Sales Item Inventory, Report, Route, Schedule, Setup, Statement, Supplies, Utility. El grid y el fix de top bar duplicado están confirmados. Supplies (11) está restringido por permisos (AccessDeniedModal).

Estado por tile:
- **Closing, Petty Cash, Schedule** [OK]: modales reales de antes.
- **Statement** [SIN CONF, recién construida]: 4 tabs (Individual, Balance Due, All Customers, Summary). Ver sección 10.
- **Report** [parcial]: ver sección 8.
- **Manager submenu**: solo **Search** tiene contenido real. Graphs, Process, Summary, Office, Employees, Forms, Message siguen placeholder.
- **Utility** [construida]: ver sección 9.
- **Inventory, Sales Item Inventory, Route, Setup** [SIN CONF]: armadas desde referencia, sin captura de confirmación.
- **Supplies** [restringido]: AccessDeniedModal.

### Marketing

Pantalla principal [OK]: sidebar 7 categorías, Customer con lista real, Email deshabilitado, resto placeholder. Sub-módulos [PLACEHOLDER]: Label, Letter (8 plantillas + mail merge), Coupon, Bag Tag, Employee ID Card. Referencia del manual: 11 subjects promocionales + 7 categorías.

### Assembly [FUERA DE ALCANCE]
El manual confirma que es una estación física de sorting con monitor LCD, guía por voz y escaneo de barcode por bin. Depende de hardware. No es una pantalla de POS. Se omite.

---

## 8. Report Menu (8 categorías, 75 subcategorías)

Se accede desde Management -> Report. Convención de numeración: categoría + reporte (ej. categoría 2 Counter, reporte 01 = **201** Payment Journal). El manual confirma **8 categorías y 75 subcategorías** en total. El tracker tiene identificadas ~69, así que faltan ~6 slots por ubicar (probablemente en Counter y Retail Sales).

| # | Categoría | Rango | Estado |
|---|---|---|---|
| 1 | Sales | 101-106 | **[OK]** los 6 con modal real (Summary, Journal, By Item, By Category, By Hour, Job Summary). Modales centrados y contraste corregidos. |
| 2 | Counter | 201-215 | Solo **201 Payment Journal** con modal real. 208/209/213 deshabilitados. Resto placeholder. |
| 3 | Customer | 301-306 | **[OK]** los 6 con modal real. |
| 4 | Pickup & Del. | 401-407 | **[OK]** los 7 con modal real. |
| 5 | Ticket | 501-515 | Solo lista de nombres correcta (incluye 515 "Suspicious Tickets - In/Out Plant"). Sin modales. |
| 6 | Price | 601 | Lista confirmada. Price List sigue placeholder. |
| 7 | Employee | 701-708 | Lista confirmada. Sin modales. |
| 8 | Retail Sales | 801-811 | Posible hueco de numeración. Sin modales. |

**Decisión de Fase 3 pendiente (urgente):** replicar los ~75 reportes 1:1 vs. usar reportes/dashboards nativos de GHL. Ya hay inversión considerable en los modales de criterios (Sales, Customer, Pickup&Del completos + Counter 201). Conviene resolver esto con David antes de construir Ticket, Price, Employee y Retail Sales.

---

## 9. Search (bajo Manager, 7 categorías)

Sidebar de 7 categorías + fila de tabs arriba (TYPE / NAME / ADDRESS / PHONE NO / CARD & CHECK).

| # | Categoría | Estado y referencia |
|---|---|---|
| 1 | Customer | **[OK]** Lista de tipos 101-110. NEXT abre la tabla de resultados inline (No/Name/Phone No/Address/Type/Total/Last Visit) con indicador "[N] Count", estado vacío con headers, y View Customer que carga la fila seleccionada (nunca cliente fijo). Los 10 tipos cableados a la misma tabla. |
| 2 | Edited Tickets | Referencia del manual (§7.6.2): detail view + "Show Previous". [PLACEHOLDER] |
| 3 | Pickup-Delivery | **[construida]** Reutiliza los 7 reportes 401-407 del Report Menu (no duplica). |
| 4 | Shoe | **[construida]** Criterios inline: rango de fecha + 7 presets (Today, Yesterday, This Week, Last Week, This Month, Last Month, Last 3 Month) single-select + Price Group. NEXT lleva a placeholder de paso 2 (réplica del drop screen, sin referencia aún). |
| 5 | Clerk Evaluation | **[SIN REFERENCIA]** No documentada en el manual ni hay captura. Pendiente. |
| 6 | Report | **[construida]** Gateway: botón "OPEN REPORT MENU" que navega al Report Menu existente (no duplica). |
| 7 | Credit Card History | **[construida]** Teclado numérico para últimos 4 dígitos (§7.6.4). NEXT/Enter habilitado con 4 dígitos, lleva a placeholder de resultados. |

Tipos de cliente (categoría Customer): 101 All, 102 Regular, 103 Instant Charge with Credit Card, 104 Monthly Charge with Credit Card, 105 Monthly Charge by Check, 106 Group Account, 107 Hotel Guest, 108 Benefit, 109 Wholesale, 110 Disabled Customer.

---

## 10. Utility (18 tiles)

Grid de 18 tiles en 5 secciones (SYSTEM, DATA, SERVER, WINDOWS, PASSWORD). Categorización según lo que el browser puede hacer honestamente:

| # | Tile | Tipo | Estado / comportamiento |
|---|---|---|---|
| 01 | Display | OS puro | Placeholder explicativo. "Handled by the operating system." |
| 02 | System | Pendiente | Sin definir. |
| 03 | Date & Time | Mixto | PIN gate (mock, cualquier PIN 4+ pasa) -> vista de fecha/hora en vivo del dispositivo, informativa. |
| 04 | Printer | Mixto | Modal de referencia: lista de impresoras (mock) con tags RECEIPT (EPSON TM-T20) y LABELS (ZDesigner LP 2824). Add Printer deshabilitado. Nota sobre el diálogo del browser. |
| 05 | Sound | OS puro | Placeholder explicativo. |
| 06 | Touch Screen | OS puro | Placeholder explicativo. |
| 07 | Export | Sensible/OS | Modal "Select Date to Export" (From/To, Summary/Detail, Tax Vendor, Directory). Browse y OK deshabilitados. (Confirmar si este modal es tile 07 o 14.) |
| 08 | Import | Pendiente/OS | Probable placeholder. |
| 09 | Purge | **Sensible** | Modal fiel (All Data/Credit Card, fecha, Inactive customers). OK NO borra: abre confirmación "Purge disabled in this version". |
| 10 | Reset Test Data | Deshabilitado | Greyed, no clickable. |
| 11 | Change Server | **Sensible** | Modal fiel. Slot 01 "GHL BACKEND" activo, 02-06 Unavailable. Change deshabilitado. |
| 12 | Backup | Sensible/OS | Modal fiel (Local/Server/USB). OK deshabilitado. Nota: el backup lo maneja GHL nativamente, probablemente queda informativa para siempre. |
| 13 | ShoeMax Only | Real (fullscreen) | Confirmación -> OK activa fullscreen del browser (Fullscreen API). Esc sale. |
| 14 | Export to QuickBooks | Sensible/OS | Ver tile 07 (confirmar cuál abre el modal de export). |
| 15 | Language | **Restringido** | AccessDeniedModal (permisos). |
| 16 | Password | Real | Debería usar el modal de PIN de Date & Time. Pendiente de construir. |
| 17 | Reset Encryption | **Sensible** | Pendiente. UI fiel, acción deshabilitada. |
| 18 | Price Code | Real | Pendiente. Tiene sustancia para construir. |

Estilo de tile: fondo Warm Sand, badge de número Cognac con número Cream White, label Charcoal, sin íconos de color (consistente con el grid de Management). Reset Test Data greyed.

---

## 11. Statement (4 tabs) [SIN CONF]

Se accede desde Management -> Statement (tile 10). Layout compartido con sidebar de 4 tabs cuyo panel central cambia. Genera estados de cuenta A/R.

Constante en las 4: Billing Period (Start/End/Due Date), Statement Message (2 líneas), fila inferior Finance Charge / Auto Batch Payment / View / Print, y botón "Change Statement Address".

- **1 Individual:** panel "Select Customer" (buscador Account Number / Name or Phone + tabla Name/Acc No/Type/Due). Options 301-305.
- **2 Balance Due** y **3 All Customers:** idénticas. Customer Type (101-109) + Sort By (201-204) + From/To + Price Group. Options 301-305.
- **4 Summary:** igual que Balance Due pero Options cambian a 401 Daily / 402 Weekly / 403 Monthly / 501 Transaction Only.

Finance Charge y Auto Batch Payment son acciones sensibles: deshabilitadas hasta backend.

---

## 12. Print outputs

Dos salidas separadas, nunca combinadas en la misma página. Ambas usan `window.print()` con media query específica que oculta toda la UI de la app.

### Receipt (boleta de cliente) [FIX SIN CONFIRMAR]
- Tamaño físico: **8cm ancho x 15cm alto**. CSS obligatorio: `@page { size: 8cm 15cm; margin: 0; }`.
- Un receipt por ORDEN (no por item). Lista cada item con descripción, tipo de servicio y precio.
- Estructura de arriba a abajo: nº de orden grande + "-Store Copy" chico en la misma línea; nombre de tienda (negrita, centrado) + dirección + teléfono; divisoria de `#`; nombre del cliente (izq) + fecha/hora drop-off (der) + línea secundaria con técnico/ubicación; divisoria de `*`; línea "Acct: [número]" + código de Tipo + teléfono; divisoria de `*`; líneas de items (cantidad + tipo + piezas + precio, con dos líneas indentadas en itálica: color/material y descripción de servicio); divisoria de `*`; "[N] PIECES" izq + SubTotal/Tax/Total/Paid/Balance apilados a la der; "Ready: [Día] [MM/DD/YYYY] [HH:MM AM/PM]" negrita centrado; barcode Code128 (encoder autocontenido) del nº de orden NSR-XXXXXX; placa negra con texto blanco "REG/PICKUP"; footer: "Thank You for Your Business" / "Not Responsible For Items left For Over 30 Days" / "HST# [número]".

### Labels (etiquetas de taller) [FIX SIN CONFIRMAR]
- Página separada del receipt, nunca juntas.
- DOS labels por ITEM (par: una por zapato). Selector de cantidad por label (default 2).
- Tamaño físico: **3cm x 2.5cm por label**. El par lado a lado.
- Contenido de cada label: fecha IN y OUT arriba (texto chico); nº de orden NSR-XXXXXX (mismo valor exacto que el receipt); barcode real Code128 del MISMO NSR-XXXXXX; **cuadrado negro sólido con letra blanca en negrita** de la categoría de servicio (R/A/S/D); línea de descripción (tipo + color + material); línea de job description (la nota específica del trabajo). Pendiente de decidir con David si la marca (BRAND) aparece en la label.

Encoder: **Code128 autocontenido, sin CDN**. El CDN de JsBarcode falla en este entorno.

---

## 13. Decisiones confirmadas

- **Cleaning = D** (no C). El manual de ArbelSoft dice oficialmente C, pero la instalación real de David usa D. Confirmado por triple evidencia: labels reales, columna Category/Cat en Ticket Detail, y columna C en el Detailed del Payment. Salvo que David diga lo contrario, D es lo correcto para Nick's.
- **Códigos de servicio:** R = Repair, A = Alteration, S = Shine/Shining, D = Cleaning.
- **Numeración de tickets:** NSR-XXXXXX para NICKS POS.
- **Impuesto:** 13% HST.
- **Bug de búsqueda "siempre David":** resuelto. Si reaparece el síntoma (siempre el mismo resultado sin importar el input), es el mismo bug, revisar el fallback antes de asumir algo nuevo.
- **Top bar duplicado:** el fix correcto es de raíz (una sola fuente en el shell), no borrar el duplicado visible.
- **Assembly:** fuera de alcance (hardware).
- **Marcas (BRAND):** lista curada de lujo + work/western, alfabética, sin duplicados, con "Other" al final. Marcas de trabajo/western agregadas por ser frecuentes en reparación: Blundstone, Canada West, Frye, Giorgio Armani, Red Wing.

---

## 14. Flujos aprendidos pero NO construidos

Funcionalidad grande, mapeada desde capturas reales, que hoy no existe en NICKS POS. Construir cada una aislada, con su screenshot de referencia.

### 14.1 Status P y S en Open Tickets
La columna Status de Open Tickets muestra dos íconos circulares, P y S, por ticket. En Ticket List aparece "READY(P)". **Significado exacto pendiente de confirmar con Marian/David** (hipótesis a validar: P = Processed/Promised, S = Storage/Started). Es lo primero a cerrar antes de construir esta pieza, porque va visible en la pantalla del staff.

### 14.2 Payment / Pickup
Flujo: buscar cliente -> seleccionar ticket en Open Tickets -> Pick Up -> pantalla Payment. Métodos de tender (Cash, Credit Card, Check, Store Card; "On Account" deshabilitado) + teclado numérico + montos rápidos ($35/$40/$50/$100). Apply registra. Si el cliente paga de más, modal "Change Due" con el vuelto. El Tender puede mostrar "Multiple Payments" al combinar pagos.

### 14.3 Prepay / pago parcial
Prepayment: el cajero pone el monto que el cliente puede pagar y el método, OK. Si es menor al total, confirmación "The payment is less than the ticket amount due. Do you still want to continue?" (No/OK). Al confirmar, se registra el pago parcial y el saldo queda pendiente. Verificado: ticket total $39.55, prepay $10, "Unpicked Up" pasa a $29.55.

### 14.4 Payment History -> Delete -> Store Credit
Desde Edit Ticket -> Ticket History -> Payment History (Date, Amount, Type, Reference, ej. "PrePayment - 5 / Card No: 1111"). "Delete This Payment" dispara dos confirmaciones: primero "Are you sure you would like to delete this payment?", después "Do you want to store this payment under Store Credit?". Borrar un pago lo convierte en crédito de tienda para ese cliente.

### 14.5 Reprint modal
Al reimprimir un ticket: modal con Store Ticket, Customer Ticket, Sub Ticket (deshabilitado), Tag, e-Ticket (deshabilitado), "Extra only", Cancel/Print. Coincide con el manual (§7.4.2).

**Orden sugerido de construcción de estos flujos:** (1) status P/S, (2) Payment/Pickup, (3) Prepay/parcial, (4) Payment History -> Delete -> Store Credit, (5) Reprint.

---

## 15. Pendientes y decisiones para David

Consolidar en una sola lista para llevar a David:

1. **Fase 3 de reportes:** replicar los ~75 reportes 1:1 vs. reportes nativos de GHL. Urgente por la inversión ya hecha.
2. **Permisos por rol:** qué funciones de Management/Utility puede ver y usar cada rol (Manager vs. counter staff). Alimenta el mapa `RESTRICTED_TILES`. Confirmados bloqueados: Supplies, Language. Faltan definir el resto.
3. **Acciones sensibles:** ¿el staff de mostrador debe siquiera ver Purge, Change Server, Reset Encryption, Finance Charge, Auto Batch Payment, o se ocultan del rol counter?
4. **Cleaning C vs D:** confirmación final (evidencia fuerte de que es D).
5. **BRAND en labels:** ¿la marca se imprime en la etiqueta del taller?
6. **BRAND dropdown cerrado vs texto libre.**
7. **Significado exacto de P y S.**
8. **Make vs Zapier** para el backend.
9. **PIT + Location ID de Novelty** (falta; el de Nick's ya se tiene).
10. **Hardware del counter:** ¿computador con browser o tablet? Define el flujo de impresión.
11. **Pago del saldo restante tras un prepay:** ¿entra por la pantalla de Payment, por Payment History, o por A/R Payment?

---

## 16. Secuencia recomendada de reconstrucción

Si hay que reconstruir de cero, este es el orden. Cada paso es un prompt aislado, con confirmación por screenshot antes del siguiente.

1. **Genesis Prompt** (sección 6): shell, layout, componentes compartidos, mock data.
2. **Login** -> **Home** -> **Main Customer/POS** (el hub, conectado a la capa de datos real).
3. **New Customer** -> **New Order** (con dropdown BRAND).
4. **Ticket Search**, **Racking**, **Operations**, **Sales Item**, **Schedule**, **Message**.
5. Sub-pantallas Drop & Pickup (Edit Customer, Last 20, Payment History, Ticket History; luego Edit Ticket, Pickup Order, Quick Drop).
6. **Management grid** (12 tiles) con el shell ya resuelto (top bar único).
7. **Report Menu** (Sales 101-106 primero, con modales centrados; luego Customer, Pickup&Del; el resto según decisión de Fase 3).
8. **Manager -> Search** (Customer, Pickup-Delivery, Shoe, Report, Credit Card History; Clerk Evaluation pendiente de referencia).
9. **Utility** (18 tiles, según la categorización de la sección 10).
10. **Statement** (4 tabs).
11. **Marketing** (pantalla principal + sub-módulos).
12. **Print outputs** (Receipt 8x15, Labels 3x2.5, Code128 autocontenido).
13. **Flujos de pago** (sección 14): P/S, Payment/Pickup, Prepay, Payment History/Store Credit, Reprint.
14. **Fase 2:** capa de datos local completa (inventario y reportes dejan de ser mocks aislados).
15. **Fase 3:** integración GHL vía Make/Zapier.

---

## 17. Cómo usar este documento

- Para **reconstruir de cero:** empezar por el Genesis Prompt (sección 6) y seguir la secuencia (sección 16). Cada pantalla toma su detalle de las secciones 7 a 12.
- Para **cada prompt a AI Studio:** incluir siempre los bloques de la sección 5 (Critical Layout Rule + Anti-Regression Guard + Brand Kit cuando aplique).
- Para **decidir el approach de una pantalla nueva:** revisar si es OS puro (placeholder), sensible (UI fiel + acción deshabilitada), restringida (AccessDeniedModal), o funcional real.
- Para **no repetir errores:** releer la sección 2 (reglas no negociables) antes de cada tanda de trabajo.
- Mantener los otros tres documentos (Outline, Handoff, All Prompts) al día por sesión; este documento se actualiza solo cuando cambia algo estructural (una regla, un patrón, una decisión confirmada).

---

*Documento maestro de reconstrucción. Fuente de verdad para la arquitectura y las decisiones. El estado del día a día vive en el Project Outline y el Handoff Context.*
