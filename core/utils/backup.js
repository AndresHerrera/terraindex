const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../logger');

const execAsync = promisify(exec);

/**
 * Create a database backup dump
 * @param {Object} options - Backup options
 * @param {string} options.database - Database name (default: from env or 'oddolike')
 * @param {string} options.host - Database host (default: from env or 'localhost')
 * @param {number} options.port - Database port (default: from env or 5432)
 * @param {string} options.username - Database username (default: from env or 'postgres')
 * @param {string} options.password - Database password (default: from env or 'postgres')
 * @param {string} options.outputDir - Output directory for backups (default: './database')
 * @param {string} options.format - Backup format: 'plain', 'custom', or 'tar' (default: 'custom')
 * @param {boolean} options.compress - Whether to compress the backup (default: true for custom/tar)
 * @returns {Promise<Object>} Backup result with file path and metadata
 */
async function createBackup(options = {}) {
  const {
    database = process.env.DB_NAME || 'oddolike',
    host = process.env.DB_HOST || 'localhost',
    port = process.env.DB_PORT || 5432,
    username = process.env.DB_USER || 'postgres',
    password = process.env.DB_PASSWORD || 'postgres',
    outputDir = path.join(__dirname, '../../database'),
    format = 'custom',
    compress = format !== 'plain'
  } = options;

  try {
    // Ensure output directory exists
    await fs.mkdir(outputDir, { recursive: true });

    // Generate backup filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const extension = format === 'plain' ? 'sql' : format === 'tar' ? 'tar' : 'dump';
    const filename = `${database}_backup_${timestamp}.${extension}`;
    const filepath = path.join(outputDir, filename);

    // Set PGPASSWORD environment variable for pg_dump
    const env = {
      ...process.env,
      PGPASSWORD: password
    };

    // Build pg_dump command
    let command = `pg_dump -h ${host} -p ${port} -U ${username} -d ${database}`;
    
    // Add format option
    if (format === 'custom') {
      command += ' -Fc'; // Custom format (compressed)
    } else if (format === 'tar') {
      command += ' -Ft'; // Tar format
    } else {
      command += ' -Fp'; // Plain SQL format
    }

    // Add verbose output
    command += ' -v';

    // Output to file
    command += ` -f "${filepath}"`;

    logger.info(`Creating database backup: ${filename}`);
    logger.debug(`Backup command: pg_dump -h ${host} -p ${port} -U ${username} -d ${database} -F${format[0]} -f "${filepath}"`);

    // Execute pg_dump
    const { stdout, stderr } = await execAsync(command, { env });

    if (stderr && !stderr.includes('pg_dump: warning')) {
      logger.warn(`Backup warnings: ${stderr}`);
    }

    // Get file stats
    const stats = await fs.stat(filepath);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    logger.info(`Backup created successfully: ${filename} (${fileSizeMB} MB)`);

    return {
      success: true,
      filename,
      filepath,
      size: stats.size,
      sizeMB: parseFloat(fileSizeMB),
      format,
      timestamp: new Date().toISOString(),
      database,
      host,
      port
    };
  } catch (error) {
    logger.error('Backup creation failed:', error);
    throw new Error(`Failed to create backup: ${error.message}`);
  }
}

/**
 * List all backup files in the database directory
 * @param {string} backupDir - Directory containing backups (default: './database')
 * @returns {Promise<Array>} Array of backup file information
 */
async function listBackups(backupDir = path.join(__dirname, '../../database')) {
  try {
    await fs.mkdir(backupDir, { recursive: true });
    const files = await fs.readdir(backupDir);
    
    const backups = [];
    for (const file of files) {
      const filepath = path.join(backupDir, file);
      const stats = await fs.stat(filepath);
      
      if (stats.isFile() && (file.endsWith('.dump') || file.endsWith('.sql') || file.endsWith('.tar'))) {
        backups.push({
          filename: file,
          filepath,
          size: stats.size,
          sizeMB: parseFloat((stats.size / (1024 * 1024)).toFixed(2)),
          createdAt: stats.birthtime,
          modifiedAt: stats.mtime,
          format: file.endsWith('.dump') ? 'custom' : file.endsWith('.tar') ? 'tar' : 'plain'
        });
      }
    }

    // Sort by creation date (newest first)
    backups.sort((a, b) => b.createdAt - a.createdAt);

    return backups;
  } catch (error) {
    logger.error('Error listing backups:', error);
    throw new Error(`Failed to list backups: ${error.message}`);
  }
}

