// App State
const AppState = {
    currentPage: 'login',
    currentUser: null,
    layers: [],
    metadata: [],
    currentLayer: null,
    currentMetadata: null,
    databaseConnections: [],
    modules: []
};

// Helper function to check if user is admin
function isAdmin() {
    return AppState.currentUser && AppState.currentUser.role === 'admin';
}

// UI Utilities
const UI = {
    showToast: (message, type = 'success') => {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideIn 0.3s reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    showPage: (pageId) => {
        document.querySelectorAll('.page').forEach(page => {
            page.style.display = 'none';
        });
        const page = document.getElementById(`page-${pageId}`);
        if (page) {
            page.style.display = 'block';
        }
        AppState.currentPage = pageId;
    },

    showModal: (modalId) => {
        // First, hide any currently open modals to prevent conflicts
        const overlay = document.getElementById('modalOverlay');
        if (overlay) {
            // Hide all modals first
            document.querySelectorAll('.modal').forEach(modal => {
                modal.style.display = 'none';
            });
            
            // Then show the requested modal
            const modal = document.getElementById(modalId);
            if (modal) {
                overlay.style.display = 'flex';
                modal.style.display = 'block';
                
                // Ensure modal is on top
                modal.style.zIndex = '1001';
            } else {
                console.error('Modal not found:', modalId);
            }
        }
    },

    hideModal: () => {
        const overlay = document.getElementById('modalOverlay');
        if (overlay) {
            overlay.style.display = 'none';
            document.querySelectorAll('.modal').forEach(modal => {
                modal.style.display = 'none';
            });
        }
    },

    loading: (element, isLoading) => {
        if (isLoading) {
            element.disabled = true;
            element.innerHTML = '<span class="loading"></span> Cargando...';
        }
    }
};

// Navigation
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-link[data-page]');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.getAttribute('data-page');
            navigateToPage(page);
        });
    });

    // Mobile menu toggle
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
        });
    }
}

function navigateToPage(page) {
    if (page === 'login' || page === 'register') {
        if (AppState.currentUser) {
            UI.showToast('Ya estás autenticado', 'warning');
            return;
        }
    } else {
        if (!AppState.currentUser) {
            UI.showToast('Debes iniciar sesión primero', 'error');
            navigateToPage('login');
            return;
        }
    }

    UI.showPage(page);
    window.location.hash = page;

    // Load page-specific data
    if (page === 'dashboard') {
        loadDashboard();
    } else if (page === 'layers') {
        loadLayers();
    } else if (page === 'metadata') {
        loadMetadata();
    } else if (page === 'databases') {
        loadDatabaseConnections();
    } else if (page === 'modules') {
        loadModules();
    }
}

// Auth Functions
function initAuth() {
    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            const submitBtn = loginForm.querySelector('button[type="submit"]');

            try {
                UI.loading(submitBtn, true);
                await AuthAPI.login(email, password);
                AppState.currentUser = TokenManager.getUser();
                updateNavForAuth();
                UI.showToast('Sesión iniciada correctamente', 'success');
                navigateToPage('dashboard');
            } catch (error) {
                UI.showToast(error.message || 'Error al iniciar sesión', 'error');
            } finally {
                UI.loading(submitBtn, false);
                submitBtn.textContent = 'Iniciar Sesión';
            }
        });
    }

    // Register form
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('registerName').value;
            const email = document.getElementById('registerEmail').value;
            const password = document.getElementById('registerPassword').value;
            const submitBtn = registerForm.querySelector('button[type="submit"]');

            try {
                UI.loading(submitBtn, true);
                await AuthAPI.register(name, email, password);
                AppState.currentUser = TokenManager.getUser();
                updateNavForAuth();
                UI.showToast('Registro exitoso', 'success');
                navigateToPage('dashboard');
            } catch (error) {
                UI.showToast(error.message || 'Error al registrarse', 'error');
            } finally {
                UI.loading(submitBtn, false);
                submitBtn.textContent = 'Registrarse';
            }
        });
    }

    // Logout
    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            AuthAPI.logout();
            AppState.currentUser = null;
            updateNavForAuth();
            UI.showToast('Sesión cerrada', 'success');
            navigateToPage('login');
        });
    }
}

function updateNavForAuth() {
    const navUser = document.getElementById('navUser');
    const navAuth = document.getElementById('navAuth');
    const navAdmin = document.getElementById('navAdmin');
    const userName = document.getElementById('userName');
    const btnCreateLayer = document.getElementById('btnCreateLayer');
    const btnCreateDatabaseConnection = document.getElementById('btnCreateDatabaseConnection');
    
    // Get all navigation links (Dashboard, Capas, etc.)
    const navMenu = document.getElementById('navMenu');
    const navLinks = navMenu ? navMenu.querySelectorAll('li:not(.nav-user):not(.nav-auth):not(#navAdmin)') : [];

    if (AppState.currentUser) {
        // User is authenticated - show user info and navigation links
        if (navUser) navUser.style.display = 'flex';
        if (navAuth) navAuth.style.display = 'none';
        if (userName) userName.textContent = AppState.currentUser.name;
        
        // Show navigation links when authenticated
        navLinks.forEach(link => {
            link.style.display = 'list-item';
        });
        
        // Show/hide admin-only buttons and links
        if (btnCreateLayer) {
            btnCreateLayer.style.display = isAdmin() ? 'block' : 'none';
        }
        if (btnCreateDatabaseConnection) {
            btnCreateDatabaseConnection.style.display = isAdmin() ? 'block' : 'none';
        }
        if (navAdmin) {
            navAdmin.style.display = isAdmin() ? 'block' : 'none';
        }
    } else {
        // User is not authenticated - hide user info and navigation links, show login button
        if (navUser) navUser.style.display = 'none';
        if (navAuth) navAuth.style.display = 'block';
        if (navAdmin) navAdmin.style.display = 'none';
        if (btnCreateLayer) btnCreateLayer.style.display = 'none';
        if (btnCreateDatabaseConnection) btnCreateDatabaseConnection.style.display = 'none';
        
        // Hide navigation links when not authenticated
        navLinks.forEach(link => {
            link.style.display = 'none';
        });
    }
}

// Dashboard
async function loadDashboard() {
    try {
        const [layersRes, metadataRes, databasesRes] = await Promise.all([
            LayersAPI.getAll(),
            MetadataAPI.getAll(),
            DatabaseConnectionsAPI.getAll().catch(() => ({ data: [] }))
        ]);

        const totalLayers = layersRes.pagination?.total || layersRes.data?.length || 0;
        const totalMetadata = metadataRes.pagination?.total || metadataRes.data?.length || 0;
        const totalDatabases = databasesRes.data?.length || 0;

        // Update main stats
        animateNumber('statLayers', totalLayers);
        animateNumber('statMetadata', totalMetadata);
        animateNumber('statDatabases', totalDatabases);

        // Count public layers
        const publicLayers = (layersRes.data || []).filter(l => l.public).length;
        document.getElementById('statLayersTrend').innerHTML = 
            `<i class="fas fa-globe"></i> <span>${publicLayers}</span> públicas`;

        // Count published metadata
        const publishedMetadata = (metadataRes.data || []).filter(m => m.status === 'published').length;
        document.getElementById('statMetadataTrend').innerHTML = 
            `<i class="fas fa-check-circle"></i> <span>${publishedMetadata}</span> publicados`;

        // Count active database connections
        const activeDatabases = totalDatabases; // Could add connection status check
        document.getElementById('statDatabasesTrend').innerHTML = 
            `<i class="fas fa-plug"></i> <span>${activeDatabases}</span> activas`;

        // Count features
        let totalFeatures = 0;
        let featureCounts = [];
        if (layersRes.data && layersRes.data.length > 0) {
            const sampleLayers = layersRes.data.slice(0, 20);
            for (const layer of sampleLayers) {
                try {
                    const layerDetail = await LayersAPI.getById(layer.id);
                    if (layerDetail.data && layerDetail.data.features) {
                        const count = layerDetail.data.features.length;
                        totalFeatures += count;
                        featureCounts.push(count);
                    }
                } catch (err) {
                    // Skip layers that can't be loaded
                }
            }
        }
        
        const avgFeatures = featureCounts.length > 0 
            ? Math.round(featureCounts.reduce((a, b) => a + b, 0) / featureCounts.length)
            : 0;
        
        animateNumber('statFeatures', totalFeatures);
        document.getElementById('statFeaturesTrend').innerHTML = 
            `<i class="fas fa-info-circle"></i> <span>~${avgFeatures}</span> promedio por capa`;

        // Render layer types chart
        renderLayerTypesChart(layersRes.data || []);

        // Render recent layers
        renderRecentLayers(layersRes.data || []);

        // Check PostGIS status
        checkPostGISStatus();
    } catch (error) {
        console.error('Error loading dashboard:', error);
        UI.showToast('Error al cargar estadísticas', 'error');
    }
}

function animateNumber(elementId, targetValue) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startValue = parseInt(element.textContent) || 0;
    const duration = 1000;
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const currentValue = Math.floor(startValue + (targetValue - startValue) * progress);
        element.textContent = currentValue.toLocaleString();
        
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            element.textContent = targetValue.toLocaleString();
        }
    }
    
    requestAnimationFrame(update);
}

