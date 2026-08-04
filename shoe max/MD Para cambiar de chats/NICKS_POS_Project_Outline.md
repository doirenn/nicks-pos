# NICKS POS — Outline del Proyecto & Tracker de Avance

**Objetivo del proyecto:** Replicar el 100% de ShoeMax (look, funciones y estructura completa) dentro de AI Studio (GHL), creando un front-end familiar para Sam y Kamal ("NICKS POS"), que eventualmente lea y escriba directamente sobre GHL como backend.

**Ubicaciones:** Novelty Shoe & Leather Repair + Nick's Shoe Repair
**Herramienta de construcción:** AI Studio (GHL) — vibe coding
**Backend futuro:** GHL API vía Make y/o Zapier como intermediario
**Alcance confirmado:** Réplica completa, incluyendo Management, Reports y Marketing.
**Sin acceso:** Assembly (no se pudo documentar, se omite del proyecto salvo que aparezca más adelante)

---

## FASE 0 — Investigación & Fundaciones

- [x] Investigar qué es ShoeMax y sus funciones core
- [x] Evaluar qué puede/no puede replicar GHL nativo
- [x] Decidir enfoque: front-end custom en AI Studio + GHL como backend
- [x] Conseguir Private Integration Token + Location ID de **Nick's**
- [ ] Conseguir Private Integration Token + Location ID de **Novelty**
- [x] Documentar TODAS las secciones de ShoeMax vía capturas/PDFs (excepto Assembly)

---

## FASE 1 — Front-End (look & feel, sin backend aún) ⬅️ *FASE ACTUAL*

> Construir cada pantalla con datos de prueba/locales. Prioridad: que se vea y se sienta como ShoeMax.

### 1.1 Login Screen ✅ COMPLETADO
- [x] Lista de usuarios, teclado numérico de password, Exit/Turn Off/Change Password
- [x] Ajuste de tamaños para que quepa en 100% zoom sin scroll
- [x] Fix de contraste en botón Cancel de los modales
- [x] Patrón de ventana fija centrada (1280px) aplicado

### 1.2 Home / Main Menu ✅ COMPLETADO
- [x] Reloj en vivo, Schedule, Message, Drop & Pickup, Management, Sales Item, Operations, Ticket Search, Racking, Exit
- [x] Navegación scaffoldada con placeholders hacia cada sección
- [x] Patrón de ventana fija centrada (1280px) aplicado