/**
 * Delete a backup file
 * @param {string} filename - Name of the backup file to delete
 * @param {string} backupDir - Directory containing backups (default: './database')
 * @returns {Promise<Object>} Deletion result
 */
async function deleteBackup(filename, backupDir = path.join(__dirname, '../../database')) {
  try {
    const filepath = path.join(backupDir, filename);
    
    // Security check: ensure file is in backup directory
    const resolvedBackupDir = path.resolve(backupDir);
    const resolvedFilePath = path.resolve(filepath);
    
    if (!resolvedFilePath.startsWith(resolvedBackupDir)) {
      throw new Error('Invalid backup file path');
    }

    await fs.unlink(filepath);
    logger.info(`Backup deleted: ${filename}`);

    return {
      success: true,
      filename,
      message: 'Backup deleted successfully'
    };
  } catch (error) {
    logger.error('Error deleting backup:', error);
    throw new Error(`Failed to delete backup: ${error.message}`);
  }
}

/**
 * Restore database from backup
 * @param {Object} options - Restore options
 * @param {string} options.backupFile - Path to backup file
 * @param {string} options.database - Target database name
 * @param {string} options.host - Database host
 * @param {number} options.port - Database port
 * @param {string} options.username - Database username
 * @param {string} options.password - Database password
 * @param {boolean} options.clean - Drop database objects before recreating (default: false)
 * @returns {Promise<Object>} Restore result
 */
async function restoreBackup(options = {}) {
  const {
    backupFile,
    database = process.env.DB_NAME || 'oddolike',
    host = process.env.DB_HOST || 'localhost',
    port = process.env.DB_PORT || 5432,
    username = process.env.DB_USER || 'postgres',
    password = process.env.DB_PASSWORD || 'postgres',
    clean = false
  } = options;

  if (!backupFile) {
    throw new Error('Backup file path is required');
  }

  try {
    // Check if backup file exists
    await fs.access(backupFile);

    // Determine format from file extension
    const format = backupFile.endsWith('.dump') ? 'custom' : 
                   backupFile.endsWith('.tar') ? 'tar' : 'plain';

    // Set PGPASSWORD environment variable
    const env = {
      ...process.env,
      PGPASSWORD: password
    };

    // Build pg_restore or psql command
    let command;
    if (format === 'plain') {
      command = `psql -h ${host} -p ${port} -U ${username} -d ${database} -f "${backupFile}"`;
    } else {
      command = `pg_restore -h ${host} -p ${port} -U ${username} -d ${database}`;
      if (clean) {
        command += ' -c'; // Clean (drop) database objects before recreating
      }
      command += ' -v';
      command += ` "${backupFile}"`;
    }

    logger.info(`Restoring database from backup: ${path.basename(backupFile)}`);
    logger.debug(`Restore command: ${command}`);

    const { stdout, stderr } = await execAsync(command, { env });

    if (stderr && !stderr.includes('pg_restore: warning') && !stderr.includes('NOTICE')) {
      logger.warn(`Restore warnings: ${stderr}`);
    }

    logger.info('Database restored successfully');

    return {
      success: true,
      backupFile,
      database,
      message: 'Database restored successfully'
    };
  } catch (error) {
    logger.error('Restore failed:', error);
    throw new Error(`Failed to restore backup: ${error.message}`);
  }
}

module.exports = {
  createBackup,
  listBackups,
  deleteBackup,
  restoreBackup
};

