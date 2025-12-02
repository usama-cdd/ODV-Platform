#!/usr/bin/env python3

"""
Firestore to Supabase Migration using CLI Tools
This script orchestrates Firebase CLI and Supabase CLI for seamless data migration

MIGRATION NOTE: This script still references Firebase CLI for migration purposes.
The auth() references in this file are for Firebase Admin SDK used during data migration.
After migration is complete, this script can be archived.
"""

import os
import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path
import logging

# Configuration
FIREBASE_PROJECT_ID = "gseat-odv"
SUPABASE_PROJECT_ID = "bmmfmmdpphbndezgugtx"
SERVICE_ACCOUNT_PATH = "../archive/firebase-legacy/google-services.json"
EXPORT_DIR = "./firestore-export"

# Collection to table mapping
COLLECTION_MAPPINGS = {
    "users": "users",
    "valets": "valets", 
    "clients": "clients",
    "assignments": "assignments",
    "tickets": "tickets",
    "ratings": "ratings",
    "badges": "badges",
    "valet_badges": "valet_badges",
    "assignment_messages": "assignment_messages",
    "assignment_notes": "assignment_notes",
    "payments": "payments",
    "payouts": "payouts",
    "transactions": "transactions",
    "notifications": "notifications",
    "audit_logs": "audit_logs",
    "voice_channels": "voice_channels",
    "equipment": "equipment",
    "equipment_requests": "equipment_requests",
    "leaderboards": "leaderboards",
    "xp_transactions": "xp_transactions",
}

