# Firestore to Supabase Data Migration (CLI Version)

This migration system uses Firebase CLI and Supabase CLI for seamless data migration, leveraging your existing `@serviceAccount.json` file.

## 🚀 Quick Start

### 1. One-Command Setup

```bash
cd gseat-pro/scripts
./setup-migration.sh
```

This will automatically install all dependencies and configure the environment.

### 2. Authenticate Services

```bash
# Authenticate with Firebase (if not already done)
firebase login

# Authenticate with Supabase (if not already done)
supabase login
```

### 3. Update Configuration

Edit `migration-config.json` and update your Firebase project ID:

```json
{
  "firebase": {
    "projectId": "your-actual-firebase-project-id"
  }
}
```

### 4. Run Migration

```bash
# Option 1: Bash script (recommended)
./cli-migration.sh all              # Migrate all collections
./cli-migration.sh valets           # Migrate specific collection

# Option 2: Python script
python3 migrate_with_cli.py         # Migrate all collections
python3 migrate_with_cli.py valets  # Migrate specific collection
```

## 📊 Collection Mappings

The script automatically maps Firestore collections to Supabase tables:

| Firestore Collection | Supabase Table | Description |
|---------------------|----------------|-------------|
| `valets` | `valets` | Valet profiles and information |
| `clients` | `clients` | Client companies and contacts |
| `assignments` | `assignments` | Valet assignments and jobs |
| `tickets` | `tickets` | Customer service tickets |
| `ratings` | `ratings` | Performance ratings |
| `badges` | `badges` | Achievement badges |
| `valet_badges` | `valet_badges` | Valet-specific badges |
| `assignment_messages` | `assignment_messages` | Assignment communications |
| `payments` | `payments` | Payment records |
| `notifications` | `notifications` | System notifications |

## 🔧 Data Transformations

The migration script handles:

### Firestore → Supabase Conversions
- **Timestamps**: `Timestamp` → ISO string
- **GeoPoints**: `GeoPoint` → PostGIS `POINT(lng lat)`
- **References**: Document references → ID strings
- **Arrays**: Preserved as JSON arrays
- **Objects**: Converted to JSONB

### Field Mappings
- `createdAt` → `created_at`
- `updatedAt` → `updated_at`
- `assignedAt` → `assigned_at`

## 📝 Migration Process

1. **Initialize**: Connect to Firebase and Supabase
2. **Extract**: Read all documents from Firestore collection
3. **Transform**: Convert data types and field names
4. **Load**: Batch insert into Supabase table
5. **Log**: Record success/failure for each collection

## 🛡️ Safety Features

- **Upsert Operations**: Uses `ON CONFLICT` to avoid duplicates
- **Batch Processing**: Processes data in configurable batches
- **Error Handling**: Continues migration even if some records fail
- **Migration Logs**: Detailed logs saved to JSON files
- **Backup Support**: Optional backup creation before migration

## 📊 Monitoring Progress

The script provides real-time feedback:

```
🔄 Migrating valets → valets
📊 Found 150 documents in valets
✅ Migrated batch 1 (100 records)
✅ Migrated batch 2 (50 records)
✅ Migration complete: 150/150 records migrated to valets
```

## 🔍 Troubleshooting

### Common Issues

**Authentication Error**
```
❌ Failed to initialize connections: Error: Invalid credentials
```
- Verify Firebase service account JSON is correct
- Check that the service account has Firestore read permissions

**Supabase Connection Error**
```
❌ Batch error: Invalid API key
```
- Ensure you're using the service_role key, not anon key
- Verify the Supabase URL is correct

**Schema Mismatch**
```
❌ Batch error: column "field_name" does not exist
```
- Check that Supabase table schema matches Firestore data
- Update field mappings in configuration

### Data Validation

After migration, verify data integrity:

```sql
-- Check record counts
SELECT 'valets' as table_name, COUNT(*) as count FROM valets
UNION ALL
SELECT 'assignments', COUNT(*) FROM assignments
UNION ALL
SELECT 'tickets', COUNT(*) FROM tickets;

-- Check for missing required fields
SELECT * FROM valets WHERE created_at IS NULL LIMIT 5;

-- Verify relationships
SELECT a.id, v.name 
FROM assignments a 
LEFT JOIN valets v ON a.valet_id = v.id 
WHERE v.id IS NULL 
LIMIT 5;
```

## 🎯 Best Practices

1. **Test First**: Run migration on a subset of data first
2. **Backup**: Create Supabase backups before migration
3. **Monitor**: Watch for rate limits and errors
4. **Validate**: Verify data integrity after migration
5. **Cleanup**: Remove temporary migration files after success

## 📞 Support

If you encounter issues:

1. Check the migration log files for detailed error information
2. Verify your Firebase and Supabase credentials
3. Ensure network connectivity to both services
4. Check Supabase table schemas match expected data structure

## 🔄 Re-running Migration

The script uses upsert operations, so it's safe to re-run:
- Existing records will be updated
- New records will be inserted
- No duplicates will be created

This is useful for:
- Resuming failed migrations
- Syncing incremental changes
- Updating modified records
