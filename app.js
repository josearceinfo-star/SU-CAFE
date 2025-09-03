document.addEventListener('DOMContentLoaded', () => {
    if (typeof firebase === 'undefined') {
        console.error("Firebase no está cargado.");
        return;
    }

    // DOM Elements
    const authContainer = document.getElementById('auth-container');
    const mainApp = document.getElementById('main-app');
    const loginForm = document.getElementById('login-form');
    const loginEmail = document.getElementById('login-email');
    const loginPassword = document.getElementById('login-password');
    const loginError = document.getElementById('login-error');
    const logoutButton = document.getElementById('logout-button');
    const userEmailSpan = document.getElementById('user-email');
    const tableMapContainer = document.getElementById('table-map-container');

    let tablesListener = null; // Variable para guardar el listener y poder cancelarlo

    // --- Auth Logic ---
    auth.onAuthStateChanged(user => {
        if (user) {
            // User is signed in
            authContainer.classList.add('hidden');
            mainApp.classList.remove('hidden');
            userEmailSpan.textContent = user.email;
            initTableMap(); // <--- Iniciar la vista principal
        } else {
            // User is signed out
            authContainer.classList.remove('hidden');
            mainApp.classList.add('hidden');
            userEmailSpan.textContent = '';
            if (tablesListener) {
                tablesListener(); // Detener el listener de mesas al cerrar sesión
                console.log("Listener de mesas detenido.");
            }
            tableMapContainer.innerHTML = ''; // Limpiar el mapa de mesas
        }
    });

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = loginEmail.value;
        const password = loginPassword.value;
        loginError.textContent = '';
        auth.signInWithEmailAndPassword(email, password)
            .catch(error => {
                console.error("Error en el inicio de sesión:", error.message);
                loginError.textContent = "Error: " + error.message;
            });
    });

    logoutButton.addEventListener('click', () => {
        auth.signOut();
    });

    // --- Table Map Logic ---
    async function initTableMap() {
        console.log("Inicializando mapa de mesas...");
        tableMapContainer.innerHTML = 'Cargando áreas...';

        try {
            // 1. Cargar las áreas una vez
            const areasSnapshot = await db.collection('areas').orderBy('displayOrder').get();
            tableMapContainer.innerHTML = ''; // Limpiar "cargando"

            if (areasSnapshot.empty) {
                tableMapContainer.innerHTML = '<p>No se encontraron áreas. Agrega algunas en la base de datos.</p>';
                return;
            }

            const areasData = {};
            areasSnapshot.forEach(doc => {
                const area = doc.data();
                areasData[doc.id] = area;

                // Crear el HTML para cada área
                const areaDiv = document.createElement('div');
                areaDiv.className = 'area';
                areaDiv.innerHTML = `
                    <h3>${area.name}</h3>
                    <div class="area-tables" id="area-${doc.id}"></div>
                `;
                tableMapContainer.appendChild(areaDiv);
            });

            // 2. Escuchar cambios en las mesas en tiempo real
            tablesListener = db.collection('tables').onSnapshot(snapshot => {
                console.log("Se recibieron cambios en las mesas.");

                // Limpiar solo las mesas, no las áreas enteras
                document.querySelectorAll('.area-tables').forEach(container => {
                    container.innerHTML = '';
                });

                snapshot.forEach(doc => {
                    const table = doc.data();
                    const tableDiv = document.createElement('div');
                    tableDiv.className = `table status-${table.status || 'available'}`;
                    tableDiv.textContent = table.name;
                    tableDiv.dataset.id = doc.id; // Guardar el ID para futuras interacciones

                    // Añadir la mesa a su área correspondiente
                    const areaContainer = document.getElementById(`area-${table.areaId}`);
                    if (areaContainer) {
                        areaContainer.appendChild(tableDiv);
                    } else {
                        console.warn(`No se encontró el contenedor de área para el areaId: ${table.areaId}`);
                    }
                });

                // Añadir el listener para abrir mesas después de renderizarlas
                addTableClickListener();

            }, error => {
                console.error("Error al escuchar las mesas: ", error);
                tableMapContainer.innerHTML = '<p>Error al cargar las mesas.</p>';
            });

        } catch (error) {
            console.error("Error al inicializar el mapa de mesas: ", error);
            tableMapContainer.innerHTML = '<p>No se pudo cargar la configuración del restaurante.</p>';
        }
    }

    function addTableClickListener() {
        tableMapContainer.onclick = async (e) => {
            const tableDiv = e.target.closest('.table');
            if (!tableDiv) return; // No se hizo clic en una mesa

            const isAvailable = tableDiv.classList.contains('status-available');
            if (!isAvailable) {
                console.log(`La mesa ${tableDiv.textContent} está ocupada o no disponible.`);
                // Aquí se podría añadir lógica para ver un pedido existente
                return;
            }

            if (!confirm(`¿Desea abrir la mesa "${tableDiv.textContent}"?`)) {
                return;
            }

            const tableId = tableDiv.dataset.id;
            const tableName = tableDiv.textContent;
            const currentUser = auth.currentUser;

            if (!currentUser) {
                alert("Error: No hay un usuario autenticado.");
                return;
            }

            // Usar un batch para asegurar que ambas escrituras sean exitosas
            const batch = db.batch();

            // 1. Crear el nuevo pedido
            const newOrderRef = db.collection('orders').doc();
            const newOrderData = {
                tableId: tableId,
                tableName: tableName, // Denormalizado para facilidad de consulta
                waiterId: currentUser.uid,
                status: 'active',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                closedAt: null,
                total: 0,
                items: []
            };
            batch.set(newOrderRef, newOrderData);

            // 2. Actualizar el estado de la mesa
            const tableRef = db.collection('tables').doc(tableId);
            const tableUpdateData = {
                status: 'occupied',
                currentOrderId: newOrderRef.id
            };
            batch.update(tableRef, tableUpdateData);

            // Ejecutar el batch
            try {
                await batch.commit();
                console.log(`Mesa ${tableName} abierta con el pedido ${newOrderRef.id}`);
                // La UI se actualizará automáticamente gracias al listener onSnapshot
            } catch (error) {
                console.error("Error al abrir la mesa:", error);
                alert("Hubo un error al intentar abrir la mesa. Por favor, inténtelo de nuevo.");
            }
        };
    }
});