class FirestoreSupabaseMigrator:
    def __init__(self):
        self.setup_logging()
        self.export_dir = Path(EXPORT_DIR)
        self.export_dir.mkdir(exist_ok=True)
        
    def setup_logging(self):
        """Setup logging configuration"""
        log_filename = f"migration-{datetime.now().strftime('%Y%m%d-%H%M%S')}.log"
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(levelname)s - %(message)s',
            handlers=[
                logging.FileHandler(log_filename),
                logging.StreamHandler(sys.stdout)
            ]
        )
        self.logger = logging.getLogger(__name__)
        
    def run_command(self, command, check=True):
        """Run shell command and return result"""
        self.logger.info(f"Running: {' '.join(command)}")
        try:
            result = subprocess.run(
                command, 
                capture_output=True, 
                text=True, 
                check=check
            )
            if result.stdout:
                self.logger.debug(f"Output: {result.stdout}")
            return result
        except subprocess.CalledProcessError as e:
            self.logger.error(f"Command failed: {e}")
            self.logger.error(f"Error output: {e.stderr}")
            raise
            
    def check_dependencies(self):
        """Check if required CLI tools are installed"""
        self.logger.info("Checking dependencies...")
        
        tools = ["firebase", "supabase", "jq"]
        missing = []
        
        for tool in tools:
            try:
                self.run_command(["which", tool])
            except subprocess.CalledProcessError:
                missing.append(tool)
                
        if missing:
            self.logger.error(f"Missing tools: {', '.join(missing)}")
            self.logger.error("Install missing tools:")
            for tool in missing:
                if tool == "firebase":
                    self.logger.error("  npm install -g firebase-tools")
                elif tool == "supabase":
                    self.logger.error("  npm install -g supabase")
                elif tool == "jq":
                    self.logger.error("  sudo apt-get install jq  # or brew install jq")
            return False
            
        self.logger.info("✅ All dependencies found")
        return True
        
    def setup_firebase_auth(self):
        """Setup Firebase authentication"""
        self.logger.info("Setting up Firebase authentication...")
        
        # Check if service account file exists
        service_account = Path(SERVICE_ACCOUNT_PATH)
        if not service_account.exists():
            self.logger.error(f"Service account file not found: {SERVICE_ACCOUNT_PATH}")
            return False
            
        # Set environment variable
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(service_account.absolute())
        
        # Check Firebase CLI authentication
        try:
            self.run_command(["firebase", "projects:list"])
            self.logger.info("✅ Firebase CLI authenticated")
            return True
        except subprocess.CalledProcessError:
            self.logger.warning("Firebase CLI not authenticated. Please run: firebase login")
            return False
            
    def setup_supabase_connection(self):
        """Setup Supabase connection"""
        self.logger.info("Setting up Supabase connection...")
        
        try:
            self.run_command(["supabase", "projects", "list"])
            self.logger.info("✅ Supabase CLI authenticated")
            return True
        except subprocess.CalledProcessError:
            self.logger.warning("Supabase CLI not authenticated. Please run: supabase login")
            return False
            
    def export_collection(self, collection_name):
        """Export Firestore collection using Firebase CLI"""
        self.logger.info(f"Exporting collection: {collection_name}")
        
        export_path = self.export_dir / collection_name
        export_path.mkdir(exist_ok=True)
        
        try:
            # Export using Firebase CLI
            self.run_command([
                "firebase", "firestore:export", str(export_path),
                "--project", FIREBASE_PROJECT_ID,
                "--collection-ids", collection_name
            ])
            
            self.logger.info(f"✅ Exported {collection_name}")
            return True
            
        except subprocess.CalledProcessError:
            self.logger.error(f"❌ Failed to export {collection_name}")
            return False
            
    def convert_to_json(self, collection_name):
        """Convert Firestore export to JSON format"""
        self.logger.info(f"Converting {collection_name} to JSON...")
        
        json_file = self.export_dir / f"{collection_name}.json"
        
        try:
            # Use Firebase CLI to convert to JSON
            result = self.run_command([
                "firebase", "firestore:export", "/dev/stdout",
                "--project", FIREBASE_PROJECT_ID,
                "--collection-ids", collection_name,
                "--format", "json"
            ])
            
            # Write JSON to file
            with open(json_file, 'w') as f:
                f.write(result.stdout)
                
            self.logger.info(f"✅ Converted {collection_name} to JSON")
            return True
            
        except subprocess.CalledProcessError:
            self.logger.error(f"❌ Failed to convert {collection_name}")
            return False
            
    def transform_data(self, collection_name):
        """Transform JSON data for Supabase compatibility"""
        self.logger.info(f"Transforming {collection_name} data...")
        
        input_file = self.export_dir / f"{collection_name}.json"
        output_file = self.export_dir / f"{collection_name}_transformed.json"
        
        if not input_file.exists():
            self.logger.error(f"Input file not found: {input_file}")
            return False
            
        # JQ transformation script
        jq_script = '''
        def transform_timestamps:
            if type == "object" and has("_seconds") then
                (.["_seconds"] | tonumber | strftime("%Y-%m-%dT%H:%M:%S.000Z"))
            else
                .
            end;
        
        def transform_geopoint:
            if type == "object" and has("_latitude") and has("_longitude") then
                "POINT(\\(.["_longitude"]) \\(.["_latitude"]))"
            else
                .
            end;
        
        def camel_to_snake:
            gsub("(?<=[a-z])(?=[A-Z])"; "_") | ascii_downcase;
        
        def transform_object:
            if type == "object" then
                with_entries(
                    .key |= camel_to_snake |
                    .value |= (transform_timestamps | transform_geopoint | transform_object)
                )
            elif type == "array" then
                map(transform_object)
            else
                .
            end;
        
        map(
            . + {
                created_at: (.createdAt // .created_at // now | strftime("%Y-%m-%dT%H:%M:%S.000Z")),
                updated_at: (.updatedAt // .updated_at // now | strftime("%Y-%m-%dT%H:%M:%S.000Z"))
            } | transform_object
        )
        '''
        
        try:
            # Transform using jq
            with open(input_file, 'r') as infile:
                result = subprocess.run(
                    ["jq", jq_script],
                    stdin=infile,
                    capture_output=True,
                    text=True,
                    check=True
                )
                
            with open(output_file, 'w') as outfile:
                outfile.write(result.stdout)
                
            self.logger.info(f"✅ Transformed {collection_name}")
            return True
            
        except subprocess.CalledProcessError as e:
            self.logger.error(f"❌ Failed to transform {collection_name}: {e}")
            return False
            
    def import_to_supabase(self, collection_name):
        """Import transformed data to Supabase"""
        table_name = COLLECTION_MAPPINGS.get(collection_name, collection_name)
        self.logger.info(f"Importing {collection_name} to Supabase table: {table_name}")
        
        data_file = self.export_dir / f"{collection_name}_transformed.json"
        
        if not data_file.exists():
            self.logger.error(f"Transformed data file not found: {data_file}")
            return False
            
        # Check record count
        try:
            with open(data_file, 'r') as f:
                data = json.load(f)
                record_count = len(data) if isinstance(data, list) else 1
                
            if record_count == 0:
                self.logger.warning(f"No records found in {collection_name}, skipping...")
                return True
                
            self.logger.info(f"Found {record_count} records to import")
            
            # Create SQL INSERT statements
            sql_file = self.export_dir / f"{collection_name}_insert.sql"
            self.create_insert_sql(data, table_name, sql_file)
            
            # Execute SQL using Supabase CLI
            self.run_command([
                "supabase", "db", "query",
                "--file", str(sql_file),
                "--project-ref", SUPABASE_PROJECT_ID
            ])
            
            self.logger.info(f"✅ Imported {collection_name} ({record_count} records)")
            return True
            
        except Exception as e:
            self.logger.error(f"❌ Failed to import {collection_name}: {e}")
            return False
            
    def create_insert_sql(self, data, table_name, output_file):
        """Create SQL INSERT statements from JSON data"""
        if not isinstance(data, list):
            data = [data]
            
        if not data:
            return
            
        # Get column names from first record
        columns = list(data[0].keys())
        
        with open(output_file, 'w') as f:
            f.write(f"-- Insert data for {table_name}\n")
            f.write("BEGIN;\n\n")
            
            for record in data:
                values = []
                for col in columns:
                    value = record.get(col)
                    if value is None:
                        values.append("NULL")
                    elif isinstance(value, str):
                        # Escape single quotes
                        escaped = value.replace("'", "''")
                        values.append(f"'{escaped}'")
                    elif isinstance(value, (dict, list)):
                        # Convert to JSON
                        json_str = json.dumps(value).replace("'", "''")
                        values.append(f"'{json_str}'::jsonb")
                    else:
                        values.append(str(value))
                        
                columns_str = ", ".join(f'"{col}"' for col in columns)
                values_str = ", ".join(values)
                
                f.write(f"INSERT INTO {table_name} ({columns_str}) VALUES ({values_str}) ON CONFLICT (id) DO UPDATE SET ")
                f.write(", ".join(f'"{col}" = EXCLUDED."{col}"' for col in columns if col != 'id'))
                f.write(";\n")
                
            f.write("\nCOMMIT;\n")
            
    def migrate_collection(self, collection_name):
        """Migrate a single collection"""
        self.logger.info(f"🔄 Starting migration for: {collection_name}")
        
        steps = [
            ("Export", self.export_collection),
            ("Convert", self.convert_to_json),
            ("Transform", self.transform_data),
            ("Import", self.import_to_supabase),
        ]
        
        for step_name, step_func in steps:
            self.logger.info(f"Step: {step_name}")
            if not step_func(collection_name):
                self.logger.error(f"❌ {step_name} failed for {collection_name}")
                return False
                
        self.logger.info(f"✅ Successfully migrated {collection_name}")
        return True
        
    def migrate_all(self):
        """Migrate all collections"""
        self.logger.info("🚀 Starting full migration...")
        
        success_count = 0
        total_count = len(COLLECTION_MAPPINGS)
        
        for collection in COLLECTION_MAPPINGS.keys():
            self.logger.info(f"Processing {success_count + 1}/{total_count}: {collection}")
            
            if self.migrate_collection(collection):
                success_count += 1
            else:
                self.logger.error(f"Migration failed for {collection}")
                
        self.logger.info(f"🎉 Migration completed: {success_count}/{total_count} collections")
        return success_count == total_count
        
    def run(self, collection_name=None):
        """Main execution method"""
        self.logger.info("🔥 Firestore to Supabase CLI Migration")
        self.logger.info("=" * 50)
        
        # Check dependencies
        if not self.check_dependencies():
            return False
            
        # Setup authentication
        if not self.setup_firebase_auth():
            return False
            
        if not self.setup_supabase_connection():
            return False
            
        # Run migration
        if collection_name:
            return self.migrate_collection(collection_name)
        else:
            return self.migrate_all()

def main():
    """Main entry point"""
    migrator = FirestoreSupabaseMigrator()
    
    # Parse command line arguments
    collection_name = sys.argv[1] if len(sys.argv) > 1 else None
    
    try:
        success = migrator.run(collection_name)
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        migrator.logger.info("Migration interrupted by user")
        sys.exit(1)
    except Exception as e:
        migrator.logger.error(f"Migration failed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
