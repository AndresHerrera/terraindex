// API Configuration
const API_BASE_URL = window.location.origin + '/api';

// Token management
const TokenManager = {
    getToken: () => localStorage.getItem('token'),
    setToken: (token) => localStorage.setItem('token', token),
    removeToken: () => localStorage.removeItem('token'),
    getUser: () => {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    },
    setUser: (user) => localStorage.setItem('user', JSON.stringify(user)),
    removeUser: () => localStorage.removeItem('user')
};

// API Request helper
async function apiRequest(endpoint, options = {}) {
    const token = TokenManager.getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Error en la solicitud');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Auth API
const AuthAPI = {
    login: async (email, password) => {
        const data = await apiRequest('/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        TokenManager.setToken(data.data.token);
        TokenManager.setUser(data.data.user);
        return data;
    },

    register: async (name, email, password) => {
        const data = await apiRequest('/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
        });
        TokenManager.setToken(data.data.token);
        TokenManager.setUser(data.data.user);
        return data;
    },

    getProfile: async () => {
        return await apiRequest('/profile');
    },

    logout: () => {
        TokenManager.removeToken();
        TokenManager.removeUser();
    }
};

// Layers API
const LayersAPI = {
    getAll: async (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return await apiRequest(`/layers${queryString ? '?' + queryString : ''}`);
    },

    getById: async (id) => {
        return await apiRequest(`/layers/${id}`);
    },

    create: async (layerData, isFormData = false) => {
        const token = TokenManager.getToken();
        const headers = {};
        
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        if (isFormData) {
            // Don't set Content-Type for FormData, browser will set it with boundary
            return await fetch(`${API_BASE_URL}/layers`, {
                method: 'POST',
                headers,
                body: layerData
            }).then(res => res.json());
        } else {
            headers['Content-Type'] = 'application/json';
            return await apiRequest('/layers', {
                method: 'POST',
                headers,
                body: JSON.stringify(layerData)
            });
        }
    },

    update: async (id, layerData, isFormData = false) => {
        const token = TokenManager.getToken();
        const headers = {};
        
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        if (isFormData) {
            // Don't set Content-Type for FormData, browser will set it with boundary
            return await fetch(`${API_BASE_URL}/layers/${id}`, {
                method: 'PUT',
                headers,
                body: layerData
            }).then(res => res.json());
        } else {
            headers['Content-Type'] = 'application/json';
            return await apiRequest(`/layers/${id}`, {
                method: 'PUT',
                headers,
                body: JSON.stringify(layerData)
            });
        }
    },

    delete: async (id) => {
        return await apiRequest(`/layers/${id}`, {
            method: 'DELETE'
        });
    },

    addFeature: async (layerId, feature) => {
        return await apiRequest(`/layers/${layerId}/features`, {
            method: 'POST',
            body: JSON.stringify(feature)
        });
    },

    updateFeature: async (layerId, featureIndex, feature) => {
        return await apiRequest(`/layers/${layerId}/features/${featureIndex}`, {
            method: 'PUT',
            body: JSON.stringify(feature)
        });
    },

    deleteFeature: async (layerId, featureIndex) => {
        return await apiRequest(`/layers/${layerId}/features/${featureIndex}`, {
            method: 'DELETE'
        });
    }
};

// Maps API
const MapsAPI = {
    getAll: async (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return await apiRequest(`/maps${queryString ? '?' + queryString : ''}`);
    },

    getById: async (id) => {
        return await apiRequest(`/maps/${id}`);
    },

    create: async (mapData) => {
        return await apiRequest('/maps', {
            method: 'POST',
            body: JSON.stringify(mapData)
        });
    },

    update: async (id, mapData) => {
        return await apiRequest(`/maps/${id}`, {
            method: 'PUT',
            body: JSON.stringify(mapData)
        });
    },

    delete: async (id) => {
        return await apiRequest(`/maps/${id}`, {
            method: 'DELETE'
        });
    },

    addLayer: async (mapId, layerData) => {
        return await apiRequest(`/maps/${mapId}/layers`, {
            method: 'POST',
            body: JSON.stringify(layerData)
        });
    },

    removeLayer: async (mapId, layerId) => {
        return await apiRequest(`/maps/${mapId}/layers/${layerId}`, {
            method: 'DELETE'
        });
    }
};

// Metadata API
const MetadataAPI = {
    getAll: async (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return await apiRequest(`/metadata${queryString ? '?' + queryString : ''}`);
    },

    getById: async (id) => {
        return await apiRequest(`/metadata/${id}`);
    },

    getByLayerId: async (layerId) => {
        return await apiRequest(`/metadata/layer/${layerId}`);
    },

    getNTC5661: async (id, format = 'json') => {
        const token = TokenManager.getToken();
        const headers = {};
        
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const url = `${API_BASE_URL}/metadata/ntc5661/${id}${format === 'xml' ? '?format=xml' : ''}`;
        const response = await fetch(url, { headers });
        
        if (format === 'xml') {
            return await response.text();
        }
        
        return await response.json();
    },

    create: async (metadataData) => {
        return await apiRequest('/metadata', {
            method: 'POST',
            body: JSON.stringify(metadataData)
        });
    },

    createForLayer: async (layerId, metadataData) => {
        return await apiRequest(`/metadata/layer/${layerId}`, {
            method: 'POST',
            body: JSON.stringify(metadataData)
        });
    },

    update: async (id, metadataData) => {
        return await apiRequest(`/metadata/${id}`, {
            method: 'PUT',
            body: JSON.stringify(metadataData)
        });
    },

    delete: async (id) => {
        return await apiRequest(`/metadata/${id}`, {
            method: 'DELETE'
        });
    },

    regenerate: async (id) => {
        return await apiRequest(`/metadata/${id}/regenerate`, {
            method: 'POST'
        });
    }
};

// VectorTiles API
const VectorTilesAPI = {
    getConfig: async (layerId) => {
        return await apiRequest(`/vectortiles/config/${layerId}`);
    },

    updateConfig: async (layerId, configData) => {
        return await apiRequest(`/vectortiles/config/${layerId}`, {
            method: 'PUT',
            body: JSON.stringify(configData)
        });
    },

    getTileJson: async (layerId, token = null) => {
        const queryString = token ? `?token=${token}` : '';
        return await apiRequest(`/vectortiles/tilejson/${layerId}${queryString}`);
    },

    clearCache: async (layerId) => {
        return await apiRequest(`/vectortiles/cache/${layerId}/clear`, {
            method: 'POST'
        });
    }
};

// Database Connections API
const DatabaseConnectionsAPI = {
    getAll: async () => {
        return await apiRequest('/databases');
    },
    getById: async (id) => {
        return await apiRequest(`/databases/${id}`);
    },
    create: async (data) => {
        return await apiRequest('/databases', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    },
    update: async (id, data) => {
        return await apiRequest(`/databases/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    },
    delete: async (id) => {
        return await apiRequest(`/databases/${id}`, {
            method: 'DELETE'
        });
    },
    test: async (id) => {
        return await apiRequest(`/databases/${id}/test`);
    },
    getTables: async (id) => {
        return await apiRequest(`/databases/${id}/tables`);
    }
};

// Modules API
const ModulesAPI = {
    getAll: async () => {
        return await apiRequest('/modules');
    }
};

// Admin API - User Management
const AdminUsersAPI = {
    getAll: async (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return await apiRequest(`/admin/users${queryString ? '?' + queryString : ''}`);
    },
    getById: async (id) => {
        return await apiRequest(`/admin/users/${id}`);
    },
    getStats: async () => {
        return await apiRequest('/admin/users/stats');
    },
    create: async (userData) => {
        return await apiRequest('/admin/users', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    },
    update: async (id, userData) => {
        return await apiRequest(`/admin/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(userData)
        });
    },
    delete: async (id) => {
        return await apiRequest(`/admin/users/${id}`, {
            method: 'DELETE'
        });
    }
};

// Admin API - Profiles
const AdminProfilesAPI = {
    get: async (userId) => {
        return await apiRequest(`/admin/profiles/${userId}`);
    },
    upsert: async (userId, profileData) => {
        return await apiRequest(`/admin/profiles/${userId}`, {
            method: 'PUT',
            body: JSON.stringify(profileData)
        });
    },
    delete: async (userId) => {
        return await apiRequest(`/admin/profiles/${userId}`, {
            method: 'DELETE'
        });
    }
};

// Admin API - Passwords
const AdminPasswordsAPI = {
    update: async (userId, passwordData) => {
        return await apiRequest(`/admin/passwords/${userId}`, {
            method: 'PUT',
            body: JSON.stringify(passwordData)
        });
    },
    reset: async (userId, newPassword) => {
        return await apiRequest(`/admin/passwords/${userId}/reset`, {
            method: 'POST',
            body: JSON.stringify({ newPassword })
        });
    }
};

// Admin API - Module Permissions
const AdminModulePermissionsAPI = {
    getAvailableModules: async () => {
        return await apiRequest('/admin/module-permissions/modules');
    },
    getUserPermissions: async (userId) => {
        return await apiRequest(`/admin/module-permissions/${userId}`);
    },
    upsert: async (userId, moduleName, permissionData) => {
        return await apiRequest(`/admin/module-permissions/${userId}/${moduleName}`, {
            method: 'PUT',
            body: JSON.stringify(permissionData)
        });
    },
    bulkUpdate: async (userId, permissions) => {
        return await apiRequest(`/admin/module-permissions/${userId}/bulk`, {
            method: 'PUT',
            body: JSON.stringify({ permissions })
        });
    },
    delete: async (userId, moduleName) => {
        return await apiRequest(`/admin/module-permissions/${userId}/${moduleName}`, {
            method: 'DELETE'
        });
    }
};

