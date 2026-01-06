const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');
const crypto = require('crypto');

const DatabaseConnection = sequelize.define('DatabaseConnection', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Connection name is required' }
    }
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  host: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Host is required' }
    }
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 5432,
    validate: {
      min: 1,
      max: 65535
    }
  },
  database: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Database name is required' }
    }
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Username is required' }
    }
  },
  // Password will be encrypted
  password: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Password is required' }
    }
  },
  schema: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'public'
  },
  ssl: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  ownerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    field: 'owner_id'
  },
  active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'database_connections',
  timestamps: true,
  indexes: [
    { fields: ['owner_id'] },
    { fields: ['active'] }
  ]
});

// Encrypt password before saving
DatabaseConnection.beforeCreate(async (connection) => {
  if (connection.password && !connection.password.startsWith('encrypted:')) {
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(process.env.JWT_SECRET || 'your-secret-key', 'salt', 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(connection.password, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    connection.password = `encrypted:${iv.toString('hex')}:${encrypted}`;
  }
});

DatabaseConnection.beforeUpdate(async (connection) => {
  if (connection.changed('password') && connection.password && !connection.password.startsWith('encrypted:')) {
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(process.env.JWT_SECRET || 'your-secret-key', 'salt', 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(connection.password, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    connection.password = `encrypted:${iv.toString('hex')}:${encrypted}`;
  }
});

// Decrypt password
DatabaseConnection.prototype.getDecryptedPassword = function() {
  if (!this.password || !this.password.startsWith('encrypted:')) {
    return this.password;
  }
  
  try {
    const parts = this.password.split(':');
    if (parts.length !== 3) return this.password;
    
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(process.env.JWT_SECRET || 'your-secret-key', 'salt', 32);
    const iv = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    return this.password;
  }
};

// Get connection string
DatabaseConnection.prototype.getConnectionString = function() {
  const password = this.getDecryptedPassword();
  return `postgresql://${this.username}:${password}@${this.host}:${this.port}/${this.database}`;
};

// Get connection config for pg
DatabaseConnection.prototype.getConnectionConfig = function() {
  return {
    host: this.host,
    port: this.port,
    database: this.database,
    user: this.username,
    password: this.getDecryptedPassword(),
    schema: this.schema || 'public',
    ssl: this.ssl ? { rejectUnauthorized: false } : false
  };
};

module.exports = DatabaseConnection;

