const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const Metadata = sequelize.define('Metadata', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  layerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    references: {
      model: 'layers',
      key: 'id'
    },
    field: 'layer_id',
    onDelete: 'CASCADE'
  },
  // Identificación (NTC 5661)
  title: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Metadata title is required' }
    }
  },
  abstract: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  purpose: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  keywords: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: []
  },
  topicCategory: {
    type: DataTypes.ENUM(
      'farming', 'biota', 'boundaries', 'climatologyMeteorologyAtmosphere',
      'economy', 'elevation', 'environment', 'geoscientificInformation',
      'health', 'imageryBaseMapsEarthCover', 'intelligenceMilitary',
      'inlandWaters', 'location', 'oceans', 'planningCadastre',
      'society', 'structure', 'transportation', 'utilitiesCommunication'
    ),
    allowNull: true,
    field: 'topic_category'
  },
  // Información de contacto
  contactOrganization: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'contact_organization'
  },
  contactPerson: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'contact_person'
  },
  contactPosition: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'contact_position'
  },
  contactPhone: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'contact_phone'
  },
  contactEmail: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      isEmail: { msg: 'Contact email must be a valid email' }
    },
    field: 'contact_email'
  },
  contactAddress: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'contact_address'
  },
  // Referencia espacial
  spatialReferenceSystem: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'EPSG:4326',
    field: 'spatial_reference_system'
  },
  spatialExtent: {
    type: DataTypes.JSONB,
    allowNull: true,
    field: 'spatial_extent'
  },
  // Calidad de datos
  lineage: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  dataQuality: {
    type: DataTypes.JSONB,
    defaultValue: {},
    field: 'data_quality'
  },
  // Distribución
  distributionFormat: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'distribution_format'
  },
  distributionUrl: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: {
      isUrl: { msg: 'Distribution URL must be a valid URL' }
    },
    field: 'distribution_url'
  },
  // Restricciones
  accessConstraints: {
    type: DataTypes.ENUM('copyright', 'patent', 'patentPending', 'trademark', 'license', 'intellectualPropertyRights', 'restricted', 'otherRestrictions', 'unrestricted', 'none'),
    allowNull: true,
    defaultValue: 'unrestricted',
    field: 'access_constraints'
  },
  useConstraints: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'use_constraints'
  },
  // Información adicional
  language: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'spa'
  },
  characterSet: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'utf8',
    field: 'character_set'
  },
  dateCreated: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'date_created'
  },
  dateModified: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'date_modified'
  },
  datePublished: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'date_published'
  },
  // Metadatos adicionales en formato JSONB para flexibilidad
  additionalMetadata: {
    type: DataTypes.JSONB,
    defaultValue: {},
    field: 'additional_metadata'
  },
  // Estado del metadato
  status: {
    type: DataTypes.ENUM('draft', 'published', 'archived'),
    defaultValue: 'draft'
  },
  // Versión del metadato
  metadataVersion: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: '1.0',
    field: 'metadata_version'
  }
}, {
  tableName: 'metadata',
  timestamps: true,
  indexes: [
    { fields: ['layer_id'] },
    { fields: ['status'] },
    { fields: ['topic_category'] }
  ]
});

// Instance method to generate NTC 5661 compliant metadata
Metadata.prototype.toNTC5661 = function() {
  return {
    metadataStandard: 'NTC 5661',
    metadataStandardVersion: '1.0',
    metadataLanguage: this.language || 'spa',
    metadataCharacterSet: this.characterSet || 'utf8',
    metadataDateStamp: this.updatedAt || new Date(),
    identification: {
      title: this.title,
      abstract: this.abstract,
      purpose: this.purpose,
      keywords: this.keywords,
      topicCategory: this.topicCategory,
      dateCreated: this.dateCreated,
      dateModified: this.dateModified,
      datePublished: this.datePublished
    },
    contact: {
      organization: this.contactOrganization,
      person: this.contactPerson,
      position: this.contactPosition,
      phone: this.contactPhone,
      email: this.contactEmail,
      address: this.contactAddress
    },
    spatialReference: {
      referenceSystem: this.spatialReferenceSystem,
      extent: this.spatialExtent
    },
    dataQuality: {
      lineage: this.lineage,
      quality: this.dataQuality
    },
    distribution: {
      format: this.distributionFormat,
      url: this.distributionUrl
    },
    constraints: {
      access: this.accessConstraints,
      use: this.useConstraints
    },
    additional: this.additionalMetadata || {}
  };
};

module.exports = Metadata;

