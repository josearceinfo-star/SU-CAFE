# Esquema de Datos para Firestore - App de Restaurante

Este documento describe la estructura de la base de datos NoSQL en Firestore, diseñada para ser eficiente y minimizar las lecturas/escrituras, pensando en el plan Spark de Firebase.

## Colecciones Principales

### `users`
Almacena la información de los empleados que usan el sistema. El `uid` será el mismo que el de Firebase Authentication.

- **Documento ID:** `uid` del usuario
- **Campos:**
    - `email`: (string) - Email de inicio de sesión.
    - `displayName`: (string) - Nombre del empleado.
    - `role`: (string) - Rol del usuario ('admin', 'waiter', 'kitchen').
    - `restaurantId`: (string) - ID del restaurante al que pertenece.

---

### `restaurants`
Contiene la información de cada restaurante. Pensado para que el software pueda ser multi-restaurante en el futuro.

- **Documento ID:** autogenerado
- **Campos:**
    - `name`: (string) - Nombre del restaurante.
    - `address`: (string) - Dirección.
    - `ownerUid`: (string) - ID del usuario dueño.

---

### `areas`
Define las diferentes zonas o salones de un restaurante (Terraza, Salón Principal, Barra, etc.).

- **Documento ID:** autogenerado
- **Campos:**
    - `restaurantId`: (string) - ID del restaurante al que pertenece.
    - `name`: (string) - Nombre del área (ej: "Terraza").
    - `displayOrder`: (number) - Para ordenar las áreas en la UI.

---

### `tables`
Representa cada mesa individual dentro de un área. Esta colección es clave para la vista principal.

- **Documento ID:** autogenerado
- **Campos:**
    - `restaurantId`: (string) - ID del restaurante.
    - `areaId`: (string) - ID del área a la que pertenece.
    - `name`: (string) - Nombre o número de la mesa (ej: "Mesa 12").
    - `capacity`: (number) - Número de asientos.
    - `position`: (object) - Coordenadas para el mapa visual (ej: `{ x: 50, y: 120 }`).
    - **`status`**: (string) - **Campo desnormalizado para eficiencia.** Estado actual ('available', 'occupied', 'reserved', 'needs-cleaning'). La UI principal escuchará cambios aquí.
    - **`currentOrderId`**: (string, nullable) - **Campo desnormalizado.** ID del pedido activo en esta mesa.

---

### `menuItems`
El catálogo de productos que ofrece el restaurante.

- **Documento ID:** autogenerado
- **Campos:**
    - `restaurantId`: (string) - ID del restaurante.
    - `name`: (string) - Nombre del producto.
    - `description`: (string) - Descripción.
    - `price`: (number) - Precio.
    - `category`: (string) - Categoría a la que pertenece (ej: "Bebidas", "Postres").
    - `isAvailable`: (boolean) - Para marcar si un producto está disponible o no.

---

### `orders`
Almacena la información de cada pedido. Se crea un nuevo documento por cada cuenta/mesa abierta.

- **Documento ID:** autogenerado
- **Campos:**
    - `restaurantId`: (string) - ID del restaurante.
    - `tableId`: (string) - ID de la mesa asociada.
    - `tableName`: (string) - **Desnormalizado.** Nombre de la mesa, para no tener que buscarlo después.
    - `waiterId`: (string) - ID del mesero que tomó el pedido.
    - `status`: (string) - Estado del pedido ('active', 'billed', 'paid', 'cancelled').
    - `createdAt`: (timestamp) - Fecha y hora de creación.
    - `closedAt`: (timestamp, nullable) - Fecha y hora de cierre.
    - `total`: (number) - El total calculado de la cuenta.
    - `items`: (array of objects) - Lista de productos en el pedido.
        - `menuItemId`: (string)
        - `name`: (string) - **Desnormalizado.** Nombre del producto al momento de la venta.
        - `price`: (number) - **Desnormalizado.** Precio del producto al momento de la venta.
        - `quantity`: (number)
        - `notes`: (string, opcional) - Notas para cocina.