### 1.3 Drop & Pickup — Main Customer/POS Screen ✅ COMPLETADO
- [x] Customer Information panel (Acct No, Name, Address, Type, Last Visit, Initiated, Revenue, Ranking, Memo)
- [x] Búsqueda: Name or Phone / Ticket No / Acc No.-M.ID / Pickup Order
- [x] Tabla Open Tickets + tabla Account Receivable (altura fija con scroll interno)
- [x] Botones: New Customer, Edit Customer, Edit Ticket, Last 20 Customers, Payment History, Ticket History, Pickup Order, Quick Drop, Pickup/Drop
- [x] Conectado a New Customer y New Order reales (no placeholders)
- [x] Patrón de "ventana fija centrada" (1280px, brand kit Nick's) establecido como estándar
- [ ] Overlay de teclado táctil sobre el buscador (pendiente, baja prioridad)
- [ ] Customer Search Result (lista con Add New, Extended Search)

#### 1.3.1 Sub-pantallas pendientes de Drop & Pickup ⬅️ *EN CURSO*
- [ ] Edit Customer ✅ COMPLETADO (reutiliza el form de New Customer, precargado)
- [ ] Edit Ticket
- [ ] Last 20 Customers ✅ COMPLETADO (lista)
- [ ] Payment History ✅ COMPLETADO (lista)
- [ ] Ticket History ✅ COMPLETADO (ver 1.6 — Ticket Detail/History)
- [ ] Pickup Order (lista filtrada, listas para recoger)
- [ ] Quick Drop (intake rápido sin cliente completo)

> ⏸️ Management queda en pausa: ya se envió el prompt del menú principal + Closing + Petty Cash, pendiente de confirmar con screenshot antes de continuar con Inventory/Reports/etc.

### 1.4 New Customer Form ✅ COMPLETADO (campos básicos + restyle)
- [x] Campos básicos (First/Last Name, Phone, Email, Address, City, Province, Postal Code)
- [x] Restyle completo al brand kit de Nick's (antes estaba en navy/dorado viejo)
- [x] Patrón de ventana fija centrada (1280px) aplicado
- [ ] Campos adicionales descubiertos: Unit, Extension (phone), Birth date, Delivery Route, Delivery Date, Delivery Instruction
- [ ] Sección Account Type: Customer Type (Personal/Hotel Guest/Benefit/Wholesale/Group), Pay Type (Regular/Instant Charge/Monthly Charge/Monthly by Check), Price Group, Charge Account checkbox
- [ ] Sección Credit Card (No, Holder, Expiry, Swipe Card)
- [ ] Sección Membership
- [ ] Charges & Discounts (Statement Discount, Ticket Discount, Discount + fechas de expiración)
- [ ] Checkboxes: Restrict Mileage Credit, Waive Finance Charge, No Prepayment Discount, Tax Exemption
- [ ] Memo on Ticket + Memo general, Alert, Quote Account
- [ ] Print Customer Copy / Do Not Print Store Information
- [ ] 🔧 Bug pendiente: panel derecho no se actualiza con datos reales tras guardar

### 1.5 New Order Screen ✅ COMPLETADO (base + restyle)
- [x] Panel izquierdo: Item Type, Color, Material, Service (R/A/S/D), Service Price, Job Description
- [x] Panel derecho: Customer panel, Technician/Location, Ready Date/Pieces, Add Item, Items List, Financial Summary, Register Order
- [x] Fix de layout de dos columnas (aplicado)
- [x] Restyle completo al brand kit de Nick's (antes estaba en navy/dorado viejo)
- [x] Patrón de ventana fija centrada (1280px) aplicado
- [ ] Verificar categorías completas de servicio: Heels, Full Soles, Half Soles, Sole Guard (Repairs) / Clean, Dye, Waterproof, Shine (Clean & Shine) / Elastic, Glue, Hardware, Heel Fix, Heel, Insoles, Misc, Pad, Patches, Rips, Sling, Stitch, Straps, Stretch, Tassels, Zipper
- [ ] Split Ticket, Hold, No Charge, Do Over, Discount, Prepay

### 1.6 Ticket Detail / Ticket History
- [ ] Tabla histórica (Tkt No, Ready Date, Pcs, Rack No, Total, Usr, Drop Date/Modified Date)
- [ ] Detalle de ticket con items (Cat, Qty, Item, Subtotal)
- [ ] Show Pickup Proof, Show Picture (Take/Print Picture), W/S Ticket
- [ ] Botones: Pick Up, Print Ticket, Change Room/Name, Unpickup, Void, Close, Ticket Transfer

### 1.7 Print Outputs — Receipt + Barcode Labels
- [x] Prompt escrito (Code128 vía JsBarcode, páginas separadas, pares de labels)
- [ ] Pendiente ejecutar y confirmar con screenshot
- [ ] Confirmar con David: letra "Cleaning" (¿C o D? — capturas reales muestran D)

### 1.8 Ticket Search ✅ COMPLETADO
- [x] Filtros: Ticket No / Tag No / Rack No / Customer No
- [x] Tabla: Ticket No, Date, Ready, Closed, PCS, Total, Cust No, Name, Type, User
- [x] "Today's Tickets" + contador Total Searched
- [x] Botones: View Customer, View History, Edit Ticket, Detail View, Print Ticket, Void, Close
- [x] Patrón de ventana fija centrada (1280px) + brand kit Nick's aplicado
- [x] Conectado desde Home (reemplaza placeholder)

### 1.9 Sales Item (venta de retail en mostrador) ✅ COMPLETADO
- [x] Grid de categorías: Brushes, Shoe Polish, Cleaner, Conditioner, Waterproofers, Laces, Boot Trees, Stretchers, Shoe Horns, Insoles, Foot Aids, Dye, Key Cut + servicios rápidos (Shine, Glue, Stitching, Over Shoe, Belt, Deo)
- [x] Sub-catálogo de productos por categoría con precio individual (mock)
- [x] Carrito (Qty, Item, Price) + Subtotal/Dis-Up/Tax/Total
- [x] Quantity, Delete, Discount, Barcode scan, Taxable/Tax Exempt toggle, Receipt/No Receipt toggle
- [x] Botones de ajuste rápido de precio (-$1/$1/$3/$5/$10/$20/Adjust Price)
- [x] Patrón de ventana fija centrada (1280px) + brand kit Nick's aplicado
- [x] Conectado desde Home (reemplaza placeholder)

### 1.10 Racking (Rack Assign) ✅ COMPLETADO
- [x] Lista "To be processed" (Ticket No, Ready Date)
- [x] "Same customer's open ticket - Rack No" + "Being processed" (contador)
- [x] Teclado numérico dedicado para asignar Rack No
- [x] Print List, Memo, Unrack, Enter, Close
- [x] Patrón de ventana fija centrada (1280px) + brand kit Nick's aplicado
- [x] Conectado desde Home (reemplaza placeholder)

### 1.11 Operations ✅ COMPLETADO
- [x] Vista "Work in Progress": Ticket No, Cust No, Name, Pair, Create Date, Ready Date, Amount, columnas de categoría resaltadas
- [x] Filtros Today/Tomorrow/All + totales por categoría al pie
- [x] Sub-pantalla Sales History: búsqueda por ticket, detalle con Return Item, Void, Print Ticket, Reprint
- [x] Sub-pantalla Update Stock: Item No/UPC/Name/Cost/Retail Price/On Hand/Min Stock/Added Stock + Print Label/Print List
- [x] Sub-pantalla Insufficient Stock (misma estructura, filtrada)
- [x] Patrón de ventana fija centrada (1280px) + brand kit Nick's aplicado
- [x] Conectado desde Home (reemplaza placeholder)

### 1.12 Schedule ✅ COMPLETADO
- [x] Vista de agenda por fecha
- [x] Add New / Edit / Delete / Print
- [x] Patrón de ventana fija centrada (1280px) + brand kit Nick's aplicado
- [x] Conectado desde Home (reemplaza placeholder)

### 1.13 Message ✅ COMPLETADO
- [x] Bandeja interna: No, Sender, Title, Date
- [x] View / Delete / Create / View Customer / Close
- [x] Patrón de ventana fija centrada (1280px) + brand kit Nick's aplicado
- [x] Conectado desde Home (reemplaza placeholder)

### 1.14 Management (módulo administrativo completo)
- [ ] Closing — rango de fechas (From/To), OK/Cancel
- [ ] Inventory — Item No/UPC/Name/Quantity + Print Qty Chart/Print Label/Print List/Box Calculation/Review; modal de sesión (Reset/Re-process)
- [ ] Manager (submenu): Search, Graphs, Process, Summary, Office, Employees, Forms, Message
- [ ] Petty Cash — Journal (Date/Time/Reference/Amount/Clerk) + Expense/Receive/Edit/Delete/Open Drawer
- [ ] Sales Item Inventory
- [ ] Report — 8 categorías con reportes individuales:
  - Sales (101-106): Summary, Journal, by Item, by Category, by Hour, Job Summary
  - Counter (201-215): Payment Journal, Payment Details, Cash/Noncash Payment, Credit, Debit, Voided Payment, Credit Card Payment, Petty Cash, Summary Statement, Credit Card Expiration, Tip/Trade, Extra Income
  - Customer (301-306): Customer List, Disabled Customer, Balance Due, Mileage Credit, Referral Credit, Customer Search
  - Pickup & Delivery (401-407): Delivered Customer, Delivery Schedule, Picked Up Customer, Pickup Order, Route Delivery Customer, Route Comparison, Pickup Proof
  - Ticket (501-515): Aged Tickets, Racking History, Tickets by Rack No, Quick Drop Tickets, Not Assigned Tickets, Voided Tickets, No Charged Tickets, Do Over List, Inventory-Write off Tickets, Outsourced Order, Discounted Tickets, Non-Paid Tickets, Voided Tickets after In/Out Plant, Assembled Tickets, Suspicious Tickets
  - Price (601): Price List
  - Employee (701-708): Payroll Report, Employee Activity, Drawer Activity, Sales by Employee, Closing, None Pickup Activity, Operations, Missing Actual Cost
  - Retail Sales (801-812): Retail Sales Summary, Itemized Sales, Stock on Hand, Amended Stock, Voided Sales, Inventory-Write off Items, Most Popular/Profitable Items, Sales History, Sales by Employee, Insufficient Stock, Returned Items
- [ ] Route
- [ ] Setup
- [ ] Statement
- [ ] Supplies
- [ ] Utility
- [ ] Panel lateral fijo: Drop & Pickup, Open Drawer, Time Clock, Exit

### 1.15 Marketing
- [ ] Customer — Most Valuable Customers, Visiting Frequencies, Inactive, New, Current, Most/Least Discounted, Upcoming Birthday, Most/Least Effective Coupons, Most/Least Profitable Routes, Potential Customer Search, Most Valuable Tickets
- [ ] Label — mailing labels (compatible Avery 5160)
- [ ] Letter — New Customer Welcome, Grand Opening, Sales Reminder, Thanks for Recommending, Store Anniversary, Thank You, Valued Customer, Initial Notice + Mail Merge
- [ ] Coupon — selector + diseño + barcode
- [ ] Bag Tag — preview + selección de impresora
- [ ] Employee ID Card — preview con foto, nombre, barcode, selector de empleado

### 1.16 Assembly
- [ ] Sin acceso — pendiente de documentar si se vuelve necesario

---

## FASE 2 — Capa de Datos Local (mock, sin backend)

- [ ] Estado local de clientes
- [ ] Estado local de órdenes/tickets
- [ ] Estado local de inventario (Sales Item + Update Stock)
- [ ] Estado local de reportes (cálculos derivados de datos mock)
- [ ] Generador de número de cuenta y número de ticket
- [ ] Persistencia mínima entre pantallas

---

## FASE 3 — Integración Backend (GHL vía Make/Zapier)

- [ ] Finalizar escenario en Make: Create/Update Contact (Nick's)
- [ ] Finalizar escenario en Zapier: Create/Update Contact (Nick's) — pruebas en paralelo
- [ ] Decidir cuál queda como producción y cuál como respaldo
- [ ] Conectar SAVE CUSTOMER al webhook real
- [ ] Conectar REGISTER ORDER a creación de Oportunidad en pipeline de GHL
- [ ] Endpoints de lectura: buscar cliente, historial de órdenes, inventario
- [ ] Ready for Pickup List leyendo directo del pipeline
- [ ] Resolver CORS (proxy vía Make/Zapier o Cloudflare Worker)
- [ ] Repetir integración completa para Novelty
- [ ] Workflows SMS en GHL (orden recibida, lista, review post-entrega)
- [ ] Decisión pendiente: ¿los ~50 reportes de Management se recrean 1:1 o se resuelven con reportes/dashboards nativos de GHL? (evaluar en Fase 3)

---

## FASE 4 — Testing & Lanzamiento

- [ ] Pruebas internas con datos de prueba
- [ ] Pruebas con datos reales conectados a GHL
- [ ] Prueba física de impresión (recibo + labels)
- [ ] Capacitación de Sam y Kamal
- [ ] Corrida en paralelo con ShoeMax antes de apagarlo
- [ ] Go-live Nick's
- [ ] Go-live Novelty

---

## Notas / Preguntas Abiertas

- ¿Letra correcta para "Cleaning": C o D? (capturas reales muestran D)
- ¿Counter tiene computador con browser o solo tablet?
- Make vs Zapier como herramienta de producción — pendiente decidir
- Dado el alcance completo confirmado, evaluar orden de construcción dentro de la Fase 1
- Módulo Assembly queda fuera por ahora (sin capturas disponibles)
