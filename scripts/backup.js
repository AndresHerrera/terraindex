#!/usr/bin/env node

/**
 * Standalone script to create database backups
 * Usage: node scripts/backup.js [options]
 */

require('dotenv').config();
const { createBackup, listBackups } = require('../core/utils/backup');
const logger = require('../core/logger');

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'create';

  try {
    if (command === 'create' || command === 'backup') {
      const format = args.includes('--plain') ? 'plain' : 
                     args.includes('--tar') ? 'tar' : 'custom';
      
      const result = await createBackup({ format });
      console.log('\n✓ Backup created successfully!');
      console.log(`  File: ${result.filename}`);
      console.log(`  Size: ${result.sizeMB} MB`);
      console.log(`  Format: ${result.format}`);
      console.log(`  Location: ${result.filepath}\n`);
    } else if (command === 'list' || command === 'ls') {
      const backups = await listBackups();
      console.log('\nDatabase Backups:');
      console.log('─'.repeat(80));
      if (backups.length === 0) {
        console.log('  No backups found.\n');
      } else {
        backups.forEach((backup, index) => {
          console.log(`  ${index + 1}. ${backup.filename}`);
          console.log(`     Size: ${backup.sizeMB} MB | Format: ${backup.format} | Created: ${backup.createdAt.toLocaleString()}`);
        });
        console.log('─'.repeat(80));
        console.log(`  Total: ${backups.length} backup(s)\n`);
      }
    } else if (command === 'help' || command === '--help' || command === '-h') {
      console.log('\nDatabase Backup Utility');
      console.log('─'.repeat(80));
      console.log('Usage: node scripts/backup.js [command] [options]\n');
      console.log('Commands:');
      console.log('  create, backup    Create a new database backup (default)');
      console.log('  list, ls          List all available backups');
      console.log('  help              Show this help message\n');
      console.log('Options:');
      console.log('  --plain           Create backup in plain SQL format');
      console.log('  --tar             Create backup in tar format');
      console.log('  (default)         Create backup in custom format (compressed)\n');
      console.log('Examples:');
      console.log('  node scripts/backup.js');
      console.log('  node scripts/backup.js create');
      console.log('  node scripts/backup.js create --plain');
      console.log('  node scripts/backup.js list\n');
    } else {
      console.error(`Unknown command: ${command}`);
      console.log('Use "node scripts/backup.js help" for usage information.');
      process.exit(1);
    }
  } catch (error) {
    logger.error('Backup script error:', error);
    console.error(`\n✗ Error: ${error.message}\n`);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

module.exports = main;

