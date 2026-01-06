# Database Backups

This directory stores database backup dumps created by the backup utility.

## Backup Formats

- **Custom format** (`.dump`) - Compressed binary format, recommended for most use cases
- **Plain SQL** (`.sql`) - Uncompressed SQL text file, human-readable
- **Tar format** (`.tar`) - Tar archive format

## Creating Backups

### Using npm script:
```bash
npm run backup
```

### Using the script directly:
```bash
node scripts/backup.js
```

### With options:
```bash
# Plain SQL format
node scripts/backup.js create --plain

# Tar format
node scripts/backup.js create --tar
```

## Listing Backups

```bash
npm run backup:list
# or
node scripts/backup.js list
```

## Backup File Naming

Backups are automatically named with the following pattern:
```
{database_name}_backup_{timestamp}.{extension}
```

Example: `oddolike_backup_2024-01-15T10-30-45.dump`

## Restoring Backups

Backups can be restored using the `restoreBackup` function from `core/utils/backup.js` or through the API if endpoints are configured.

## Notes

- Backup files are automatically excluded from git (see `.gitignore`)
- Ensure PostgreSQL's `pg_dump` and `pg_restore` utilities are installed and available in your PATH
- Backups include all database objects: tables, data, indexes, constraints, etc.

