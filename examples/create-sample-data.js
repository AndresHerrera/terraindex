/**
 * Script de ejemplo para crear datos de muestra
 * Ejecutar: node examples/create-sample-data.js
 */

require('dotenv').config();
const { sequelize, testConnection } = require('../core/database');
const User = require('../modules/base/models/user.model');
const Layer = require('../modules/layers/models/layer.model');
const Feature = require('../modules/layers/models/feature.model');
const Map = require('../modules/maps/models/map.model');
const MapLayer = require('../modules/maps/models/map-layer.model');

// Load associations
require('../core/associations');

const createSampleData = async () => {
  try {
    // Conectar a PostgreSQL
    await testConnection();
    console.log('Connected to PostgreSQL');

    // Sync models
    await sequelize.sync({ alter: false });

    // Crear usuario admin
    let admin = await User.findOne({ where: { email: 'admin@oddo-gis.com' } });
    if (!admin) {
      admin = await User.create({
        name: 'Administrator',
        email: 'admin@oddo-gis.com',
        password: 'admin123',
        role: 'admin'
      });
      console.log('✓ Admin user created');
    } else {
      console.log('✓ Admin user already exists');
    }

    // Crear usuario normal
    let user = await User.findOne({ where: { email: 'user@oddo-gis.com' } });
    if (!user) {
      user = await User.create({
        name: 'Test User',
        email: 'user@oddo-gis.com',
        password: 'user123',
        role: 'user'
      });
      console.log('✓ Test user created');
    } else {
      console.log('✓ Test user already exists');
    }

    // Crear capa de ciudades
    let citiesLayer = await Layer.findOne({ where: { name: 'Ciudades Principales' } });
    if (!citiesLayer) {
      citiesLayer = await Layer.create({
        name: 'Ciudades Principales',
        description: 'Capas de ciudades principales del mundo',
        type: 'vector',
        geometryType: 'Point',
        style: {
          color: '#3388ff',
          radius: 8,
          fillColor: '#3388ff',
          fillOpacity: 0.5
        },
        visible: true,
        opacity: 1,
        zIndex: 0,
        ownerId: admin.id,
        public: true,
        tags: ['cities', 'world']
      });

      // Crear features
      const citiesFeatures = [
        {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [-74.006, 40.7128]
          },
          properties: {
            name: 'New York',
            country: 'USA',
            population: 8336817
          }
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [-122.4194, 37.7749]
          },
          properties: {
            name: 'San Francisco',
            country: 'USA',
            population: 873965
          }
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [-0.1276, 51.5074]
          },
          properties: {
            name: 'London',
            country: 'UK',
            population: 8982000
          }
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [2.3522, 48.8566]
          },
          properties: {
            name: 'Paris',
            country: 'France',
            population: 2161000
          }
        }
      ];

      for (const featureData of citiesFeatures) {
        await Feature.create({
          ...featureData,
          layerId: citiesLayer.id
        });
      }

      await citiesLayer.calculateBounds();
      console.log('✓ Cities layer created');
    } else {
      console.log('✓ Cities layer already exists');
    }

    // Crear capa de países (polígonos)
    let countriesLayer = await Layer.findOne({ where: { name: 'Países' } });
    if (!countriesLayer) {
      countriesLayer = await Layer.create({
        name: 'Países',
        description: 'Capas de países (ejemplo simplificado)',
        type: 'vector',
        geometryType: 'Polygon',
        style: {
          color: '#ff7800',
          fillColor: '#ff7800',
          fillOpacity: 0.3,
          weight: 2
        },
        visible: true,
        opacity: 1,
        zIndex: 0,
        ownerId: admin.id,
        public: true,
        tags: ['countries', 'boundaries']
      });

      // Crear feature de ejemplo
      await Feature.create({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [-10, 35],
            [10, 35],
            [10, 55],
            [-10, 55],
            [-10, 35]
          ]]
        },
        properties: {
          name: 'España',
          code: 'ES'
        },
        layerId: countriesLayer.id
      });

      await countriesLayer.calculateBounds();
      console.log('✓ Countries layer created');
    } else {
      console.log('✓ Countries layer already exists');
    }

    // Crear mapa de ejemplo
    let sampleMap = await Map.findOne({ where: { name: 'Mapa Mundial' } });
    if (!sampleMap) {
      sampleMap = await Map.create({
        name: 'Mapa Mundial',
        description: 'Mapa con ciudades y países',
        center: {
          type: 'Point',
          coordinates: [0, 20]
        },
        zoom: 3,
        baseLayer: 'osm',
        ownerId: admin.id,
        public: true,
        tags: ['world', 'sample']
      });

      // Agregar capas al mapa
      await MapLayer.create({
        mapId: sampleMap.id,
        layerId: countriesLayer.id,
        visible: true,
        opacity: 0.5,
        zIndex: 0
      });

      await MapLayer.create({
        mapId: sampleMap.id,
        layerId: citiesLayer.id,
        visible: true,
        opacity: 1,
        zIndex: 1
      });

      console.log('✓ Sample map created');
    } else {
      console.log('✓ Sample map already exists');
    }

    console.log('\n✓ Sample data created successfully!');
    console.log('\nYou can now login with:');
    console.log('  Admin: admin@oddo-gis.com / admin123');
    console.log('  User:  user@oddo-gis.com / user123');

  } catch (error) {
    console.error('Error creating sample data:', error);
  } finally {
    await sequelize.close();
    console.log('Database connection closed');
  }
};

createSampleData();