function renderLayerTypesChart(layers) {
    const container = document.getElementById('layerTypesChart');
    if (!container) return;

    const typeCounts = {};
    layers.forEach(layer => {
        typeCounts[layer.type] = (typeCounts[layer.type] || 0) + 1;
    });

    const types = Object.keys(typeCounts);
    if (types.length === 0) {
        container.innerHTML = '<p class="no-data">No hay capas disponibles</p>';
        return;
    }

    const total = layers.length;
    const typeIcons = {
        'vector': 'fa-vector-square',
        'raster': 'fa-image',
        'postgis': 'fa-database',
        'wms': 'fa-globe',
        'wfs': 'fa-network-wired'
    };

    const typeLabels = {
        'vector': 'Vector',
        'raster': 'Raster',
        'postgis': 'PostGIS',
        'wms': 'WMS',
        'wfs': 'WFS'
    };

    const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

    container.innerHTML = types.map((type, index) => {
        const count = typeCounts[type];
        const percentage = ((count / total) * 100).toFixed(1);
        const color = colors[index % colors.length];
        
        return `
            <div class="chart-item">
                <div class="chart-item-header">
                    <div class="chart-item-icon" style="background: ${color}20; color: ${color};">
                        <i class="fas ${typeIcons[type] || 'fa-layer-group'}"></i>
                    </div>
                    <div class="chart-item-info">
                        <strong>${typeLabels[type] || type}</strong>
                        <span>${count} capa${count !== 1 ? 's' : ''}</span>
                    </div>
                    <div class="chart-item-percentage">${percentage}%</div>
                </div>
                <div class="chart-bar">
                    <div class="chart-bar-fill" style="width: ${percentage}%; background: ${color};"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderRecentLayers(layers) {
    const container = document.getElementById('recentLayersList');
    if (!container) return;

    // Sort by updatedAt or createdAt (most recent first)
    const recentLayers = [...layers]
        .sort((a, b) => {
            const dateA = new Date(a.updatedAt || a.createdAt || 0);
            const dateB = new Date(b.updatedAt || b.createdAt || 0);
            return dateB - dateA;
        })
        .slice(0, 5);

    if (recentLayers.length === 0) {
        container.innerHTML = '<p class="no-data">No hay capas recientes</p>';
        return;
    }

    const typeIcons = {
        'vector': 'fa-vector-square',
        'raster': 'fa-image',
        'postgis': 'fa-database',
        'wms': 'fa-globe',
        'wfs': 'fa-network-wired'
    };

    container.innerHTML = recentLayers.map(layer => {
        const icon = typeIcons[layer.type] || 'fa-layer-group';
        const date = new Date(layer.updatedAt || layer.createdAt);
        const timeAgo = getTimeAgo(date);
        
        return `
            <div class="recent-item" onclick="viewLayer(${layer.id})">
                <div class="recent-item-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="recent-item-content">
                    <strong>${escapeHtml(layer.name)}</strong>
                    <span>${layer.type} • ${timeAgo}</span>
                </div>
                <div class="recent-item-action">
                    <i class="fas fa-chevron-right"></i>
                </div>
            </div>
        `;
    }).join('');
}

function getTimeAgo(date) {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Hace un momento';
    if (minutes < 60) return `Hace ${minutes} min`;
    if (hours < 24) return `Hace ${hours} h`;
    if (days < 7) return `Hace ${days} día${days !== 1 ? 's' : ''}`;
    return date.toLocaleDateString();
}

async function checkPostGISStatus() {
    const statusIndicator = document.getElementById('postgisStatus');
    const statusText = document.getElementById('postgisStatusText');
    
    if (!statusIndicator || !statusText) return;

    try {
        // Try to get a layer that uses PostGIS
        const layersRes = await LayersAPI.getAll();
        const postgisLayers = (layersRes.data || []).filter(l => l.type === 'postgis');
        
        if (postgisLayers.length > 0) {
            // Try to access one PostGIS layer to verify connection
            try {
                await LayersAPI.getById(postgisLayers[0].id);
                statusIndicator.className = 'status-indicator status-ok';
                statusText.textContent = 'Disponible';
            } catch (err) {
                statusIndicator.className = 'status-indicator status-warning';
                statusText.textContent = 'Error de conexión';
            }
        } else {
            statusIndicator.className = 'status-indicator status-info';
            statusText.textContent = 'No configurado';
        }
    } catch (error) {
        statusIndicator.className = 'status-indicator status-warning';
        statusText.textContent = 'No disponible';
    }
}

// Layers Management
function initLayers() {
    const btnCreateLayer = document.getElementById('btnCreateLayer');
    if (btnCreateLayer) {
        btnCreateLayer.addEventListener('click', () => {
            openLayerModal();
        });
    }

    const layerForm = document.getElementById('layerForm');
    if (layerForm) {
        layerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveLayer();
        });
    }

    const btnCancelLayer = document.getElementById('btnCancelLayer');
    if (btnCancelLayer) {
        btnCancelLayer.addEventListener('click', () => {
            UI.hideModal();
            resetLayerForm();
        });
    }

    const searchLayers = document.getElementById('searchLayers');
    if (searchLayers) {
        searchLayers.addEventListener('input', (e) => {
            filterLayers(e.target.value);
        });
    }
    
    // Listen to layer type changes
    const layerTypeSelect = document.getElementById('layerType');
    if (layerTypeSelect) {
        layerTypeSelect.addEventListener('change', updateLayerFormFields);
    }
    
    // Show file name when selected and load content to textarea
    const layerFileInput = document.getElementById('layerFile');
    const geoJsonTextarea = document.getElementById('layerGeoJsonData');
    
    if (layerFileInput) {
        layerFileInput.addEventListener('change', async (e) => {
            updateFileInfo();
                
            // If single file and it's JSON/GeoJSON, load to textarea
            if (e.target.files && e.target.files.length === 1) {
                const file = e.target.files[0];
                if (file.type === 'application/json' || file.name.endsWith('.geojson') || file.name.endsWith('.json')) {
                    try {
                        const text = await file.text();
                        const jsonData = JSON.parse(text);
                        geoJsonTextarea.value = JSON.stringify(jsonData, null, 2);
                    } catch (error) {
                        console.error('Error reading file:', error);
                        geoJsonTextarea.value = '';
                    }
                } else {
                    geoJsonTextarea.value = '';
                }
            } else {
                // Multiple files (likely shapefile), clear textarea
                geoJsonTextarea.value = '';
            }
        });
    }
    
    // Function to update file info display
    function updateFileInfo() {
        const fileInfo = document.getElementById('fileInfo');
        const fileInput = document.getElementById('layerFile');
        
        if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
                fileInfo.textContent = '';
            return;
        }
        
        const files = Array.from(fileInput.files);
        
        // Check if it's a shapefile (has .shp, .shx, .dbf)
        const hasShp = files.some(f => f.name.toLowerCase().endsWith('.shp'));
        const hasShx = files.some(f => f.name.toLowerCase().endsWith('.shx'));
        const hasDbf = files.some(f => f.name.toLowerCase().endsWith('.dbf'));
        
        if (hasShp || hasShx || hasDbf) {
            // It's a shapefile
            const requiredFiles = [];
            const optionalFiles = [];
            
            files.forEach(file => {
                const ext = file.name.toLowerCase().split('.').pop();
                if (['shp', 'shx', 'dbf'].includes(ext)) {
                    requiredFiles.push(file.name);
                } else if (['prj', 'cpg', 'sbn', 'sbx'].includes(ext)) {
                    optionalFiles.push(file.name);
                }
            });
            
            let info = '<strong>Shapefile detectado:</strong><br>';
            info += `Archivos requeridos: ${requiredFiles.length > 0 ? requiredFiles.join(', ') : 'Faltan archivos'}<br>`;
            if (optionalFiles.length > 0) {
                info += `Archivos opcionales: ${optionalFiles.join(', ')}<br>`;
            }
            
            // Check if all required files are present
            if (!hasShp || !hasShx || !hasDbf) {
                info += '<span style="color: #ef4444;">⚠️ Faltan archivos requeridos (.shp, .shx, .dbf)</span>';
            } else {
                info += '<span style="color: #10b981;">✓ Todos los archivos requeridos presentes</span>';
            }
            
            fileInfo.innerHTML = info;
        } else if (files.length === 1) {
            // Single file
            const file = files[0];
            const ext = file.name.toLowerCase().split('.').pop();
            const layerType = document.getElementById('layerType').value;
            
            // Check if it's a raster file
            const rasterExts = ['tif', 'tiff', 'geotiff', 'jpg', 'jpeg', 'jp2', 'j2k', 'png', 'gif', 'bmp', 'nc', 'hdf', 'h5', 'img', 'dat', 'bil', 'bsq', 'bip', 'dem', 'ecw', 'ers', 'grd', 'hdr', 'vrt'];
            if (layerType === 'raster' && rasterExts.includes(ext)) {
                const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
                fileInfo.innerHTML = `
                    <strong>Archivo raster detectado:</strong><br>
                    ${file.name}<br>
                    Tamaño: ${fileSizeMB} MB<br>
                    Formato: ${getRasterFormatName(ext)}
                `;
            } else {
                fileInfo.textContent = `Archivo seleccionado: ${file.name}`;
            }
        } else {
            // Multiple files but not shapefile
            fileInfo.textContent = `${files.length} archivos seleccionados: ${files.map(f => f.name).join(', ')}`;
        }
    }
    
    // Clear file input when textarea is edited manually
    if (geoJsonTextarea) {
        geoJsonTextarea.addEventListener('input', () => {
            if (geoJsonTextarea.value.trim().length > 0 && layerFileInput.files.length > 0) {
                // User is editing manually, suggest clearing file
                const fileInfo = document.getElementById('fileInfo');
                fileInfo.textContent = 'Nota: Estás editando manualmente. El archivo será ignorado si guardas.';
            }
        });
    }

    const btnCloseLayerViewer = document.getElementById('btnCloseLayerViewer');
    if (btnCloseLayerViewer) {
        btnCloseLayerViewer.addEventListener('click', () => {
            navigateToPage('layers');
            // Clean up map
            if (layerMapInstance) {
                layerMapInstance.remove();
                layerMapInstance = null;
            }
            layerFeatures = [];
        });
    }

    const btnViewLayerMetadata = document.getElementById('btnViewLayerMetadata');
    if (btnViewLayerMetadata) {
        btnViewLayerMetadata.addEventListener('click', () => {
            if (AppState.currentLayer) {
                manageLayerMetadata(AppState.currentLayer.id);
            }
        });
    }
}

async function loadLayers() {
    try {
        const response = await LayersAPI.getAll();
        AppState.layers = response.data || [];
        renderLayers(AppState.layers);
    } catch (error) {
        UI.showToast('Error al cargar capas', 'error');
    }
}

function renderLayers(layers) {
    const container = document.getElementById('layersList');
    if (!container) return;

    if (layers.length === 0) {
        container.innerHTML = '<p>No hay capas disponibles</p>';
        return;
    }

    container.innerHTML = layers.map(layer => {
        const typeIcon = {
            'vector': '<i class="fas fa-vector-square"></i>',
            'raster': '<i class="fas fa-image"></i>',
            'postgis': '<i class="fas fa-database"></i>',
            'wms': '<i class="fas fa-globe"></i>',
            'wfs': '<i class="fas fa-network-wired"></i>'
        }[layer.type] || '<i class="fas fa-layer-group"></i>';
        
        const publicBadge = layer.public 
            ? '<span class="status-badge published" style="margin-left: 0.5rem;"><i class="fas fa-globe"></i> Pública</span>'
            : '<span class="status-badge draft" style="margin-left: 0.5rem;"><i class="fas fa-lock"></i> Privada</span>';
        
        const adminButtons = isAdmin() ? `
                <button class="btn btn-secondary" onclick="editLayer(${layer.id})"><i class="fas fa-edit"></i> Editar</button>
                <button class="btn ${layer.public ? 'btn-warning' : 'btn-success'}" onclick="toggleLayerPublic(${layer.id}, ${!layer.public})">
                    <i class="fas ${layer.public ? 'fa-eye-slash' : 'fa-eye'}"></i> ${layer.public ? 'Despublicar' : 'Publicar'}
                </button>
                <button class="btn btn-danger" onclick="deleteLayer(${layer.id})"><i class="fas fa-trash"></i> Eliminar</button>
                <button class="btn btn-info" onclick="manageLayerMetadata(${layer.id})"><i class="fas fa-file-alt"></i> Metadatos</button>
                <button class="btn btn-success" onclick="manageVectorTiles(${layer.id})"><i class="fas fa-th"></i> Vector Tiles</button>
            ` : '';
        
        return `
        <div class="item-card">
            <h3>${typeIcon} ${escapeHtml(layer.name)} ${publicBadge}</h3>
            <p>${escapeHtml(layer.description || 'Sin descripción')}</p>
            <p><small><i class="fas fa-tag"></i> Tipo: ${layer.type} | <i class="fas fa-shapes"></i> Geometría: ${layer.geometryType || 'N/A'}</small></p>
            <div class="item-card-actions">
                <button class="btn btn-primary" onclick="viewLayer(${layer.id})"><i class="fas fa-eye"></i> Ver</button>
                ${adminButtons}
            </div>
        </div>
    `;
    }).join('');
}

async function openLayerModal(layer = null) {
    // Only admin can open layer modal for create/edit
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden crear o editar capas', 'error');
        return;
    }
    
    // Ensure any open modals are closed first
    UI.hideModal();
    
    // Small delay to ensure modal is properly closed
    await new Promise(resolve => setTimeout(resolve, 50));
    
    const modal = document.getElementById('layerModal');
    const title = document.getElementById('modalTitle');
    
    if (!modal || !title) {
        console.error('Layer modal elements not found');
        return;
    }
    
    if (layer) {
        title.textContent = 'Editar Capa';
        document.getElementById('layerId').value = layer.id;
        document.getElementById('layerName').value = layer.name;
        document.getElementById('layerDescription').value = layer.description || '';
        document.getElementById('layerType').value = layer.type;
        document.getElementById('layerGeometryType').value = layer.geometryType || 'Mixed';
        document.getElementById('layerCrs').value = layer.crs || 'EPSG:4326';
        document.getElementById('layerPublic').checked = layer.public;
        
        // Set service URL fields for WMS/WFS
        if (layer.serviceUrl) {
            document.getElementById('layerServiceUrl').value = layer.serviceUrl;
        }
        if (layer.serviceLayerName) {
            document.getElementById('layerServiceLayerName').value = layer.serviceLayerName;
        }
        
        // Set PostGIS fields
        if (layer.type === 'postgis') {
            if (layer.databaseConnectionId) {
                document.getElementById('layerDatabaseConnection').value = layer.databaseConnectionId;
                await loadTablesForConnection();
            }
            if (layer.databaseTable) {
                document.getElementById('layerDatabaseTable').value = layer.databaseTable;
                updateGeometryColumns();
            }
            if (layer.databaseSchema) {
                document.getElementById('layerDatabaseSchema').value = layer.databaseSchema;
            }
            if (layer.databaseWhere) {
                document.getElementById('layerDatabaseWhere').value = layer.databaseWhere;
            }
        }
        
        // Show file info if exists
        if (layer.fileName) {
            const fileInfo = document.getElementById('fileInfo');
            fileInfo.textContent = `Archivo actual: ${layer.fileName}`;
        }
        
        // Load features as GeoJSON if available
        const geoJsonTextarea = document.getElementById('layerGeoJsonData');
        if (layer.features && layer.features.length > 0) {
            const geoJsonData = {
                type: 'FeatureCollection',
                features: layer.features
            };
            geoJsonTextarea.value = JSON.stringify(geoJsonData, null, 2);
        } else if (layer.filePath && (layer.fileType === '.geojson' || layer.fileType === '.json')) {
            // Try to load from file
            try {
                const response = await fetch(layer.filePath);
                const fileContent = await response.text();
                const geoJson = JSON.parse(fileContent);
                geoJsonTextarea.value = JSON.stringify(geoJson, null, 2);
            } catch (error) {
                console.error('Error loading GeoJSON from file:', error);
                geoJsonTextarea.value = '';
            }
        } else {
            geoJsonTextarea.value = '';
        }
    } else {
        title.textContent = 'Nueva Capa';
        resetLayerForm();
    }
    
    // Update form visibility based on type
    updateLayerFormFields();
    
    UI.showModal('layerModal');
}

function getRasterFormatName(ext) {
    const formatMap = {
        'tif': 'GeoTIFF',
        'tiff': 'GeoTIFF',
        'geotiff': 'GeoTIFF',
        'jpg': 'JPEG',
        'jpeg': 'JPEG',
        'jp2': 'JPEG2000',
        'j2k': 'JPEG2000',
        'png': 'PNG',
        'gif': 'GIF',
        'bmp': 'BMP',
        'nc': 'NetCDF',
        'hdf': 'HDF',
        'h5': 'HDF5',
        'img': 'ERDAS Imagine',
        'dat': 'ENVI',
        'bil': 'Band Interleaved by Line',
        'bsq': 'Band Sequential',
        'bip': 'Band Interleaved by Pixel',
        'dem': 'Digital Elevation Model',
        'ecw': 'ECW',
        'ers': 'ERDAS',
        'grd': 'GMT Grid',
        'hdr': 'ENVI Header',
        'vrt': 'GDAL Virtual Dataset'
    };
    return formatMap[ext.toLowerCase()] || 'Raster';
}

function updateLayerFormFields() {
    const layerType = document.getElementById('layerType').value;
    const fileUploadGroup = document.getElementById('fileUploadGroup');
    const serviceUrlGroup = document.getElementById('serviceUrlGroup');
    const serviceLayerNameGroup = document.getElementById('serviceLayerNameGroup');
    const geometryTypeGroup = document.getElementById('geometryTypeGroup');
    const postgisGroup = document.getElementById('postgisGroup');
    const postgisTableGroup = document.getElementById('postgisTableGroup');
    const postgisGeometryGroup = document.getElementById('postgisGeometryGroup');
    const postgisSchemaGroup = document.getElementById('postgisSchemaGroup');
    const postgisWhereGroup = document.getElementById('postgisWhereGroup');
    const layerFile = document.getElementById('layerFile');
    const layerFileLabel = document.getElementById('layerFileLabel');
    const layerFileHelp = document.getElementById('layerFileHelp');
    const geoJsonInputSection = document.getElementById('geoJsonInputSection');
    
    // Show/hide fields based on type
    if (layerType === 'vector' || layerType === 'raster') {
        fileUploadGroup.style.display = 'block';
        serviceUrlGroup.style.display = 'none';
        serviceLayerNameGroup.style.display = 'none';
        postgisGroup.style.display = 'none';
        postgisTableGroup.style.display = 'none';
        postgisGeometryGroup.style.display = 'none';
        postgisSchemaGroup.style.display = 'none';
        postgisWhereGroup.style.display = 'none';
        geometryTypeGroup.style.display = 'block';
        
        // Update file input based on type
        if (layerType === 'raster') {
            // Raster formats supported by GDAL
            layerFile.accept = '.tif,.tiff,.geotiff,.jpg,.jpeg,.jp2,.j2k,.png,.gif,.bmp,.nc,.hdf,.h5,.img,.dat,.bil,.bsq,.bip,.dem,.dt0,.dt1,.dt2,.ecw,.ers,.grd,.hdr,.mpr,.mpl,.n1,.pix,.png,.raw,.rst,.tif,.tiff,.vrt,.xpm';
            layerFileLabel.textContent = 'Archivo Raster (GDAL)';
            layerFileHelp.innerHTML = `
                <strong>Formatos raster soportados (GDAL):</strong><br>
                • <strong>GeoTIFF:</strong> .tif, .tiff, .geotiff<br>
                • <strong>JPEG/JPEG2000:</strong> .jpg, .jpeg, .jp2, .j2k<br>
                • <strong>Imágenes:</strong> .png, .gif, .bmp<br>
                • <strong>NetCDF/HDF:</strong> .nc, .hdf, .h5<br>
                • <strong>ERDAS Imagine:</strong> .img<br>
                • <strong>ENVI:</strong> .dat, .hdr<br>
                • <strong>Otros:</strong> .bil, .bsq, .bip, .dem, .ecw, .ers, .grd, .vrt, etc.
            `;
            geoJsonInputSection.style.display = 'none';
        } else {
            // Vector formats
            layerFile.accept = '.geojson,.json,.kml,.kmz,.shp,.dbf,.shx,.prj,.gpkg,.gpx,.csv';
            layerFileLabel.textContent = 'Archivo (GeoJSON, KML, Shapefile, etc.)';
            layerFileHelp.innerHTML = `
                Formatos permitidos: GeoJSON, KML, Shapefile, GPKG, GPX, CSV<br>
                <strong>Para Shapefiles:</strong> Selecciona todos los archivos necesarios (.shp, .shx, .dbf y opcionalmente .prj, .cpg, .sbn, .sbx)
            `;
            geoJsonInputSection.style.display = 'block';
        }
    } else if (layerType === 'postgis') {
        fileUploadGroup.style.display = 'none';
        serviceUrlGroup.style.display = 'none';
        serviceLayerNameGroup.style.display = 'none';
        postgisGroup.style.display = 'block';
        postgisTableGroup.style.display = 'block';
        postgisGeometryGroup.style.display = 'block';
        postgisSchemaGroup.style.display = 'block';
        postgisWhereGroup.style.display = 'block';
        geometryTypeGroup.style.display = 'block';
        // Load connections
        loadDatabaseConnections();
    } else if (layerType === 'wms' || layerType === 'wfs') {
        fileUploadGroup.style.display = 'none';
        serviceUrlGroup.style.display = 'block';
        serviceLayerNameGroup.style.display = 'block';
        postgisGroup.style.display = 'none';
        postgisTableGroup.style.display = 'none';
        postgisGeometryGroup.style.display = 'none';
        postgisSchemaGroup.style.display = 'none';
        postgisWhereGroup.style.display = 'none';
        geometryTypeGroup.style.display = 'none';
    } else {
        fileUploadGroup.style.display = 'none';
        serviceUrlGroup.style.display = 'none';
        serviceLayerNameGroup.style.display = 'none';
        postgisGroup.style.display = 'none';
        postgisTableGroup.style.display = 'none';
        postgisGeometryGroup.style.display = 'none';
        postgisSchemaGroup.style.display = 'none';
        postgisWhereGroup.style.display = 'none';
        geometryTypeGroup.style.display = 'block';
    }
}

function resetLayerForm() {
    document.getElementById('layerForm').reset();
    document.getElementById('layerId').value = '';
    document.getElementById('fileInfo').textContent = '';
    document.getElementById('layerGeoJsonData').value = '';
    updateLayerFormFields();
}

async function saveLayer() {
    const id = document.getElementById('layerId').value;
    const layerType = document.getElementById('layerType').value;
    const fileInput = document.getElementById('layerFile');
    const geoJsonTextarea = document.getElementById('layerGeoJsonData');
    const hasFile = fileInput && fileInput.files && fileInput.files.length > 0;
    const hasGeoJsonText = geoJsonTextarea && geoJsonTextarea.value.trim().length > 0;
    
    // Validate GeoJSON if provided in textarea
    let geoJsonData = null;
    if (hasGeoJsonText && !hasFile) {
        try {
            geoJsonData = JSON.parse(geoJsonTextarea.value.trim());
            // Validate it's a valid GeoJSON structure
            if (geoJsonData.type !== 'FeatureCollection' && geoJsonData.type !== 'Feature') {
                throw new Error('El GeoJSON debe ser un FeatureCollection o Feature');
            }
        } catch (error) {
            UI.showToast('Error en el formato GeoJSON: ' + error.message, 'error');
            return;
        }
    }
    
    // Create FormData if file is being uploaded, otherwise use JSON
    let formData;
    let isFormData = false;
    
    if (hasFile && (layerType === 'vector' || layerType === 'raster')) {
        formData = new FormData();
        isFormData = true;
        
        // Check if it's a shapefile (multiple files with .shp, .shx, .dbf)
        const files = Array.from(fileInput.files);
        const hasShp = files.some(f => f.name.toLowerCase().endsWith('.shp'));
        const hasShx = files.some(f => f.name.toLowerCase().endsWith('.shx'));
        const hasDbf = files.some(f => f.name.toLowerCase().endsWith('.dbf'));
        
        if (hasShp && hasShx && hasDbf && files.length > 1) {
            // It's a shapefile - append files with correct field names
            files.forEach(file => {
                const ext = file.name.toLowerCase().split('.').pop();
                const fieldName = ['shp', 'shx', 'dbf', 'prj', 'cpg', 'sbn', 'sbx'].includes(ext) ? ext : 'file';
                formData.append(fieldName, file);
            });
        } else {
            // Single file or not a shapefile
        formData.append('file', fileInput.files[0]);
        }
    } else if (geoJsonData && (layerType === 'vector' || layerType === 'raster')) {
        // Create a Blob from GeoJSON text and append as file
        const blob = new Blob([JSON.stringify(geoJsonData, null, 2)], { type: 'application/json' });
        const file = new File([blob], 'data.geojson', { type: 'application/json' });
        formData = new FormData();
        isFormData = true;
        formData.append('file', file);
    } else {
        formData = {};
    }
    
    // Add common fields
    const commonFields = {
        name: document.getElementById('layerName').value,
        description: document.getElementById('layerDescription').value,
        type: layerType,
        crs: document.getElementById('layerCrs').value,
        public: document.getElementById('layerPublic').checked
    };
    
    // Add type-specific fields
    if (layerType === 'vector' || layerType === 'raster') {
        commonFields.geometryType = document.getElementById('layerGeometryType').value;
    } else if (layerType === 'postgis') {
        const databaseConnectionId = document.getElementById('layerDatabaseConnection').value;
        const databaseTable = document.getElementById('layerDatabaseTable').value;
        const databaseGeometryColumn = document.getElementById('layerDatabaseGeometryColumn').value;
        const databaseSchema = document.getElementById('layerDatabaseSchema').value;
        const databaseWhere = document.getElementById('layerDatabaseWhere').value;
        
        if (!databaseConnectionId || !databaseTable || !databaseGeometryColumn) {
            UI.showToast('Debes seleccionar una conexión, tabla y columna de geometría para PostGIS', 'error');
            return;
        }
        
        commonFields.databaseConnectionId = parseInt(databaseConnectionId);
        commonFields.databaseTable = databaseTable;
        commonFields.databaseGeometryColumn = databaseGeometryColumn;
        commonFields.databaseSchema = databaseSchema || 'public';
        if (databaseWhere && databaseWhere.trim() !== '1=1' && databaseWhere.trim() !== '') {
            commonFields.databaseWhere = databaseWhere.trim();
        }
        commonFields.geometryType = document.getElementById('layerGeometryType').value;
    } else if (layerType === 'wms' || layerType === 'wfs') {
        const serviceUrl = document.getElementById('layerServiceUrl').value;
        const serviceLayerName = document.getElementById('layerServiceLayerName').value;
        
        if (!serviceUrl) {
            UI.showToast('La URL del servicio es requerida para WMS/WFS', 'error');
            return;
        }
        
        commonFields.serviceUrl = serviceUrl;
        if (serviceLayerName) {
            commonFields.serviceLayerName = serviceLayerName;
        }
    }
    
    // Append to FormData or assign to object
    if (isFormData) {
        Object.keys(commonFields).forEach(key => {
            formData.append(key, commonFields[key]);
        });
    } else {
        Object.assign(formData, commonFields);
    }

    try {
        if (id) {
            await LayersAPI.update(id, formData, isFormData);
            UI.showToast('Capa actualizada correctamente', 'success');
        } else {
            await LayersAPI.create(formData, isFormData);
            UI.showToast('Capa creada correctamente', 'success');
        }
        UI.hideModal();
        resetLayerForm();
        loadLayers();
    } catch (error) {
        UI.showToast(error.message || 'Error al guardar capa', 'error');
    }
}

async function editLayer(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden editar capas', 'error');
        return;
    }
    
    try {
        const response = await LayersAPI.getById(id);
        await openLayerModal(response.data);
    } catch (error) {
        UI.showToast('Error al cargar capa', 'error');
    }
}

async function deleteLayer(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden eliminar capas', 'error');
        return;
    }
    
    if (!confirm('¿Estás seguro de eliminar esta capa?')) return;

    try {
        await LayersAPI.delete(id);
        UI.showToast('Capa eliminada correctamente', 'success');
        loadLayers();
    } catch (error) {
        UI.showToast(error.message || 'Error al eliminar capa', 'error');
    }
}

async function toggleLayerPublic(id, isPublic) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden publicar/despublicar capas', 'error');
        return;
    }
    
    try {
        await LayersAPI.update(id, { public: isPublic }, false);
        UI.showToast(isPublic ? 'Capa publicada correctamente' : 'Capa despublicada correctamente', 'success');
        loadLayers();
    } catch (error) {
        UI.showToast(error.message || 'Error al cambiar estado de publicación', 'error');
    }
}

async function viewLayer(id) {
    try {
        const response = await LayersAPI.getById(id);
        const layer = response.data;
        AppState.currentLayer = layer;
        
        // Show layer viewer page
        navigateToPage('layer-viewer');
        displayLayerData(layer);
    } catch (error) {
        UI.showToast('Error al cargar capa', 'error');
    }
}

function displayLayerData(layer) {
    // Set layer info
    document.getElementById('layerViewerTitle').textContent = `Visualizar: ${layer.name}`;
    document.getElementById('layerViewerName').textContent = layer.name;
    document.getElementById('layerViewerDescription').textContent = layer.description || 'Sin descripción';
    document.getElementById('layerViewerType').textContent = layer.type;
    document.getElementById('layerViewerGeometry').textContent = layer.geometryType || 'N/A';
    document.getElementById('layerViewerCrs').textContent = layer.crs || 'EPSG:4326';
    
    // Display features count (for vector layers) or raster info
    if (layer.type === 'raster') {
        const rasterInfo = layer.metadata?.rasterInfo || {};
        const rasterInfoText = rasterInfo.width && rasterInfo.height 
            ? `${rasterInfo.width} x ${rasterInfo.height} px`
            : 'N/A';
        document.getElementById('layerViewerFeatureCount').textContent = rasterInfoText;
        document.getElementById('layerViewerGeometry').textContent = rasterInfo.format || 'Raster';
    } else {
        const featureCount = layer.features ? layer.features.length : 0;
        document.getElementById('layerViewerFeatureCount').textContent = featureCount;
        document.getElementById('layerViewerGeometry').textContent = layer.geometryType || 'N/A';
    }
    
    // Display features list
    displayFeaturesList(layer.features || []);
    
    // Display map
    displayLayerMap(layer);
}

function displayFeaturesList(features) {
    const container = document.getElementById('featuresList');
    if (!container) return;
    
    if (features.length === 0) {
        container.innerHTML = '<p class="no-features">No hay features en esta capa</p>';
        return;
    }
    
    container.innerHTML = features.map((feature, index) => {
        const props = feature.properties || {};
        const propsHtml = Object.keys(props).map(key => 
            `<div class="feature-prop"><strong>${escapeHtml(key)}:</strong> ${escapeHtml(String(props[key]))}</div>`
        ).join('');
        
        return `
            <div class="feature-item" onclick="highlightFeature(${index})">
                <div class="feature-header">
                    <strong>Feature #${index + 1}</strong>
                    <span class="feature-type">${feature.geometry?.type || 'N/A'}</span>
                </div>
                <div class="feature-properties">
                    ${propsHtml || '<em>Sin propiedades</em>'}
                </div>
            </div>
        `;
    }).join('');
}

let layerMapInstance = null;
let layerFeatures = [];

function displayLayerMap(layer) {
    const container = document.getElementById('layerMapContainer');
    if (!container) return;
    
    // Clear previous map
    if (layerMapInstance) {
        layerMapInstance.remove();
        layerMapInstance = null;
    }
    
    // Store features for highlighting
    layerFeatures = layer.features || [];
    
    // Initialize map
    let center = [0, 0];
    let zoom = 2;
    
    // Try to get center from bounds or features
    if (layer.bounds && layer.bounds.coordinates) {
        const coords = layer.bounds.coordinates[0];
        const lons = coords.map(c => c[0]);
        const lats = coords.map(c => c[1]);
        center = [
            (Math.min(...lats) + Math.max(...lats)) / 2,
            (Math.min(...lons) + Math.max(...lons)) / 2
        ];
        zoom = 5;
    } else if (layerFeatures.length > 0) {
        // Calculate bounds from features
        let minLon = Infinity, minLat = Infinity;
        let maxLon = -Infinity, maxLat = -Infinity;
        
        layerFeatures.forEach(feature => {
            if (feature.geometry && feature.geometry.coordinates) {
                extractBoundsFromCoords(feature.geometry.coordinates, (lon, lat) => {
                    minLon = Math.min(minLon, lon);
                    minLat = Math.min(minLat, lat);
                    maxLon = Math.max(maxLon, lon);
                    maxLat = Math.max(maxLat, lat);
                });
            }
        });
        
        if (minLon !== Infinity) {
            center = [(minLat + maxLat) / 2, (minLon + maxLon) / 2];
            zoom = 6;
        }
    }
    
    // Create map
    layerMapInstance = L.map('layerMapContainer').setView(center, zoom);
    
    // Add base layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(layerMapInstance);
    
    // Handle raster layers
    if (layer.type === 'raster' && layer.filePath) {
        // Build image URL
        const imageUrl = layer.filePath.startsWith('http') 
            ? layer.filePath 
            : `${window.location.origin}${layer.filePath}`;
        
        // Get raster bounds from metadata or layer bounds
        let imageBounds = null;
        
        // Try to get bounds from layer.bounds first
        if (layer.bounds && layer.bounds.coordinates) {
            try {
                // Extract bounds from layer.bounds (Polygon format: [[[lng, lat], ...]])
                const coords = layer.bounds.coordinates[0];
                if (coords && coords.length >= 4) {
                    const lons = coords.map(c => c[0]).filter(c => c != null);
                    const lats = coords.map(c => c[1]).filter(c => c != null);
                    
                    if (lons.length > 0 && lats.length > 0) {
                        // Leaflet expects bounds as [[south, west], [north, east]]
                        imageBounds = [
                            [Math.min(...lats), Math.min(...lons)], // Southwest
                            [Math.max(...lats), Math.max(...lons)]  // Northeast
                        ];
                    }
                }
            } catch (error) {
                console.warn('Error parsing layer.bounds:', error);
            }
        }
        
        // If no bounds from layer.bounds, try metadata.rasterInfo.bounds
        if (!imageBounds && layer.metadata && layer.metadata.rasterInfo && layer.metadata.rasterInfo.bounds) {
            try {
                const coords = layer.metadata.rasterInfo.bounds.coordinates[0];
                if (coords && coords.length >= 4) {
                    const lons = coords.map(c => c[0]).filter(c => c != null);
                    const lats = coords.map(c => c[1]).filter(c => c != null);
                    
                    if (lons.length > 0 && lats.length > 0) {
                        imageBounds = [
                            [Math.min(...lats), Math.min(...lons)],
                            [Math.max(...lats), Math.max(...lons)]
                        ];
                    }
                }
            } catch (error) {
                console.warn('Error parsing rasterInfo.bounds:', error);
            }
        }
        
        // Add raster image overlay
        if (imageBounds && imageBounds[0] && imageBounds[1]) {
            try {
                const imageOverlay = L.imageOverlay(imageUrl, imageBounds, {
                    opacity: layer.opacity || 1.0,
                    interactive: true
                }).addTo(layerMapInstance);
                
                // Fit map to image bounds
                layerMapInstance.fitBounds(imageBounds, { padding: [20, 20] });
                
                // Add popup with raster info
                const rasterInfo = layer.metadata?.rasterInfo || {};
                imageOverlay.bindPopup(`
                    <strong>${layer.name || 'Capa Raster'}</strong><br>
                    Tipo: ${layer.type}<br>
                    ${rasterInfo.format ? `Formato: ${rasterInfo.format}<br>` : ''}
                    ${rasterInfo.width && rasterInfo.height ? 
                        `Dimensiones: ${rasterInfo.width} x ${rasterInfo.height} px<br>` : ''}
                    ${rasterInfo.fileSizeMB ? 
                        `Tamaño: ${rasterInfo.fileSizeMB} MB<br>` : ''}
                    ${rasterInfo.crs || layer.crs ? 
                        `CRS: ${rasterInfo.crs || layer.crs}<br>` : ''}
                    ${layer.description ? `Descripción: ${layer.description}` : ''}
                `);
                
                console.log('Raster layer added successfully:', {
                    url: imageUrl,
                    bounds: imageBounds,
                    rasterInfo: rasterInfo
                });
            } catch (error) {
                console.error('Error adding raster overlay:', error);
                UI.showToast('Error al mostrar la capa raster: ' + error.message, 'error');
            }
        } else {
            // If no bounds available, show warning and try to load image anyway
            console.warn('Raster layer has no bounds information:', layer);
            UI.showToast('La capa raster no tiene información de georreferenciación. Intentando cargar sin bounds.', 'warning');
            
            // Try to load image and use default bounds
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = function() {
                // Use a default view - this won't be georeferenced but at least shows the image
                const defaultBounds = [
                    [0, 0],  // Southwest
                    [1, 1]   // Northeast (very small area, will need manual adjustment)
                ];
                try {
                    const imageOverlay = L.imageOverlay(imageUrl, defaultBounds, {
                        opacity: layer.opacity || 1.0,
                        interactive: true
                    }).addTo(layerMapInstance);
                    
                    UI.showToast('Imagen cargada pero sin georreferenciación. Ajusta manualmente los bounds si es necesario.', 'warning');
                } catch (error) {
                    console.error('Error adding raster overlay with default bounds:', error);
                    UI.showToast('Error al cargar la imagen raster', 'error');
                }
            };
            img.onerror = function() {
                console.error('Error loading raster image:', imageUrl);
                UI.showToast('Error al cargar la imagen raster. Verifica que el archivo sea accesible.', 'error');
            };
            img.src = imageUrl;
        }
    }
    // Handle vector layers
    else if (layerFeatures.length > 0) {
        const geoJsonLayer = L.geoJSON(layerFeatures, {
            style: (feature) => {
                return {
                    color: layer.style?.color || '#3388ff',
                    fillColor: layer.style?.fillColor || '#3388ff',
                    fillOpacity: layer.opacity || 0.5,
                    weight: layer.style?.weight || 2,
                    radius: layer.style?.radius || 8
                };
            },
            pointToLayer: (feature, latlng) => {
                return L.circleMarker(latlng, {
                    radius: layer.style?.radius || 8,
                    fillColor: layer.style?.fillColor || '#3388ff',
                    color: layer.style?.color || '#3388ff',
                    weight: 2,
                    opacity: 1,
                    fillOpacity: layer.opacity || 0.5
                });
            },
            onEachFeature: (feature, layer) => {
                // Add popup with properties
                const props = feature.properties || {};
                const propsText = Object.keys(props).map(key => 
                    `${key}: ${props[key]}`
                ).join('<br>');
                
                layer.bindPopup(`
                    <strong>Feature</strong><br>
                    Tipo: ${feature.geometry?.type || 'N/A'}<br>
                    ${propsText || 'Sin propiedades'}
                `);
                
                // Add click handler
                layer.on('click', () => {
                    const index = layerFeatures.findIndex(f => 
                        JSON.stringify(f) === JSON.stringify(feature)
                    );
                    if (index !== -1) {
                        highlightFeature(index);
                    }
                });
            }
        }).addTo(layerMapInstance);
        
        // Fit map to features bounds
        if (geoJsonLayer.getBounds().isValid()) {
            layerMapInstance.fitBounds(geoJsonLayer.getBounds(), { padding: [20, 20] });
        }
    } else if (layer.type === 'raster') {
        // Raster layer but no file path or bounds
        UI.showToast('La capa raster no tiene archivo asociado o información de georreferenciación', 'warning');
    }
}

function extractBoundsFromCoords(coords, callback) {
    if (Array.isArray(coords[0])) {
        coords.forEach(coord => extractBoundsFromCoords(coord, callback));
    } else {
        callback(coords[0], coords[1]);
    }
}

function highlightFeature(index) {
    // Scroll to feature in list
    const featureItems = document.querySelectorAll('.feature-item');
    if (featureItems[index]) {
        featureItems[index].scrollIntoView({ behavior: 'smooth', block: 'center' });
        featureItems[index].classList.add('highlighted');
        setTimeout(() => {
            featureItems[index].classList.remove('highlighted');
        }, 2000);
    }
    
    // Highlight on map if possible
    if (layerMapInstance && layerFeatures[index]) {
        const feature = layerFeatures[index];
        if (feature.geometry && feature.geometry.coordinates) {
            let latlng;
            if (feature.geometry.type === 'Point') {
                latlng = [feature.geometry.coordinates[1], feature.geometry.coordinates[0]];
                layerMapInstance.setView(latlng, Math.max(layerMapInstance.getZoom(), 10));
            } else {
                // For other geometry types, try to get center
                const geoJsonLayer = L.geoJSON([feature]);
                if (geoJsonLayer.getBounds().isValid()) {
                    layerMapInstance.fitBounds(geoJsonLayer.getBounds(), { padding: [50, 50] });
                }
            }
        }
    }
}

function filterLayers(searchTerm) {
    const filtered = AppState.layers.filter(layer =>
        layer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (layer.description && layer.description.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    renderLayers(filtered);
}

// Vector Tiles Management
function initVectorTiles() {
    const vectorTilesForm = document.getElementById('vectorTilesForm');
    if (vectorTilesForm) {
        vectorTilesForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveVectorTilesConfig();
        });
    }

    const btnCancelVectorTiles = document.getElementById('btnCancelVectorTiles');
    if (btnCancelVectorTiles) {
        btnCancelVectorTiles.addEventListener('click', () => {
            UI.hideModal();
            resetVectorTilesForm();
        });
    }

    const btnClearVectorTilesCache = document.getElementById('btnClearVectorTilesCache');
    if (btnClearVectorTilesCache) {
        btnClearVectorTilesCache.addEventListener('click', async () => {
            const layerId = document.getElementById('vtLayerId').value;
            if (layerId) {
                await clearVectorTilesCache(layerId);
            }
        });
    }

    const btnPreviewVectorTiles = document.getElementById('btnPreviewVectorTiles');
    if (btnPreviewVectorTiles) {
        btnPreviewVectorTiles.addEventListener('click', async () => {
            await previewVectorTiles();
        });
    }

    const vtEnabled = document.getElementById('vtEnabled');
    if (vtEnabled) {
        vtEnabled.addEventListener('change', (e) => {
            const configSection = document.getElementById('vtConfigSection');
            if (configSection) {
                configSection.style.display = e.target.checked ? 'block' : 'none';
            }
        });
    }
}

async function manageVectorTiles(layerId) {
    // Only admin can manage vector tiles
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden gestionar Vector Tiles', 'error');
        return;
    }
    
    try {
        const response = await VectorTilesAPI.getConfig(layerId);
        const config = response.data;
        openVectorTilesModal(config, layerId);
    } catch (error) {
        UI.showToast('Error al cargar configuración de Vector Tiles', 'error');
    }
}

function openVectorTilesModal(config, layerId) {
    const modal = document.getElementById('vectorTilesModal');
    const title = document.getElementById('vectorTilesModalTitle');
    
    title.textContent = `Vector Tiles - Capa ${layerId}`;
    document.getElementById('vtLayerId').value = layerId;
    
    if (config) {
        document.getElementById('vtEnabled').checked = config.enabled || false;
        document.getElementById('vtMinZoom').value = config.minZoom || 0;
        document.getElementById('vtMaxZoom').value = config.maxZoom || 14;
        document.getElementById('vtTileSize').value = config.tileSize || 512;
        document.getElementById('vtTolerance').value = config.tolerance || 3.0;
        document.getElementById('vtCacheEnabled').checked = config.cacheEnabled !== false;
        document.getElementById('vtCacheMaxAge').value = config.cacheMaxAge || 3600;
        
        if (config.tileStyle) {
            document.getElementById('vtColor').value = config.tileStyle.color || '#3388ff';
            document.getElementById('vtFillColor').value = config.tileStyle.fillColor || '#3388ff';
            document.getElementById('vtFillOpacity').value = config.tileStyle.fillOpacity || 0.5;
            document.getElementById('vtWeight').value = config.tileStyle.weight || 2;
            document.getElementById('vtRadius').value = config.tileStyle.radius || 8;
        }
        
        updateVectorTilesUrlInfo(config, layerId);
    } else {
        resetVectorTilesForm();
    }
    
    const configSection = document.getElementById('vtConfigSection');
    if (configSection) {
        configSection.style.display = document.getElementById('vtEnabled').checked ? 'block' : 'none';
    }
    
    UI.showModal('vectorTilesModal');
}

function updateVectorTilesUrlInfo(config, layerId) {
    const baseUrl = window.location.origin;
    const token = config?.publicToken || '';
    const tileUrl = `${baseUrl}/api/vectortiles/tiles/${layerId}/{z}/{x}/{y}.json${token ? `?token=${token}` : ''}`;
    const tileJsonUrl = `${baseUrl}/api/vectortiles/tilejson/${layerId}${token ? `?token=${token}` : ''}`;
    const styleUrl = `${baseUrl}/api/vectortiles/style/${layerId}${token ? `?token=${token}` : ''}`;
    const serviceUrl = `${baseUrl}/api/layers/${layerId}/service${token ? `?token=${token}` : ''}`;
    
    document.getElementById('vtTileUrl').textContent = tileUrl;
    document.getElementById('vtStyleUrl').textContent = styleUrl;
    document.getElementById('vtTileJsonUrl').textContent = tileJsonUrl;
    document.getElementById('vtServiceUrl').textContent = serviceUrl;
    document.getElementById('vtPublicToken').textContent = token || 'No generado (solo para capas públicas)';
    
    // Generate Leaflet code example
    const leafletCode = `// Opción 1: Usar TileJSON (recomendado para tiles)
fetch('${tileJsonUrl}')
    .then(res => res.json())
    .then(tileJson => {
        const vectorTileLayer = L.tileLayer(tileJson.tiles[0], {
            maxZoom: tileJson.maxzoom,
            minZoom: tileJson.minzoom
        });
        vectorTileLayer.addTo(map);
    });

// Opción 2: Cargar tiles directamente
const vectorTileLayer = L.tileLayer('${tileUrl}', {
    maxZoom: ${config?.maxZoom || 14},
    minZoom: ${config?.minZoom || 0}
});
vectorTileLayer.addTo(map);

// Opción 3: Cargar capa completa como GeoJSON
fetch('${serviceUrl}')
    .then(res => res.json())
    .then(geoJson => {
        const geoJsonLayer = L.geoJSON(geoJson, {
            style: {
                color: '${config?.tileStyle?.color || '#3388ff'}',
                fillColor: '${config?.tileStyle?.fillColor || '#3388ff'}',
                fillOpacity: ${config?.tileStyle?.fillOpacity || 0.5},
                weight: ${config?.tileStyle?.weight || 2}
            }
        });
        geoJsonLayer.addTo(map);
        map.fitBounds(geoJsonLayer.getBounds());
    });`;
    
    document.getElementById('vtLeafletCode').textContent = leafletCode;
    
    // Add QGIS info
    let qgisInfo = document.getElementById('vtQGISInfo');
    if (!qgisInfo) {
        qgisInfo = document.createElement('div');
        qgisInfo.id = 'vtQGISInfo';
        qgisInfo.style.marginTop = '1rem';
        qgisInfo.style.padding = '1rem';
        qgisInfo.style.background = 'var(--bg-color)';
        qgisInfo.style.borderRadius = '0.375rem';
        const codeExample = document.getElementById('vtCodeExample');
        codeExample.parentNode.insertBefore(qgisInfo, codeExample.nextSibling);
    }
    
    qgisInfo.innerHTML = `
        <p><strong>Para QGIS:</strong></p>
        <p style="margin-top: 0.5rem; font-size: 0.875rem; color: var(--text-secondary);">
            <strong>Vector Tiles:</strong><br>
            1. Capa → Agregar Capa → Agregar Capa XYZ Tiles<br>
            2. Tipo: Vector Tiles<br>
            3. URL del Estilo: <code style="font-size: 0.75rem;">${styleUrl}</code><br><br>
            <strong>GeoJSON (Capa Completa):</strong><br>
            1. Capa → Agregar Capa → Agregar Capa Vectorial<br>
            2. Fuente: Protocol-http GeoJSON<br>
            3. URL: <code style="font-size: 0.75rem;">${serviceUrl}</code>
        </p>
    `;
}

function resetVectorTilesForm() {
    document.getElementById('vectorTilesForm').reset();
    document.getElementById('vtLayerId').value = '';
    document.getElementById('vtEnabled').checked = false;
    document.getElementById('vtConfigSection').style.display = 'none';
}

async function saveVectorTilesConfig() {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden configurar Vector Tiles', 'error');
        return;
    }
    
    const layerId = document.getElementById('vtLayerId').value;
    const enabled = document.getElementById('vtEnabled').checked;
    
    const configData = {
        enabled,
        minZoom: parseInt(document.getElementById('vtMinZoom').value),
        maxZoom: parseInt(document.getElementById('vtMaxZoom').value),
        tileSize: parseInt(document.getElementById('vtTileSize').value),
        tolerance: parseFloat(document.getElementById('vtTolerance').value),
        cacheEnabled: document.getElementById('vtCacheEnabled').checked,
        cacheMaxAge: parseInt(document.getElementById('vtCacheMaxAge').value),
        tileStyle: {
            color: document.getElementById('vtColor').value,
            fillColor: document.getElementById('vtFillColor').value,
            fillOpacity: parseFloat(document.getElementById('vtFillOpacity').value),
            weight: parseInt(document.getElementById('vtWeight').value),
            radius: parseInt(document.getElementById('vtRadius').value)
        }
    };

    try {
        await VectorTilesAPI.updateConfig(layerId, configData);
        UI.showToast('Configuración de Vector Tiles guardada correctamente', 'success');
        
        // Reload config to get updated token
        const response = await VectorTilesAPI.getConfig(layerId);
        updateVectorTilesUrlInfo(response.data, layerId);
    } catch (error) {
        UI.showToast(error.message || 'Error al guardar configuración', 'error');
    }
}

async function clearVectorTilesCache(layerId) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden limpiar el cache', 'error');
        return;
    }
    
    try {
        await VectorTilesAPI.clearCache(layerId);
        UI.showToast('Cache limpiado correctamente', 'success');
    } catch (error) {
        UI.showToast(error.message || 'Error al limpiar cache', 'error');
    }
}

let previewMapInstance = null;

async function previewVectorTiles() {
    const layerId = document.getElementById('vtLayerId').value;
    const enabled = document.getElementById('vtEnabled').checked;
    
    if (!enabled) {
        UI.showToast('Debes habilitar Vector Tiles primero', 'warning');
        return;
    }
    
    try {
        // Save config first
        await saveVectorTilesConfig();
        
        // Get updated config
        const configResponse = await VectorTilesAPI.getConfig(layerId);
        const config = configResponse.data;
        
        // Get layer info for bounds
        const layerResponse = await LayersAPI.getById(layerId);
        const layer = layerResponse.data;
        
        // Show preview modal
        UI.showModal('vectorTilesPreviewModal');
        
        // Clear previous map
        if (previewMapInstance) {
            previewMapInstance.remove();
            previewMapInstance = null;
        }
        
        // Initialize map
        const container = document.getElementById('vectorTilesPreviewMap');
        let center = [0, 0];
        let zoom = 2;
        
        if (layer.bounds && layer.bounds.coordinates) {
            const coords = layer.bounds.coordinates[0];
            const lons = coords.map(c => c[0]);
            const lats = coords.map(c => c[1]);
            center = [
                (Math.min(...lats) + Math.max(...lats)) / 2,
                (Math.min(...lons) + Math.max(...lons)) / 2
            ];
            zoom = 5;
        }
        
        previewMapInstance = L.map('vectorTilesPreviewMap').setView(center, zoom);
        
        // Add base layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(previewMapInstance);
        
        // Add vector tiles layer using custom implementation
        const baseUrl = window.location.origin;
        const token = config.publicToken || '';
        const tileUrl = `${baseUrl}/api/vectortiles/tiles/${layerId}/{z}/{x}/{y}.json${token ? `?token=${token}` : ''}`;
        
        // Store loaded tiles to avoid duplicates
        const loadedTiles = new Set();
        const tileLayers = new Map();
        
        // Create custom layer for vector tiles
        const vectorTileLayer = L.layerGroup().addTo(previewMapInstance);
        
        // Function to convert lat/lng to tile coordinates
        const latLngToTile = (lat, lng, zoom) => {
            const n = Math.pow(2, zoom);
            const x = Math.floor((lng + 180) / 360 * n);
            const latRad = lat * Math.PI / 180;
            const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);
            return { x, y };
        };
        
        // Function to load and render a tile
        const loadTile = async (z, x, y) => {
            const tileKey = `${z}/${x}/${y}`;
            if (loadedTiles.has(tileKey)) return;
            
            try {
                const url = tileUrl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
                const response = await fetch(url, {
                    headers: token ? {
                        'Authorization': `Bearer ${TokenManager.getToken()}`
                    } : {}
                });
                
                if (!response.ok) {
                    if (response.status === 404) return; // Empty tile
                    console.warn(`Tile ${tileKey} failed: ${response.status}`);
                    return;
                }
                
                const geoJson = await response.json();
                
                if (geoJson.features && geoJson.features.length > 0) {
                    loadedTiles.add(tileKey);
                    
                    // Remove old layer for this tile if exists
                    if (tileLayers.has(tileKey)) {
                        previewMapInstance.removeLayer(tileLayers.get(tileKey));
                    }
                    
                    const geoJsonLayer = L.geoJSON(geoJson, {
                        style: (feature) => {
                            return config.tileStyle || {
                                color: '#3388ff',
                                fillColor: '#3388ff',
                                fillOpacity: 0.5,
                                weight: 2
                            };
                        },
                        pointToLayer: (feature, latlng) => {
                            return L.circleMarker(latlng, {
                                radius: config.tileStyle?.radius || 8,
                                fillColor: config.tileStyle?.fillColor || '#3388ff',
                                color: config.tileStyle?.color || '#3388ff',
                                weight: 2,
                                fillOpacity: config.tileStyle?.fillOpacity || 0.5
                            });
                        }
                    });
                    
                    geoJsonLayer.addTo(vectorTileLayer);
                    tileLayers.set(tileKey, geoJsonLayer);
                }
            } catch (error) {
                console.error('Error loading tile:', error);
            }
        };
        
        // Load tiles for current view
        const updateTiles = () => {
            const zoom = previewMapInstance.getZoom();
            
            if (zoom < config.minZoom || zoom > config.maxZoom) {
                vectorTileLayer.clearLayers();
                loadedTiles.clear();
                tileLayers.clear();
                return;
            }
            
            const bounds = previewMapInstance.getBounds();
            const nw = bounds.getNorthWest();
            const se = bounds.getSouthEast();
            
            const nwTile = latLngToTile(nw.lat, nw.lng, zoom);
            const seTile = latLngToTile(se.lat, se.lng, zoom);
            
            const minX = Math.min(nwTile.x, seTile.x);
            const maxX = Math.max(nwTile.x, seTile.x);
            const minY = Math.min(nwTile.y, seTile.y);
            const maxY = Math.max(nwTile.y, seTile.y);
            
            // Load tiles in view (with some padding)
            for (let x = minX - 1; x <= maxX + 1; x++) {
                for (let y = minY - 1; y <= maxY + 1; y++) {
                    if (x >= 0 && y >= 0) {
                        loadTile(zoom, x, y);
                    }
                }
            }
            
            // Remove tiles outside view
            for (const [key, layer] of tileLayers.entries()) {
                const [z, x, y] = key.split('/').map(Number);
                if (z !== zoom || x < minX - 2 || x > maxX + 2 || y < minY - 2 || y > maxY + 2) {
                    previewMapInstance.removeLayer(layer);
                    tileLayers.delete(key);
                    loadedTiles.delete(key);
                }
            }
        };
        
        // Update tiles on move/zoom
        let updateTimeout;
        const scheduleUpdate = () => {
            clearTimeout(updateTimeout);
            updateTimeout = setTimeout(updateTiles, 100);
        };
        
        previewMapInstance.on('moveend', scheduleUpdate);
        previewMapInstance.on('zoomend', () => {
            loadedTiles.clear();
            tileLayers.clear();
            vectorTileLayer.clearLayers();
            scheduleUpdate();
        });
        
        // Initial load
        updateTiles();
        
        // Fit bounds if available
        if (layer.bounds && layer.bounds.coordinates) {
            const coords = layer.bounds.coordinates[0];
            const bounds = [
                [Math.min(...coords.map(c => c[1])), Math.min(...coords.map(c => c[0]))],
                [Math.max(...coords.map(c => c[1])), Math.max(...coords.map(c => c[0]))]
            ];
            previewMapInstance.fitBounds(bounds);
        }
    } catch (error) {
        UI.showToast(error.message || 'Error al cargar vista previa', 'error');
    }
}

// Modal close handlers
document.addEventListener('click', (e) => {
    if (e.target.id === 'modalOverlay' || e.target.classList.contains('modal-close') || 
        e.target.id === 'modalClose' || 
        e.target.id === 'metadataModalClose' || e.target.id === 'metadataViewModalClose' ||
        e.target.id === 'vectorTilesModalClose' || e.target.id === 'vectorTilesPreviewModalClose' ||
        e.target.id === 'databaseConnectionModalClose') {
        UI.hideModal();
        // Clean up preview map
        if (previewMapInstance && (e.target.id === 'vectorTilesPreviewModalClose' || e.target.id === 'modalOverlay')) {
            previewMapInstance.remove();
            previewMapInstance = null;
        }
    }
});

// Utility functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Metadata Management
function initMetadata() {
    const metadataForm = document.getElementById('metadataForm');
    if (metadataForm) {
        metadataForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveMetadata();
        });
    }

    const btnCancelMetadata = document.getElementById('btnCancelMetadata');
    if (btnCancelMetadata) {
        btnCancelMetadata.addEventListener('click', () => {
            UI.hideModal();
            resetMetadataForm();
        });
    }

    const btnRegenerateMetadata = document.getElementById('btnRegenerateMetadata');
    if (btnRegenerateMetadata) {
        btnRegenerateMetadata.addEventListener('click', async () => {
            const metadataId = document.getElementById('metadataId').value;
            if (metadataId) {
                await regenerateMetadata(metadataId);
            }
        });
    }

    const searchMetadata = document.getElementById('searchMetadata');
    if (searchMetadata) {
        searchMetadata.addEventListener('input', (e) => {
            filterMetadata(e.target.value);
        });
    }

    const filterMetadataStatus = document.getElementById('filterMetadataStatus');
    if (filterMetadataStatus) {
        filterMetadataStatus.addEventListener('change', (e) => {
            filterMetadataByStatus(e.target.value);
        });
    }

    const btnExportJSON = document.getElementById('btnExportJSON');
    if (btnExportJSON) {
        btnExportJSON.addEventListener('click', async () => {
            const metadataId = AppState.currentMetadata?.id;
            if (metadataId) {
                await exportMetadata(metadataId, 'json');
            }
        });
    }

    const btnExportXML = document.getElementById('btnExportXML');
    if (btnExportXML) {
        btnExportXML.addEventListener('click', async () => {
            const metadataId = AppState.currentMetadata?.id;
            if (metadataId) {
                await exportMetadata(metadataId, 'xml');
            }
        });
    }
}

async function loadMetadata() {
    try {
        const response = await MetadataAPI.getAll();
        AppState.metadata = response.data || [];
        renderMetadata(AppState.metadata);
    } catch (error) {
        UI.showToast('Error al cargar metadatos', 'error');
    }
}

function renderMetadata(metadataList) {
    const container = document.getElementById('metadataList');
    if (!container) return;

    if (metadataList.length === 0) {
        container.innerHTML = '<p>No hay metadatos disponibles</p>';
        return;
    }

    container.innerHTML = metadataList.map(metadata => {
        const layer = metadata.layer || {};
        const statusBadge = {
            draft: '<span class="status-badge draft">Borrador</span>',
            published: '<span class="status-badge published">Publicado</span>',
            archived: '<span class="status-badge archived">Archivado</span>'
        }[metadata.status] || '';

        const adminButtons = isAdmin() ? `
                    <button class="btn btn-secondary" onclick="editMetadata(${metadata.id})">Editar</button>
                    <button class="btn btn-danger" onclick="deleteMetadata(${metadata.id})">Eliminar</button>
                ` : '';
        
        return `
        <div class="item-card">
                <h3><i class="fas fa-file-alt"></i> ${escapeHtml(metadata.title || 'Sin título')}</h3>
                <p>${escapeHtml(metadata.abstract || 'Sin resumen')}</p>
                <p><small><i class="fas fa-layer-group"></i> Capa: ${escapeHtml(layer.name || 'N/A')} | ${statusBadge}</small></p>
                <p><small><i class="fas fa-tags"></i> Palabras clave: ${(metadata.keywords || []).join(', ') || 'Ninguna'}</small></p>
            <div class="item-card-actions">
                    <button class="btn btn-primary" onclick="viewMetadata(${metadata.id})"><i class="fas fa-eye"></i> Ver</button>
                    ${adminButtons}
                    <button class="btn btn-info" onclick="exportMetadata(${metadata.id}, 'json')"><i class="fas fa-download"></i> Exportar JSON</button>
            </div>
        </div>
        `;
    }).join('');
}

async function manageLayerMetadata(layerId) {
    // Only admin can manage metadata
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden gestionar metadatos', 'error');
        return;
    }
    
    try {
        // Try to get existing metadata
        let metadata;
        try {
            const response = await MetadataAPI.getByLayerId(layerId);
            metadata = response.data;
        } catch (error) {
            // Metadata doesn't exist, will create new one
            metadata = null;
        }

        // Get layer info
        const layerResponse = await LayersAPI.getById(layerId);
        const layer = layerResponse.data;

        if (metadata) {
            openMetadataModal(metadata, layer);
    } else {
            openMetadataModal(null, layer);
        }
    } catch (error) {
        UI.showToast('Error al cargar metadatos de la capa', 'error');
    }
}

function openMetadataModal(metadata = null, layer = null) {
    const modal = document.getElementById('metadataModal');
    const title = document.getElementById('metadataModalTitle');

    if (metadata) {
        title.textContent = 'Editar Metadatos';
        document.getElementById('metadataId').value = metadata.id;
        document.getElementById('metadataLayerId').value = metadata.layerId;
        document.getElementById('metadataTitle').value = metadata.title || '';
        document.getElementById('metadataAbstract').value = metadata.abstract || '';
        document.getElementById('metadataPurpose').value = metadata.purpose || '';
        document.getElementById('metadataKeywords').value = (metadata.keywords || []).join(', ');
        document.getElementById('metadataTopicCategory').value = metadata.topicCategory || '';
        document.getElementById('metadataContactOrganization').value = metadata.contactOrganization || '';
        document.getElementById('metadataContactPerson').value = metadata.contactPerson || '';
        document.getElementById('metadataContactPosition').value = metadata.contactPosition || '';
        document.getElementById('metadataContactPhone').value = metadata.contactPhone || '';
        document.getElementById('metadataContactEmail').value = metadata.contactEmail || '';
        document.getElementById('metadataContactAddress').value = metadata.contactAddress || '';
        document.getElementById('metadataSpatialReferenceSystem').value = metadata.spatialReferenceSystem || 'EPSG:4326';
        document.getElementById('metadataLineage').value = metadata.lineage || '';
        document.getElementById('metadataDistributionFormat').value = metadata.distributionFormat || '';
        document.getElementById('metadataDistributionUrl').value = metadata.distributionUrl || '';
        document.getElementById('metadataAccessConstraints').value = metadata.accessConstraints || 'unrestricted';
        document.getElementById('metadataUseConstraints').value = metadata.useConstraints || '';
        document.getElementById('metadataStatus').value = metadata.status || 'draft';
    } else if (layer) {
        title.textContent = 'Crear Metadatos';
        document.getElementById('metadataId').value = '';
        document.getElementById('metadataLayerId').value = layer.id;
        document.getElementById('metadataTitle').value = layer.name || '';
        document.getElementById('metadataAbstract').value = layer.description || '';
        document.getElementById('metadataKeywords').value = (layer.tags || []).join(', ');
        document.getElementById('metadataSpatialReferenceSystem').value = layer.crs || 'EPSG:4326';
        document.getElementById('metadataDistributionFormat').value = layer.fileType || layer.type || '';
        document.getElementById('metadataStatus').value = layer.public ? 'published' : 'draft';
        
        // Set contact info from layer owner if available
        if (layer.owner) {
            document.getElementById('metadataContactPerson').value = layer.owner.name || '';
            document.getElementById('metadataContactEmail').value = layer.owner.email || '';
        }
    } else {
        title.textContent = 'Nuevos Metadatos';
        resetMetadataForm();
    }

    UI.showModal('metadataModal');
}

function resetMetadataForm() {
    document.getElementById('metadataForm').reset();
    document.getElementById('metadataId').value = '';
    document.getElementById('metadataLayerId').value = '';
}

async function saveMetadata() {
    const id = document.getElementById('metadataId').value;
    const layerId = document.getElementById('metadataLayerId').value;
    
    if (!layerId) {
        UI.showToast('ID de capa es requerido', 'error');
        return;
    }

    const keywords = document.getElementById('metadataKeywords').value
        .split(',')
        .map(k => k.trim())
        .filter(k => k.length > 0);

    const metadataData = {
        layerId: parseInt(layerId),
        title: document.getElementById('metadataTitle').value,
        abstract: document.getElementById('metadataAbstract').value,
        purpose: document.getElementById('metadataPurpose').value,
        keywords: keywords,
        topicCategory: document.getElementById('metadataTopicCategory').value || null,
        contactOrganization: document.getElementById('metadataContactOrganization').value || null,
        contactPerson: document.getElementById('metadataContactPerson').value || null,
        contactPosition: document.getElementById('metadataContactPosition').value || null,
        contactPhone: document.getElementById('metadataContactPhone').value || null,
        contactEmail: document.getElementById('metadataContactEmail').value || null,
        contactAddress: document.getElementById('metadataContactAddress').value || null,
        spatialReferenceSystem: document.getElementById('metadataSpatialReferenceSystem').value || 'EPSG:4326',
        lineage: document.getElementById('metadataLineage').value || null,
        distributionFormat: document.getElementById('metadataDistributionFormat').value || null,
        distributionUrl: document.getElementById('metadataDistributionUrl').value || null,
        accessConstraints: document.getElementById('metadataAccessConstraints').value || 'unrestricted',
        useConstraints: document.getElementById('metadataUseConstraints').value || null,
        status: document.getElementById('metadataStatus').value || 'draft'
    };

    try {
        if (id) {
            await MetadataAPI.update(id, metadataData);
            UI.showToast('Metadatos actualizados correctamente', 'success');
        } else {
            await MetadataAPI.create(metadataData);
            UI.showToast('Metadatos creados correctamente', 'success');
        }
        UI.hideModal();
        resetMetadataForm();
        loadMetadata();
    } catch (error) {
        UI.showToast(error.message || 'Error al guardar metadatos', 'error');
    }
}

async function editMetadata(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden editar metadatos', 'error');
        return;
    }
    
    try {
        const response = await MetadataAPI.getById(id);
        const metadata = response.data;
        const layer = metadata.layer;
        openMetadataModal(metadata, layer);
    } catch (error) {
        UI.showToast('Error al cargar metadatos', 'error');
    }
}

async function viewMetadata(id) {
    try {
        const response = await MetadataAPI.getById(id);
        AppState.currentMetadata = response.data;
        displayMetadataView(response.data);
    } catch (error) {
        UI.showToast('Error al cargar metadatos', 'error');
    }
}

function displayMetadataView(metadata) {
    const container = document.getElementById('metadataViewContent');
    if (!container) return;

    const layer = metadata.layer || {};

    container.innerHTML = `
        <div class="metadata-view-section">
            <h4>Identificación</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Título:</strong> ${escapeHtml(metadata.title || 'N/A')}</div>
                <div class="info-item"><strong>Resumen:</strong> ${escapeHtml(metadata.abstract || 'N/A')}</div>
                <div class="info-item"><strong>Propósito:</strong> ${escapeHtml(metadata.purpose || 'N/A')}</div>
                <div class="info-item"><strong>Palabras Clave:</strong> ${(metadata.keywords || []).join(', ') || 'Ninguna'}</div>
                <div class="info-item"><strong>Categoría Temática:</strong> ${escapeHtml(metadata.topicCategory || 'N/A')}</div>
            </div>
        </div>
        <div class="metadata-view-section">
            <h4>Información de Contacto</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Organización:</strong> ${escapeHtml(metadata.contactOrganization || 'N/A')}</div>
                <div class="info-item"><strong>Persona:</strong> ${escapeHtml(metadata.contactPerson || 'N/A')}</div>
                <div class="info-item"><strong>Cargo:</strong> ${escapeHtml(metadata.contactPosition || 'N/A')}</div>
                <div class="info-item"><strong>Teléfono:</strong> ${escapeHtml(metadata.contactPhone || 'N/A')}</div>
                <div class="info-item"><strong>Email:</strong> ${escapeHtml(metadata.contactEmail || 'N/A')}</div>
                <div class="info-item"><strong>Dirección:</strong> ${escapeHtml(metadata.contactAddress || 'N/A')}</div>
            </div>
        </div>
        <div class="metadata-view-section">
            <h4>Referencia Espacial</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Sistema de Referencia:</strong> ${escapeHtml(metadata.spatialReferenceSystem || 'N/A')}</div>
            </div>
        </div>
        <div class="metadata-view-section">
            <h4>Calidad de Datos</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Lineage:</strong> ${escapeHtml(metadata.lineage || 'N/A')}</div>
            </div>
        </div>
        <div class="metadata-view-section">
            <h4>Distribución</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Formato:</strong> ${escapeHtml(metadata.distributionFormat || 'N/A')}</div>
                <div class="info-item"><strong>URL:</strong> ${metadata.distributionUrl ? `<a href="${metadata.distributionUrl}" target="_blank">${metadata.distributionUrl}</a>` : 'N/A'}</div>
            </div>
        </div>
        <div class="metadata-view-section">
            <h4>Restricciones</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Acceso:</strong> ${escapeHtml(metadata.accessConstraints || 'N/A')}</div>
                <div class="info-item"><strong>Uso:</strong> ${escapeHtml(metadata.useConstraints || 'N/A')}</div>
            </div>
        </div>
        <div class="metadata-view-section">
            <h4>Información de la Capa</h4>
            <div class="info-grid">
                <div class="info-item"><strong>Nombre:</strong> ${escapeHtml(layer.name || 'N/A')}</div>
                <div class="info-item"><strong>Tipo:</strong> ${escapeHtml(layer.type || 'N/A')}</div>
            </div>
        </div>
    `;

    UI.showModal('metadataViewModal');
}

async function deleteMetadata(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden eliminar metadatos', 'error');
        return;
    }
    
    if (!confirm('¿Estás seguro de eliminar estos metadatos?')) return;

    try {
        await MetadataAPI.delete(id);
        UI.showToast('Metadatos eliminados correctamente', 'success');
        loadMetadata();
    } catch (error) {
        UI.showToast(error.message || 'Error al eliminar metadatos', 'error');
    }
}

async function regenerateMetadata(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden regenerar metadatos', 'error');
        return;
    }
    
    try {
        await MetadataAPI.regenerate(id);
        UI.showToast('Metadatos regenerados correctamente', 'success');
        
        // Reload metadata
        const response = await MetadataAPI.getById(id);
        const metadata = response.data;
        const layer = metadata.layer;
        openMetadataModal(metadata, layer);
    } catch (error) {
        UI.showToast(error.message || 'Error al regenerar metadatos', 'error');
    }
}

async function exportMetadata(id, format) {
    try {
        if (format === 'xml') {
            const xml = await MetadataAPI.getNTC5661(id, 'xml');
            const blob = new Blob([xml], { type: 'application/xml' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `metadata_${id}_ntc5661.xml`;
            a.click();
            URL.revokeObjectURL(url);
            UI.showToast('Metadatos exportados en XML', 'success');
        } else {
            const response = await MetadataAPI.getNTC5661(id, 'json');
            const json = JSON.stringify(response.data || response, null, 2);
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `metadata_${id}_ntc5661.json`;
            a.click();
            URL.revokeObjectURL(url);
            UI.showToast('Metadatos exportados en JSON', 'success');
        }
    } catch (error) {
        UI.showToast(error.message || 'Error al exportar metadatos', 'error');
    }
}

function filterMetadata(searchTerm) {
    const filtered = (AppState.metadata || []).filter(metadata =>
        (metadata.title && metadata.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (metadata.abstract && metadata.abstract.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    renderMetadata(filtered);
}

function filterMetadataByStatus(status) {
    if (!status) {
        renderMetadata(AppState.metadata || []);
        return;
    }
    const filtered = (AppState.metadata || []).filter(metadata => metadata.status === status);
    renderMetadata(filtered);
}

// Database Connections Management
function initDatabases() {
    const btnCreateDatabaseConnection = document.getElementById('btnCreateDatabaseConnection');
    if (btnCreateDatabaseConnection) {
        btnCreateDatabaseConnection.addEventListener('click', () => {
            openDatabaseConnectionModal();
        });
    }

    const databaseConnectionForm = document.getElementById('databaseConnectionForm');
    if (databaseConnectionForm) {
        databaseConnectionForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveDatabaseConnection();
        });
    }

    const btnCancelDatabaseConnection = document.getElementById('btnCancelDatabaseConnection');
    if (btnCancelDatabaseConnection) {
        btnCancelDatabaseConnection.addEventListener('click', () => {
            UI.hideModal();
            resetDatabaseConnectionForm();
        });
    }

    const databaseConnectionModalClose = document.getElementById('databaseConnectionModalClose');
    if (databaseConnectionModalClose) {
        databaseConnectionModalClose.addEventListener('click', () => {
            UI.hideModal();
            resetDatabaseConnectionForm();
        });
    }

    const btnTestDatabaseConnection = document.getElementById('btnTestDatabaseConnection');
    if (btnTestDatabaseConnection) {
        btnTestDatabaseConnection.addEventListener('click', async () => {
            await testDatabaseConnection();
        });
    }

    const btnRefreshConnections = document.getElementById('btnRefreshConnections');
    if (btnRefreshConnections) {
        btnRefreshConnections.addEventListener('click', async () => {
            await loadDatabaseConnections();
        });
    }

    const btnLoadTables = document.getElementById('btnLoadTables');
    if (btnLoadTables) {
        btnLoadTables.addEventListener('click', async () => {
            await loadTablesForConnection();
        });
    }

    const layerDatabaseConnection = document.getElementById('layerDatabaseConnection');
    if (layerDatabaseConnection) {
        layerDatabaseConnection.addEventListener('change', async () => {
            await loadTablesForConnection();
        });
    }

    const layerDatabaseTable = document.getElementById('layerDatabaseTable');
    if (layerDatabaseTable) {
        layerDatabaseTable.addEventListener('change', () => {
            updateGeometryColumns();
        });
    }

    const searchDatabases = document.getElementById('searchDatabases');
    if (searchDatabases) {
        searchDatabases.addEventListener('input', (e) => {
            filterDatabaseConnections(e.target.value);
        });
    }
}

async function loadDatabaseConnections() {
    try {
        const response = await DatabaseConnectionsAPI.getAll();
        AppState.databaseConnections = response.data || [];
        
        // Update select in layer form
        const select = document.getElementById('layerDatabaseConnection');
        if (select) {
            select.innerHTML = '<option value="">Seleccionar conexión...</option>';
            AppState.databaseConnections.forEach(conn => {
                const option = document.createElement('option');
                option.value = conn.id;
                option.textContent = `${conn.name} (${conn.host}/${conn.database})`;
                select.appendChild(option);
            });
        }
        
        // Render if on databases page
        if (AppState.currentPage === 'databases') {
            renderDatabaseConnections(AppState.databaseConnections);
        }
    } catch (error) {
        UI.showToast('Error al cargar conexiones', 'error');
    }
}

function renderDatabaseConnections(connections) {
    const container = document.getElementById('databasesList');
    if (!container) return;

    if (connections.length === 0) {
        container.innerHTML = '<p>No hay conexiones disponibles</p>';
        return;
    }

    container.innerHTML = connections.map(conn => {
        const adminButtons = isAdmin() ? `
                <button class="btn btn-secondary" onclick="editDatabaseConnection(${conn.id})"><i class="fas fa-edit"></i> Editar</button>
                <button class="btn btn-danger" onclick="deleteDatabaseConnection(${conn.id})"><i class="fas fa-trash"></i> Eliminar</button>
            ` : '';
        
        return `
        <div class="item-card">
            <h3><i class="fas fa-database"></i> ${escapeHtml(conn.name)}</h3>
            <p>${escapeHtml(conn.description || 'Sin descripción')}</p>
            <p><small><i class="fas fa-server"></i> ${escapeHtml(conn.host)}:${conn.port} | <i class="fas fa-database"></i> ${escapeHtml(conn.database)} | <i class="fas fa-folder"></i> ${escapeHtml(conn.schema || 'public')}</small></p>
            <div class="item-card-actions">
                <button class="btn btn-primary" onclick="testDatabaseConnectionById(${conn.id})"><i class="fas fa-vial"></i> Probar</button>
                ${adminButtons}
            </div>
        </div>
    `;
    }).join('');
}

async function openDatabaseConnectionModal(connection = null) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden gestionar conexiones', 'error');
        return;
    }
    
    const modal = document.getElementById('databaseConnectionModal');
    const title = document.getElementById('databaseConnectionModalTitle');
    
    if (connection) {
        title.innerHTML = '<i class="fas fa-database"></i> Editar Conexión';
        document.getElementById('databaseConnectionId').value = connection.id;
        document.getElementById('dbConnectionName').value = connection.name;
        document.getElementById('dbConnectionDescription').value = connection.description || '';
        document.getElementById('dbConnectionHost').value = connection.host;
        document.getElementById('dbConnectionPort').value = connection.port;
        document.getElementById('dbConnectionDatabase').value = connection.database;
        document.getElementById('dbConnectionSchema').value = connection.schema || 'public';
        document.getElementById('dbConnectionUsername').value = connection.username;
        document.getElementById('dbConnectionPassword').value = ''; // Don't show password
        document.getElementById('dbConnectionSsl').checked = connection.ssl || false;
    } else {
        title.innerHTML = '<i class="fas fa-database"></i> Nueva Conexión';
        resetDatabaseConnectionForm();
    }
    
    UI.showModal('databaseConnectionModal');
}

function resetDatabaseConnectionForm() {
    document.getElementById('databaseConnectionForm').reset();
    document.getElementById('databaseConnectionId').value = '';
    document.getElementById('dbConnectionPort').value = '5432';
    document.getElementById('dbConnectionSchema').value = 'public';
}

async function saveDatabaseConnection() {
    const id = document.getElementById('databaseConnectionId').value;
    
    const connectionData = {
        name: document.getElementById('dbConnectionName').value,
        description: document.getElementById('dbConnectionDescription').value,
        host: document.getElementById('dbConnectionHost').value,
        port: parseInt(document.getElementById('dbConnectionPort').value),
        database: document.getElementById('dbConnectionDatabase').value,
        schema: document.getElementById('dbConnectionSchema').value || 'public',
        username: document.getElementById('dbConnectionUsername').value,
        password: document.getElementById('dbConnectionPassword').value,
        ssl: document.getElementById('dbConnectionSsl').checked
    };

    try {
        if (id) {
            await DatabaseConnectionsAPI.update(id, connectionData);
            UI.showToast('Conexión actualizada correctamente', 'success');
        } else {
            await DatabaseConnectionsAPI.create(connectionData);
            UI.showToast('Conexión creada correctamente', 'success');
        }
        UI.hideModal();
        resetDatabaseConnectionForm();
        loadDatabaseConnections();
    } catch (error) {
        UI.showToast(error.message || 'Error al guardar conexión', 'error');
    }
}

async function editDatabaseConnection(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden editar conexiones', 'error');
        return;
    }
    
    try {
        const response = await DatabaseConnectionsAPI.getById(id);
        await openDatabaseConnectionModal(response.data);
    } catch (error) {
        UI.showToast('Error al cargar conexión', 'error');
    }
}

async function deleteDatabaseConnection(id) {
    if (!isAdmin()) {
        UI.showToast('Solo los administradores pueden eliminar conexiones', 'error');
        return;
    }
    
    if (!confirm('¿Estás seguro de eliminar esta conexión?')) return;

    try {
        await DatabaseConnectionsAPI.delete(id);
        UI.showToast('Conexión eliminada correctamente', 'success');
        loadDatabaseConnections();
    } catch (error) {
        UI.showToast(error.message || 'Error al eliminar conexión', 'error');
    }
}

async function testDatabaseConnection() {
    const id = document.getElementById('databaseConnectionId').value;
    if (!id) {
        UI.showToast('Guarda la conexión primero para probarla', 'warning');
        return;
    }
    
    try {
        const response = await DatabaseConnectionsAPI.test(id);
        if (response.data.connected) {
            UI.showToast(`Conexión exitosa${response.data.hasPostGIS ? ' (PostGIS disponible)' : ' (PostGIS no disponible)'}`, 'success');
        } else {
            UI.showToast('No se pudo conectar', 'error');
        }
    } catch (error) {
        UI.showToast(error.message || 'Error al probar conexión', 'error');
    }
}

async function testDatabaseConnectionById(id) {
    try {
        const response = await DatabaseConnectionsAPI.test(id);
        if (response.data.connected) {
            UI.showToast(`Conexión exitosa${response.data.hasPostGIS ? ' (PostGIS disponible)' : ' (PostGIS no disponible)'}`, 'success');
        } else {
            UI.showToast('No se pudo conectar', 'error');
        }
    } catch (error) {
        UI.showToast(error.message || 'Error al probar conexión', 'error');
    }
}

async function loadTablesForConnection() {
    const connectionId = document.getElementById('layerDatabaseConnection').value;
    if (!connectionId) {
        document.getElementById('layerDatabaseTable').innerHTML = '<option value="">Seleccionar tabla...</option>';
        return;
    }
    
    try {
        const response = await DatabaseConnectionsAPI.getTables(connectionId);
        const tables = response.data || [];
        
        const select = document.getElementById('layerDatabaseTable');
        select.innerHTML = '<option value="">Seleccionar tabla...</option>';
        
        tables.forEach(table => {
            if (table.geometryColumns && table.geometryColumns.length > 0) {
                const option = document.createElement('option');
                option.value = table.name;
                option.textContent = `${table.name} (${table.geometryColumns.length} columna${table.geometryColumns.length > 1 ? 's' : ''} de geometría)`;
                option.dataset.schema = table.schema;
                option.dataset.geometryColumns = JSON.stringify(table.geometryColumns);
                select.appendChild(option);
            }
        });
        
        if (tables.length === 0) {
            UI.showToast('No se encontraron tablas con columnas de geometría', 'warning');
        }
    } catch (error) {
        UI.showToast('Error al cargar tablas: ' + error.message, 'error');
    }
}

function updateGeometryColumns() {
    const tableSelect = document.getElementById('layerDatabaseTable');
    const geometrySelect = document.getElementById('layerDatabaseGeometryColumn');
    const schemaInput = document.getElementById('layerDatabaseSchema');
    
    const selectedOption = tableSelect.options[tableSelect.selectedIndex];
    if (!selectedOption || !selectedOption.dataset.geometryColumns) {
        geometrySelect.innerHTML = '<option value="">Seleccionar columna...</option>';
        return;
    }
    
    const geometryColumns = JSON.parse(selectedOption.dataset.geometryColumns);
    const schema = selectedOption.dataset.schema;
    
    if (schemaInput) {
        schemaInput.value = schema || 'public';
    }
    
    geometrySelect.innerHTML = '<option value="">Seleccionar columna...</option>';
    geometryColumns.forEach(col => {
        const option = document.createElement('option');
        option.value = col.name;
        option.textContent = `${col.name} (${col.udtName})`;
        geometrySelect.appendChild(option);
    });
}

function filterDatabaseConnections(searchTerm) {
    const filtered = (AppState.databaseConnections || []).filter(conn =>
        conn.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (conn.description && conn.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
        conn.host.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conn.database.toLowerCase().includes(searchTerm.toLowerCase())
    );
    renderDatabaseConnections(filtered);
}

// Modules Management
function initModules() {
    const btnRefreshModules = document.getElementById('btnRefreshModules');
    if (btnRefreshModules) {
        btnRefreshModules.addEventListener('click', () => {
            loadModules();
        });
    }
}

async function loadModules() {
    try {
        const response = await ModulesAPI.getAll();
        AppState.modules = response.data || [];
        renderModules(AppState.modules);
    } catch (error) {
        UI.showToast('Error al cargar módulos', 'error');
        console.error('Error loading modules:', error);
    }
}

function renderModules(modules) {
    const container = document.getElementById('modulesList');
    if (!container) return;

    if (modules.length === 0) {
        container.innerHTML = '<p class="no-data">No hay módulos disponibles</p>';
        return;
    }

    const moduleIcons = {
        'base': 'fa-cog',
        'layers': 'fa-layer-group',
        'metadata': 'fa-file-alt',
        'databases': 'fa-database',
        'vectortiles': 'fa-th',
        'maps': 'fa-map'
    };

    const moduleColors = {
        'base': '#2563eb',
        'layers': '#10b981',
        'metadata': '#f59e0b',
        'databases': '#8b5cf6',
        'vectortiles': '#ef4444',
        'maps': '#06b6d4'
    };

    container.innerHTML = modules.map(module => {
        const icon = moduleIcons[module.name] || 'fa-puzzle-piece';
        const color = moduleColors[module.name] || '#64748b';
        const hasDependencies = module.dependencies && module.dependencies.length > 0;
        
        return `
        <div class="module-card">
            <div class="module-card-header" style="border-left: 4px solid ${color};">
                <div class="module-icon" style="background: ${color}20; color: ${color};">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="module-header-content">
                    <h3>${escapeHtml(module.name)}</h3>
                    <span class="module-version">v${module.version}</span>
                </div>
                <div class="module-status">
                    <span class="status-badge published">
                        <i class="fas fa-check-circle"></i> Activo
                    </span>
                </div>
            </div>
            <div class="module-card-body">
                <p class="module-description">${escapeHtml(module.description || 'Sin descripción')}</p>
                
                <div class="module-info-section">
                    <div class="module-info-item">
                        <i class="fas fa-route"></i>
                        <strong>Ruta Base:</strong>
                        <code>${escapeHtml(module.base_path)}</code>
                    </div>
                </div>

                <div class="module-components">
                    <div class="module-component-group">
                        <h4><i class="fas fa-database"></i> Modelos (${module.models.length})</h4>
                        <div class="component-list">
                            ${module.models.length > 0 
                                ? module.models.map(m => `<span class="component-badge">${escapeHtml(m)}</span>`).join('')
                                : '<span class="component-empty">Ninguno</span>'
                            }
                        </div>
                    </div>
                    
                    <div class="module-component-group">
                        <h4><i class="fas fa-route"></i> Rutas (${module.routes.length})</h4>
                        <div class="component-list">
                            ${module.routes.length > 0 
                                ? module.routes.map(r => `<span class="component-badge">${escapeHtml(r)}</span>`).join('')
                                : '<span class="component-empty">Ninguna</span>'
                            }
                        </div>
                    </div>
                    
                    <div class="module-component-group">
                        <h4><i class="fas fa-code"></i> Controladores (${module.controllers.length})</h4>
                        <div class="component-list">
                            ${module.controllers.length > 0 
                                ? module.controllers.map(c => `<span class="component-badge">${escapeHtml(c)}</span>`).join('')
                                : '<span class="component-empty">Ninguno</span>'
                            }
                        </div>
                    </div>
                </div>

                ${hasDependencies ? `
                    <div class="module-dependencies">
                        <h4><i class="fas fa-link"></i> Dependencias</h4>
                        <div class="dependency-list">
                            ${module.dependencies.map(dep => 
                                `<span class="dependency-badge">${escapeHtml(dep)}</span>`
                            ).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
    }).join('');
}

// Admin Panel Functions
let adminCurrentPage = 1;
let adminCurrentTab = 'users';

function initAdmin() {
    // Admin tabs
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.getAttribute('data-tab');
            switchAdminTab(tabName);
        });
    });

    // User management
    const btnCreateUser = document.getElementById('btnCreateUser');
    if (btnCreateUser) {
        btnCreateUser.addEventListener('click', () => openUserModal());
    }

    // User form
    const adminUserForm = document.getElementById('adminUserForm');
    if (adminUserForm) {
        adminUserForm.addEventListener('submit', handleUserSubmit);
    }

    // Profile form
    const adminProfileForm = document.getElementById('adminProfileForm');
    if (adminProfileForm) {
        adminProfileForm.addEventListener('submit', handleProfileSubmit);
    }

    // Password form
    const adminPasswordForm = document.getElementById('adminPasswordForm');
    if (adminPasswordForm) {
        adminPasswordForm.addEventListener('submit', handlePasswordSubmit);
    }

    // Filters with optimized debouncing
    const searchUsers = document.getElementById('adminSearchUsers');
    if (searchUsers) {
        searchUsers.addEventListener('input', () => {
            loadUsers(1, false); // Reset to page 1, use debounce
        });
    }

    const filterRole = document.getElementById('adminFilterRole');
    if (filterRole) {
        filterRole.addEventListener('change', () => {
            loadUsers(1, true); // Reset to page 1, immediate load
        });
    }

    const filterActive = document.getElementById('adminFilterActive');
    if (filterActive) {
        filterActive.addEventListener('change', () => {
            loadUsers(1, true); // Reset to page 1, immediate load
        });
    }

    // User selection for permissions
    const selectUserForPermissions = document.getElementById('adminSelectUserForPermissions');
    if (selectUserForPermissions) {
        selectUserForPermissions.addEventListener('change', (e) => {
            if (e.target.value) {
                loadUserPermissions(e.target.value);
            } else {
                document.getElementById('adminPermissionsContent').innerHTML = 
                    '<p class="admin-placeholder">Selecciona un usuario para gestionar sus permisos</p>';
            }
        });
    }

    // Stats refresh
    const btnRefreshStats = document.getElementById('btnRefreshStats');
    if (btnRefreshStats) {
        btnRefreshStats.addEventListener('click', loadStats);
    }

    // Modal close handlers
    const adminUserModalClose = document.getElementById('adminUserModalClose');
    if (adminUserModalClose) {
        adminUserModalClose.addEventListener('click', () => UI.hideModal());
    }

    const adminProfileModalClose = document.getElementById('adminProfileModalClose');
    if (adminProfileModalClose) {
        adminProfileModalClose.addEventListener('click', () => UI.hideModal());
    }

    const adminPasswordModalClose = document.getElementById('adminPasswordModalClose');
    if (adminPasswordModalClose) {
        adminPasswordModalClose.addEventListener('click', () => UI.hideModal());
    }

    // Cancel buttons
    document.getElementById('btnCancelUser')?.addEventListener('click', () => UI.hideModal());
    document.getElementById('btnCancelProfile')?.addEventListener('click', () => UI.hideModal());
    document.getElementById('btnCancelPassword')?.addEventListener('click', () => UI.hideModal());
}

function switchAdminTab(tabName) {
    adminCurrentTab = tabName;
    
    // Update tab buttons
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.classList.remove('active');
        if (tab.getAttribute('data-tab') === tabName) {
            tab.classList.add('active');
        }
    });

    // Update tab content
    document.querySelectorAll('.admin-tab-content').forEach(content => {
        content.classList.remove('active');
    });
    const activeContent = document.getElementById(`admin-tab-${tabName}`);
    if (activeContent) {
        activeContent.classList.add('active');
    }

    // Load data based on tab
    switch(tabName) {
        case 'users':
            loadUsers(1, true); // Load immediately when switching tabs
            break;
        case 'profiles':
            loadProfiles();
            break;
        case 'permissions':
            loadUsersForPermissions();
            break;
        case 'stats':
            loadStats();
            break;
    }
}

// Debounce timer for search
let loadUsersTimer = null;

async function loadUsers(page = 1, immediate = false) {
    adminCurrentPage = page;
    const container = document.getElementById('adminUsersList');
    if (!container) return;

    // Clear previous timer if debouncing
    if (loadUsersTimer && !immediate) {
        clearTimeout(loadUsersTimer);
    }

    const loadUsersData = async () => {
        // Show loading state immediately
        const loadingHtml = '<div class="loading-spinner"></div>';
        if (container.innerHTML !== loadingHtml) {
            container.innerHTML = loadingHtml;
        }

        try {
            const search = document.getElementById('adminSearchUsers')?.value || '';
            const role = document.getElementById('adminFilterRole')?.value || '';
            const active = document.getElementById('adminFilterActive')?.value || '';

            const params = { 
                page, 
                limit: 20, // Increased limit for better UX
                sortBy: 'createdAt',
                sortOrder: 'DESC'
            };
            if (search.trim()) params.search = search.trim();
            if (role) params.role = role;
            if (active) params.active = active;

            // Measure performance
            const startTime = performance.now();
            const response = await AdminUsersAPI.getAll(params);
            const loadTime = performance.now() - startTime;
            
            // Log if slow (for debugging)
            if (loadTime > 500) {
                console.warn(`User list loaded in ${loadTime.toFixed(2)}ms`);
            }

            const users = response.data || [];
            const pagination = response.pagination || {};

            // Use requestAnimationFrame for smooth rendering
            requestAnimationFrame(() => {
                renderUsers(users, pagination);
            });
        } catch (error) {
            UI.showToast('Error al cargar usuarios: ' + error.message, 'error');
            container.innerHTML = '<p class="error-message">Error al cargar usuarios</p>';
        }
    };

    // Debounce search to avoid too many requests
    if (immediate) {
        await loadUsersData();
    } else {
        loadUsersTimer = setTimeout(loadUsersData, 300);
    }
}

function renderUsers(users, pagination) {
    const container = document.getElementById('adminUsersList');
    if (!container) return;

    if (users.length === 0) {
        container.innerHTML = '<p class="no-data">No se encontraron usuarios</p>';
        const paginationContainer = document.getElementById('adminUsersPagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    // Use DocumentFragment for better performance
    const fragment = document.createDocumentFragment();
    const table = document.createElement('table');
    table.className = 'admin-table';
    
    // Build thead
    const thead = document.createElement('thead');
    thead.innerHTML = `
        <tr>
            <th>ID</th>
            <th>Nombre</th>
            <th>Email</th>
            <th>Rol</th>
            <th>Estado</th>
            <th>Fecha Creación</th>
            <th>Acciones</th>
        </tr>
    `;
    
    // Build tbody using DocumentFragment for better performance
    const tbody = document.createElement('tbody');
    const currentUserId = AppState.currentUser?.id;
    
    // Pre-format date to avoid repeated Date object creation
    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
    };
    
    // Build rows efficiently
    users.forEach(user => {
        const tr = document.createElement('tr');
        const isOwnAccount = user.id === currentUserId;
        
        tr.innerHTML = `
            <td>${user.id}</td>
            <td>${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td><span class="role-badge role-${user.role}">${user.role}</span></td>
            <td>
                <span class="status-badge ${user.active ? 'active' : 'inactive'}">
                    ${user.active ? 'Activo' : 'Inactivo'}
                </span>
            </td>
            <td>${formatDate(user.createdAt)}</td>
            <td class="action-buttons">
                <button class="btn-icon" onclick="editAdminUser(${user.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon" onclick="openAdminProfile(${user.id})" title="Perfil">
                    <i class="fas fa-user-circle"></i>
                </button>
                <button class="btn-icon" onclick="openAdminPassword(${user.id})" title="Contraseña">
                    <i class="fas fa-key"></i>
                </button>
                <button class="btn-icon" onclick="manageUserPermissions(${user.id})" title="Permisos">
                    <i class="fas fa-shield-alt"></i>
                </button>
                ${!isOwnAccount ? `
                    <button class="btn-icon btn-danger" onclick="deleteAdminUser(${user.id})" title="Eliminar">
                        <i class="fas fa-trash"></i>
                    </button>
                ` : ''}
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    table.appendChild(thead);
    table.appendChild(tbody);
    fragment.appendChild(table);
    
    // Clear and append in one operation
    container.innerHTML = '';
    container.appendChild(fragment);

    // Render pagination
    const paginationContainer = document.getElementById('adminUsersPagination');
    if (paginationContainer) {
        if (pagination.pages > 1) {
            renderPagination('adminUsersPagination', pagination, (page) => loadUsers(page, true));
        } else {
            paginationContainer.innerHTML = '';
        }
    }
}

async function openUserModal(userId = null) {
    const modal = document.getElementById('adminUserModal');
    const form = document.getElementById('adminUserForm');
    const title = document.getElementById('adminUserModalTitle');
    const passwordGroup = document.getElementById('adminUserPasswordGroup');
    const roleSelect = document.getElementById('adminUserRole');
    const isOwnAccount = userId && parseInt(userId) === AppState.currentUser?.id;

    if (userId) {
        // Edit mode
        title.innerHTML = '<i class="fas fa-user"></i> Editar Usuario';
        passwordGroup.style.display = 'none';
        document.getElementById('adminUserPassword').required = false;

        try {
            const response = await AdminUsersAPI.getById(userId);
            const user = response.data;
            document.getElementById('adminUserId').value = user.id;
            document.getElementById('adminUserName').value = user.name;
            document.getElementById('adminUserEmail').value = user.email;
            document.getElementById('adminUserRole').value = user.role;
            document.getElementById('adminUserActive').checked = user.active;

            // Disable role change if editing own account
            if (isOwnAccount) {
                roleSelect.disabled = true;
                roleSelect.title = 'No puedes cambiar tu propio rol';
                const roleHelp = document.createElement('small');
                roleHelp.className = 'form-help';
                roleHelp.style.color = 'var(--warning-color)';
                roleHelp.textContent = 'No puedes cambiar tu propio rol';
                roleHelp.id = 'roleHelpText';
                
                // Remove existing help text if any
                const existingHelp = document.getElementById('roleHelpText');
                if (existingHelp) existingHelp.remove();
                
                // Add help text after role select
                roleSelect.parentNode.appendChild(roleHelp);
            } else {
                roleSelect.disabled = false;
                roleSelect.title = '';
                const existingHelp = document.getElementById('roleHelpText');
                if (existingHelp) existingHelp.remove();
            }
        } catch (error) {
            UI.showToast('Error al cargar usuario: ' + error.message, 'error');
            return;
        }
    } else {
        // Create mode
        title.innerHTML = '<i class="fas fa-user"></i> Nuevo Usuario';
        passwordGroup.style.display = 'block';
        document.getElementById('adminUserPassword').required = true;
        roleSelect.disabled = false;
        roleSelect.title = '';
        const existingHelp = document.getElementById('roleHelpText');
        if (existingHelp) existingHelp.remove();
        form.reset();
        document.getElementById('adminUserId').value = '';
        document.getElementById('adminUserActive').checked = true;
    }

    UI.showModal('adminUserModal');
}

async function handleUserSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const userId = document.getElementById('adminUserId').value;
    const isEditing = !!userId;
    const isOwnAccount = userId && parseInt(userId) === AppState.currentUser?.id;

    const userData = {
        name: document.getElementById('adminUserName').value.trim(),
        email: document.getElementById('adminUserEmail').value.trim(),
        role: document.getElementById('adminUserRole').value,
        active: document.getElementById('adminUserActive').checked
    };

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userData.email)) {
        UI.showToast('Por favor ingresa un email válido', 'error');
        return;
    }

    // Validate name
    if (!userData.name || userData.name.length < 2) {
        UI.showToast('El nombre debe tener al menos 2 caracteres', 'error');
        return;
    }

    if (!isEditing) {
        // Create mode - password is required
        const password = document.getElementById('adminUserPassword').value;
        if (!password || password.length < 6) {
            UI.showToast('La contraseña es requerida y debe tener al menos 6 caracteres', 'error');
            return;
        }
        userData.password = password;
    }

    // Warn if changing own role
    if (isEditing && isOwnAccount && userData.role !== AppState.currentUser.role) {
        if (!confirm('No puedes cambiar tu propio rol. ¿Deseas continuar?')) {
            document.getElementById('adminUserRole').value = AppState.currentUser.role;
            return;
        }
    }

    try {
        if (isEditing) {
            await AdminUsersAPI.update(userId, userData);
            UI.showToast('Usuario actualizado exitosamente', 'success');
            
            // If editing own account, update AppState and localStorage
            if (isOwnAccount) {
                const updatedResponse = await AdminUsersAPI.getById(userId);
                const updatedUser = updatedResponse.data;
                AppState.currentUser = updatedUser;
                TokenManager.setUser(updatedUser);
                updateNavForAuth();
            }
        } else {
            await AdminUsersAPI.create(userData);
            UI.showToast('Usuario creado exitosamente', 'success');
        }
        UI.hideModal();
        loadUsers(adminCurrentPage);
    } catch (error) {
        UI.showToast('Error: ' + error.message, 'error');
    }
}

async function deleteAdminUser(userId) {
    if (!confirm('¿Estás seguro de eliminar este usuario?')) return;

    try {
        await AdminUsersAPI.delete(userId);
        UI.showToast('Usuario eliminado exitosamente', 'success');
        loadUsers(adminCurrentPage);
    } catch (error) {
        UI.showToast('Error: ' + error.message, 'error');
    }
}

async function editAdminUser(userId) {
    openUserModal(userId);
}

async function loadProfiles() {
    const container = document.getElementById('adminProfilesList');
    if (!container) return;

    container.innerHTML = '<div class="loading-spinner"></div>';

    try {
        // Load all users first
        const usersResponse = await AdminUsersAPI.getAll({ limit: 1000 });
        const users = usersResponse.data || [];

        // Load profiles for each user
        const profilesData = [];
        for (const user of users) {
            try {
                const profileResponse = await AdminProfilesAPI.get(user.id);
                profilesData.push({
                    user,
                    profile: profileResponse.data
                });
            } catch (error) {
                // User might not have a profile
                profilesData.push({
                    user,
                    profile: null
                });
            }
        }

        renderProfiles(profilesData);
    } catch (error) {
        UI.showToast('Error al cargar perfiles: ' + error.message, 'error');
        container.innerHTML = '<p class="error-message">Error al cargar perfiles</p>';
    }
}

function renderProfiles(profilesData) {
    const container = document.getElementById('adminProfilesList');
    if (!container) return;

    if (profilesData.length === 0) {
        container.innerHTML = '<p class="no-data">No se encontraron perfiles</p>';
        return;
    }

    container.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>Usuario</th>
                    <th>Email</th>
                    <th>Organización</th>
                    <th>Teléfono</th>
                    <th>Ciudad</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${profilesData.map(({ user, profile }) => `
                    <tr>
                        <td>${escapeHtml(user.name)}</td>
                        <td>${escapeHtml(user.email)}</td>
                        <td>${profile?.organization || '-'}</td>
                        <td>${profile?.phone || '-'}</td>
                        <td>${profile?.city || '-'}</td>
                        <td class="action-buttons">
                            <button class="btn-icon" onclick="openAdminProfile(${user.id})" title="Editar Perfil">
                                <i class="fas fa-edit"></i>
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

async function openAdminProfile(userId) {
    const modal = document.getElementById('adminProfileModal');
    const form = document.getElementById('adminProfileForm');
    document.getElementById('adminProfileUserId').value = userId;

    try {
        const response = await AdminProfilesAPI.get(userId);
        const profile = response.data;

        if (profile && profile.userId) {
            // Profile exists
            document.getElementById('adminProfilePhone').value = profile.phone || '';
            document.getElementById('adminProfileAddress').value = profile.address || '';
            document.getElementById('adminProfileCity').value = profile.city || '';
            document.getElementById('adminProfileCountry').value = profile.country || '';
            document.getElementById('adminProfilePostalCode').value = profile.postalCode || '';
            document.getElementById('adminProfileOrganization').value = profile.organization || '';
            document.getElementById('adminProfilePosition').value = profile.position || '';
            document.getElementById('adminProfileBio').value = profile.bio || '';
            document.getElementById('adminProfileTimezone').value = profile.timezone || 'UTC';
            document.getElementById('adminProfileLanguage').value = profile.language || 'es';
        } else {
            // New profile
            form.reset();
            document.getElementById('adminProfileTimezone').value = 'UTC';
            document.getElementById('adminProfileLanguage').value = 'es';
        }

        UI.showModal('adminProfileModal');
    } catch (error) {
        UI.showToast('Error al cargar perfil: ' + error.message, 'error');
    }
}

async function handleProfileSubmit(e) {
    e.preventDefault();
    const userId = document.getElementById('adminProfileUserId').value;

    const profileData = {
        phone: document.getElementById('adminProfilePhone').value,
        address: document.getElementById('adminProfileAddress').value,
        city: document.getElementById('adminProfileCity').value,
        country: document.getElementById('adminProfileCountry').value,
        postalCode: document.getElementById('adminProfilePostalCode').value,
        organization: document.getElementById('adminProfileOrganization').value,
        position: document.getElementById('adminProfilePosition').value,
        bio: document.getElementById('adminProfileBio').value,
        timezone: document.getElementById('adminProfileTimezone').value,
        language: document.getElementById('adminProfileLanguage').value
    };

    try {
        await AdminProfilesAPI.upsert(userId, profileData);
        UI.showToast('Perfil guardado exitosamente', 'success');
        UI.hideModal();
        if (adminCurrentTab === 'profiles') {
            loadProfiles();
        }
    } catch (error) {
        UI.showToast('Error: ' + error.message, 'error');
    }
}

async function openAdminPassword(userId) {
    const modal = document.getElementById('adminPasswordModal');
    document.getElementById('adminPasswordUserId').value = userId;

    const isOwnAccount = userId === AppState.currentUser?.id;
    const currentPasswordGroup = document.getElementById('adminCurrentPasswordGroup');
    
    if (isOwnAccount) {
        currentPasswordGroup.style.display = 'block';
        document.getElementById('adminCurrentPassword').required = true;
    } else {
        currentPasswordGroup.style.display = 'none';
        document.getElementById('adminCurrentPassword').required = false;
    }

    document.getElementById('adminPasswordForm').reset();
    UI.showModal('adminPasswordModal');
}

async function handlePasswordSubmit(e) {
    e.preventDefault();
    const userId = parseInt(document.getElementById('adminPasswordUserId').value);
    const newPassword = document.getElementById('adminNewPassword').value;
    const confirmPassword = document.getElementById('adminConfirmPassword').value;

    if (newPassword !== confirmPassword) {
        UI.showToast('Las contraseñas no coinciden', 'error');
        return;
    }

    if (newPassword.length < 6) {
        UI.showToast('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }

    try {
        const isOwnAccount = userId === AppState.currentUser?.id;
        const passwordData = { newPassword };

        if (isOwnAccount) {
            passwordData.currentPassword = document.getElementById('adminCurrentPassword').value;
        }

        await AdminPasswordsAPI.update(userId, passwordData);
        UI.showToast('Contraseña actualizada exitosamente', 'success');
        UI.hideModal();
    } catch (error) {
        UI.showToast('Error: ' + error.message, 'error');
    }
}

async function loadUsersForPermissions() {
    const select = document.getElementById('adminSelectUserForPermissions');
    if (!select) return;

    try {
        const response = await AdminUsersAPI.getAll({ limit: 1000 });
        const users = response.data || [];

        select.innerHTML = '<option value="">Seleccionar usuario...</option>' +
            users.map(user => 
                `<option value="${user.id}">${escapeHtml(user.name)} (${escapeHtml(user.email)})</option>`
            ).join('');
    } catch (error) {
        UI.showToast('Error al cargar usuarios: ' + error.message, 'error');
    }
}

async function loadUserPermissions(userId) {
    const container = document.getElementById('adminPermissionsContent');
    if (!container) return;

    container.innerHTML = '<div class="loading-spinner"></div>';

    try {
        const [modulesResponse, permissionsResponse] = await Promise.all([
            AdminModulePermissionsAPI.getAvailableModules(),
            AdminModulePermissionsAPI.getUserPermissions(userId)
        ]);

        const modules = modulesResponse.data || [];
        const permissions = permissionsResponse.data || [];
        const permissionsMap = {};
        permissions.forEach(p => {
            permissionsMap[p.moduleName] = p;
        });

        renderPermissions(modules, permissionsMap, userId);
    } catch (error) {
        UI.showToast('Error al cargar permisos: ' + error.message, 'error');
        container.innerHTML = '<p class="error-message">Error al cargar permisos</p>';
    }
}

function renderPermissions(modules, permissionsMap, userId) {
    const container = document.getElementById('adminPermissionsContent');
    if (!container) return;

    container.innerHTML = `
        <div class="permissions-grid">
            ${modules.map(module => {
                const perm = permissionsMap[module.name] || {
                    moduleName: module.name,
                    canRead: false,
                    canCreate: false,
                    canUpdate: false,
                    canDelete: false,
                    canManage: false
                };

                return `
                    <div class="permission-card">
                        <div class="permission-card-header">
                            <h4>${escapeHtml(module.name)}</h4>
                            <span class="module-description">${escapeHtml(module.description || '')}</span>
                        </div>
                        <div class="permission-controls">
                            <label class="permission-checkbox">
                                <input type="checkbox" 
                                    ${perm.canRead ? 'checked' : ''} 
                                    onchange="updatePermission(${userId}, '${module.name}', 'canRead', this.checked)">
                                <span>Leer</span>
                            </label>
                            <label class="permission-checkbox">
                                <input type="checkbox" 
                                    ${perm.canCreate ? 'checked' : ''} 
                                    onchange="updatePermission(${userId}, '${module.name}', 'canCreate', this.checked)">
                                <span>Crear</span>
                            </label>
                            <label class="permission-checkbox">
                                <input type="checkbox" 
                                    ${perm.canUpdate ? 'checked' : ''} 
                                    onchange="updatePermission(${userId}, '${module.name}', 'canUpdate', this.checked)">
                                <span>Actualizar</span>
                            </label>
                            <label class="permission-checkbox">
                                <input type="checkbox" 
                                    ${perm.canDelete ? 'checked' : ''} 
                                    onchange="updatePermission(${userId}, '${module.name}', 'canDelete', this.checked)">
                                <span>Eliminar</span>
                            </label>
                            <label class="permission-checkbox">
                                <input type="checkbox" 
                                    ${perm.canManage ? 'checked' : ''} 
                                    onchange="updatePermission(${userId}, '${module.name}', 'canManage', this.checked)">
                                <span>Gestionar</span>
                            </label>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

async function updatePermission(userId, moduleName, permission, value) {
    try {
        // Get current permissions
        const response = await AdminModulePermissionsAPI.getUserPermissions(userId);
        const permissions = response.data || [];
        const currentPerm = permissions.find(p => p.moduleName === moduleName);

        const permissionData = currentPerm ? {
            canRead: currentPerm.canRead,
            canCreate: currentPerm.canCreate,
            canUpdate: currentPerm.canUpdate,
            canDelete: currentPerm.canDelete,
            canManage: currentPerm.canManage
        } : {
            canRead: false,
            canCreate: false,
            canUpdate: false,
            canDelete: false,
            canManage: false
        };

        permissionData[permission] = value;

        await AdminModulePermissionsAPI.upsert(userId, moduleName, permissionData);
        UI.showToast('Permiso actualizado', 'success');
    } catch (error) {
        UI.showToast('Error: ' + error.message, 'error');
        // Reload to revert checkbox
        loadUserPermissions(userId);
    }
}

async function manageUserPermissions(userId) {
    switchAdminTab('permissions');
    document.getElementById('adminSelectUserForPermissions').value = userId;
    loadUserPermissions(userId);
}

async function loadStats() {
    const container = document.getElementById('adminStatsContent');
    if (!container) return;

    container.innerHTML = '<div class="loading-spinner"></div>';

    try {
        const response = await AdminUsersAPI.getStats();
        const stats = response.data || {};

        renderStats(stats);
    } catch (error) {
        UI.showToast('Error al cargar estadísticas: ' + error.message, 'error');
        container.innerHTML = '<p class="error-message">Error al cargar estadísticas</p>';
    }
}

function renderStats(stats) {
    const container = document.getElementById('adminStatsContent');
    if (!container) return;

    const roleStats = stats.byRole || {};

    container.innerHTML = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon"><i class="fas fa-users"></i></div>
                <div class="stat-content">
                    <h3>${stats.total || 0}</h3>
                    <p>Total de Usuarios</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon"><i class="fas fa-user-check"></i></div>
                <div class="stat-content">
                    <h3>${stats.active || 0}</h3>
                    <p>Usuarios Activos</p>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon"><i class="fas fa-user-times"></i></div>
                <div class="stat-content">
                    <h3>${stats.inactive || 0}</h3>
                    <p>Usuarios Inactivos</p>
                </div>
            </div>
        </div>
        <div class="role-stats-section">
            <h3>Usuarios por Rol</h3>
            <div class="role-stats-grid">
                <div class="role-stat-item">
                    <span class="role-badge role-admin">Admin</span>
                    <strong>${roleStats.admin || 0}</strong>
                </div>
                <div class="role-stat-item">
                    <span class="role-badge role-user">Usuario</span>
                    <strong>${roleStats.user || 0}</strong>
                </div>
                <div class="role-stat-item">
                    <span class="role-badge role-viewer">Visualizador</span>
                    <strong>${roleStats.viewer || 0}</strong>
                </div>
            </div>
        </div>
    `;
}

function renderPagination(containerId, pagination, callback) {
    const container = document.getElementById(containerId);
    if (!container || pagination.pages <= 1) {
        if (container) container.innerHTML = '';
        return;
    }

    let html = '<div class="pagination-controls">';
    
    // Previous button
    if (pagination.page > 1) {
        html += `<button class="btn btn-sm" onclick="${callback.name}(${pagination.page - 1})">Anterior</button>`;
    }

    // Page numbers
    for (let i = 1; i <= pagination.pages; i++) {
        if (i === pagination.page) {
            html += `<span class="pagination-current">${i}</span>`;
        } else if (i === 1 || i === pagination.pages || (i >= pagination.page - 2 && i <= pagination.page + 2)) {
            html += `<button class="btn btn-sm" onclick="${callback.name}(${i})">${i}</button>`;
        } else if (i === pagination.page - 3 || i === pagination.page + 3) {
            html += `<span class="pagination-ellipsis">...</span>`;
        }
    }

    // Next button
    if (pagination.page < pagination.pages) {
        html += `<button class="btn btn-sm" onclick="${callback.name}(${pagination.page + 1})">Siguiente</button>`;
    }

    html += '</div>';
    container.innerHTML = html;
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Make admin functions globally available
window.editAdminUser = editAdminUser;
window.deleteAdminUser = deleteAdminUser;
window.openAdminProfile = openAdminProfile;
window.openAdminPassword = openAdminPassword;
window.manageUserPermissions = manageUserPermissions;
window.updatePermission = updatePermission;

// Initialize app
function initApp() {
    // Check if user is logged in
    AppState.currentUser = TokenManager.getUser();
    
    // Always update navigation (even if not logged in, to show/hide correct elements)
    updateNavForAuth();

    // Initialize navigation
    initNavigation();
    initAuth();
    initLayers();
    initMetadata();
    initVectorTiles();
    initDatabases();
    initModules();
    initAdmin();

    // Handle hash navigation
    const hash = window.location.hash.slice(1) || 'login';
    navigateToPage(hash);

    // Handle browser back/forward
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.slice(1) || 'login';
        navigateToPage(hash);
    });
}

// Make functions available globally for onclick handlers
window.editLayer = editLayer;
window.deleteLayer = deleteLayer;
window.toggleLayerPublic = toggleLayerPublic;
window.viewLayer = viewLayer;
window.manageLayerMetadata = manageLayerMetadata;
window.manageVectorTiles = manageVectorTiles;
window.editDatabaseConnection = editDatabaseConnection;
window.deleteDatabaseConnection = deleteDatabaseConnection;
window.testDatabaseConnectionById = testDatabaseConnectionById;
window.openLayerModal = openLayerModal;

// Start app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

