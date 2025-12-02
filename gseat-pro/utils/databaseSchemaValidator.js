/**
 * Database Schema Validator
 * 
 * Validates that expected database columns exist to prevent runtime errors.
 * Helps catch schema mismatches early in development.
 */

import { supabase } from './supabase';
import logger from './logger/LoggerService';

class DatabaseSchemaValidator {
  constructor() {
    this.validationCache = new Map();
    this.cacheExpiry = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Validate that required columns exist in a table
   */
  async validateTableColumns(tableName, requiredColumns) {
    try {
      const cacheKey = `${tableName}_columns`;
      const cached = this.validationCache.get(cacheKey);
      
      // Return cached result if still valid
      if (cached && (Date.now() - cached.timestamp) < this.cacheExpiry) {
        return this.checkColumns(cached.columns, requiredColumns, tableName);
      }

      // Query database for actual columns
      const { data, error } = await supabase.rpc('get_table_columns', {
        table_name: tableName
      });

      if (error) {
        // Fallback to information_schema query
        const { data: schemaData, error: schemaError } = await supabase
          .from('information_schema.columns')
          .select('column_name')
          .eq('table_name', tableName);

        if (schemaError) {
          logger.warn(`Could not validate schema for table ${tableName}:`, schemaError);
          return { valid: false, missing: requiredColumns };
        }

        const columns = schemaData.map(row => row.column_name);
        this.validationCache.set(cacheKey, {
          columns,
          timestamp: Date.now()
        });

        return this.checkColumns(columns, requiredColumns, tableName);
      }

      const columns = data.map(row => row.column_name);
      this.validationCache.set(cacheKey, {
        columns,
        timestamp: Date.now()
      });

      return this.checkColumns(columns, requiredColumns, tableName);

    } catch (error) {
      logger.error(`Schema validation failed for ${tableName}:`, error);
      return { valid: false, missing: requiredColumns, error: error.message };
    }
  }

  /**
   * Check if required columns exist in actual columns
   */
  checkColumns(actualColumns, requiredColumns, tableName) {
    const missing = requiredColumns.filter(col => !actualColumns.includes(col));
    const valid = missing.length === 0;

    if (!valid) {
      logger.warn(`Missing columns in ${tableName}:`, {
        missing,
        required: requiredColumns,
        actual: actualColumns
      });
    }

    return {
      valid,
      missing,
      actual: actualColumns,
      required: requiredColumns
    };
  }

  /**
   * Validate common tables used in the app
   */
  async validateCommonTables() {
    const validations = [];

    // Prospects table validation
    const prospectsValidation = await this.validateTableColumns('prospects', [
      'id', 'company_name', 'industry', 'stage', 'estimated_annual_value'
    ]);
    validations.push({ table: 'prospects', ...prospectsValidation });

    // Contacts table validation
    const contactsValidation = await this.validateTableColumns('contacts', [
      'id', 'prospect_id', 'first_name', 'last_name', 'email', 'phone', 'mobile'
    ]);
    validations.push({ table: 'contacts', ...contactsValidation });

    // Assignments table validation
    const assignmentsValidation = await this.validateTableColumns('assignments', [
      'id', 'base_rate', 'valet_earnings', 'duration_hours', 'status'
    ]);
    validations.push({ table: 'assignments', ...assignmentsValidation });

    // Tickets table validation
    const ticketsValidation = await this.validateTableColumns('tickets', [
      'id', 'customer_name', 'vehicle_make', 'vehicle_model', 'status'
    ]);
    validations.push({ table: 'tickets', ...ticketsValidation });

    return validations;
  }

  /**
   * Log validation results
   */
  logValidationResults(validations) {
    const failed = validations.filter(v => !v.valid);
    
    if (failed.length === 0) {
      logger.info('✅ All database schema validations passed');
      return true;
    }

    logger.warn(`⚠️ ${failed.length} schema validation(s) failed:`);
    failed.forEach(validation => {
      logger.warn(`Table ${validation.table}:`, {
        missing: validation.missing,
        error: validation.error
      });
    });

    return false;
  }

  /**
   * Validate specific query columns before execution
   */
  async validateQueryColumns(tableName, selectColumns) {
    if (typeof selectColumns === 'string') {
      // Parse select string to extract column names
      selectColumns = this.parseSelectString(selectColumns);
    }

    const validation = await this.validateTableColumns(tableName, selectColumns);
    
    if (!validation.valid) {
      const error = new Error(`Invalid columns for table ${tableName}: ${validation.missing.join(', ')}`);
      error.code = 'SCHEMA_VALIDATION_FAILED';
      error.missing = validation.missing;
      error.table = tableName;
      throw error;
    }

    return validation;
  }

  /**
   * Parse select string to extract column names
   */
  parseSelectString(selectString) {
    // Simple parser for basic select strings
    // This could be enhanced for more complex queries
    return selectString
      .split(',')
      .map(col => col.trim())
      .filter(col => col && !col.includes('(') && !col.includes(':'))
      .map(col => col.split('.').pop()) // Handle table.column format
      .filter(col => col !== '*');
  }

  /**
   * Clear validation cache
   */
  clearCache() {
    this.validationCache.clear();
    logger.debug('Database schema validation cache cleared');
  }
}

// Specific validation functions for common use cases

/**
 * Validate ContactSearchService schema requirements
 */
export const validateContactSearchSchema = async () => {
  const validator = new DatabaseSchemaValidator();
  
  const validations = await Promise.all([
    validator.validateTableColumns('prospects', [
      'id', 'company_name', 'industry', 'stage', 'estimated_annual_value'
    ]),
    validator.validateTableColumns('contacts', [
      'id', 'prospect_id', 'first_name', 'last_name', 'email', 'phone', 'mobile'
    ]),
    validator.validateTableColumns('client_contacts', [
      'id', 'client_id', 'first_name', 'last_name', 'email', 'phone'
    ]),
    validator.validateTableColumns('customers', [
      'id', 'first_name', 'last_name', 'email', 'phone'
    ])
  ]);

  const allValid = validations.every(v => v.valid);
  
  if (!allValid) {
    logger.error('ContactSearchService schema validation failed:', validations);
  }

  return { valid: allValid, validations };
};

/**
 * Validate assignment-related schema
 */
export const validateAssignmentSchema = async () => {
  const validator = new DatabaseSchemaValidator();
  
  const validations = await Promise.all([
    validator.validateTableColumns('assignments', [
      'id', 'base_rate', 'valet_earnings', 'duration_hours', 'status', 'tips', 'bonuses'
    ]),
    validator.validateTableColumns('products', [
      'id', 'valet_rate', 'client_rate', 'rate_type'
    ])
  ]);

  const allValid = validations.every(v => v.valid);
  
  if (!allValid) {
    logger.error('Assignment schema validation failed:', validations);
  }

  return { valid: allValid, validations };
};

export default DatabaseSchemaValidator;
