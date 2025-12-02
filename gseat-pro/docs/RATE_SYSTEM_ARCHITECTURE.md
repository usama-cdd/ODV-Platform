# Rate System Architecture - Two-Table Design

## Overview

The enhanced rate system uses a **two-table architecture** to separate rate definitions from rate calculations, providing both flexibility and comprehensive audit trails.

## Table Architecture

### 1. `rates` Table - Rate Definitions
**Purpose**: Store rate configurations and pricing rules per location

```sql
CREATE TABLE rates (
  id UUID PRIMARY KEY,
  location_id UUID REFERENCES locations(id),
  client_id UUID REFERENCES clients(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- flat, hourly, capped, combination, complimentary
  amount DECIMAL(10,2) DEFAULT 0,
  
  -- Complex pricing configuration
  rate_config JSONB DEFAULT '{}',
  hourly_rate DECIMAL(10,2),
  grace_period_minutes INTEGER DEFAULT 0,
  initial_charge DECIMAL(10,2),
  initial_hours INTEGER,
  hourly_rate_after DECIMAL(10,2),
  max_charge DECIMAL(10,2),
  
  -- Metadata
  description TEXT,
  is_classification BOOLEAN DEFAULT false,
  no_fee BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 2. `rate_calculations` Table - Calculation Audit Trail
**Purpose**: Log every rate calculation for analytics, compliance, and debugging

```sql
CREATE TABLE rate_calculations (
  id UUID PRIMARY KEY,
  rate_id UUID REFERENCES rates(id),
  location_id UUID REFERENCES locations(id),
  ticket_id UUID, -- Optional reference to actual ticket
  
  -- Calculation inputs
  duration_minutes INTEGER NOT NULL,
  rate_config JSONB NOT NULL,
  
  -- Calculation results
  calculated_amount DECIMAL(10,2) NOT NULL,
  breakdown JSONB NOT NULL,
  
  -- Metadata
  calculated_by UUID, -- User who performed calculation
  calculation_type TEXT DEFAULT 'actual', -- actual, preview, test
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## Why Two Tables?

### **Separation of Concerns**
- **`rates`**: Configuration and business rules
- **`rate_calculations`**: Operational data and audit trail

### **Performance Benefits**
- Rate definitions are relatively static (few writes, many reads)
- Calculations can be high-volume (many writes for audit)
- Separate indexing strategies for each use case

### **Audit & Compliance**
- Complete history of all calculations
- Ability to replay calculations with historical rate configs
- Compliance tracking for billing disputes

### **Analytics & Reporting**
- Revenue analytics from actual calculations
- Rate effectiveness analysis
- Usage patterns and optimization insights

## Calculation Types

### **actual** - Real Transactions
- Used for actual customer billing
- Tied to real tickets/transactions
- Counted in revenue reports

### **preview** - UI Previews
- Shown to users before confirming
- Not counted in revenue
- Used for user experience

### **test** - Rate Testing
- Used in Rate Calculator modal
- Testing different scenarios
- Rate validation and debugging

## Data Flow

```
1. Rate Definition
   rates table ← Create/Update rate configuration

2. Rate Calculation
   rates table → Read rate config
   EnhancedRatesService → Calculate amount
   rate_calculations table ← Log calculation

3. Analytics & Reporting
   rate_calculations table → Query for insights
   Dashboard → Display analytics
```

## API Usage Examples

### Create a Rate
```javascript
const rateData = {
  name: 'Premium Capped Rate',
  type: 'capped',
  clientId: 'client-uuid',
  config: {
    initial_charge: 25,
    initial_hours: 2,
    hourly_rate_after: 8,
    max_charge: 60
  }
};

await EnhancedRatesService.saveRate(locationId, rateData);
```

### Calculate and Log Rate
```javascript
// Calculate rate and automatically log to audit table
const calculation = await EnhancedRatesService.calculateAndLog(
  rateId,
  locationId,
  durationMinutes,
  rateConfig,
  {
    calculationType: 'actual',
    ticketId: 'ticket-uuid',
    calculatedBy: 'user-uuid'
  }
);
```

### Get Analytics
```javascript
// Get calculation analytics for a location
const analytics = await EnhancedRatesService.getCalculationAnalytics(locationId);

console.log(analytics);
// {
//   totalCalculations: 156,
//   totalAmount: 3420.50,
//   averageAmount: 21.93,
//   averageDuration: 142,
//   rateTypeBreakdown: {
//     capped: 89,
//     flat: 45,
//     hourly: 22
//   },
//   calculationTypeBreakdown: {
//     actual: 134,
//     preview: 18,
//     test: 4
//   }
// }
```

## Real-World Benefits

### **For Managers**
- **Rate Performance**: See which rates generate most revenue
- **Usage Analytics**: Understand customer parking patterns
- **Billing Disputes**: Complete audit trail for any calculation
- **Rate Optimization**: Data-driven rate adjustments

### **For Valets**
- **Rate Calculator**: Test different scenarios before quoting
- **Transparent Pricing**: See exactly how rates are calculated
- **Historical Data**: View past calculations for reference

### **For System**
- **Scalability**: Separate high-volume calculations from rate configs
- **Reliability**: Immutable audit trail for compliance
- **Flexibility**: Easy to add new rate types without breaking existing data
- **Performance**: Optimized queries for different use cases

## Sample Data

### Rate Definition
```json
{
  "id": "4e7446a6-ffe8-4d30-92b5-d1e30d52c29a",
  "name": "Standard Valet Rate",
  "type": "capped",
  "amount": 20.00,
  "rate_config": {
    "type": "capped",
    "initial_charge": 20,
    "initial_hours": 3,
    "hourly_rate_after": 5,
    "max_charge": 45
  }
}
```

### Rate Calculation
```json
{
  "id": "5cb73eb5-c229-4b11-93f6-595b3372dd88",
  "rate_id": "4e7446a6-ffe8-4d30-92b5-d1e30d52c29a",
  "duration_minutes": 240,
  "calculated_amount": 25.00,
  "breakdown": [
    {
      "description": "First 3 hours",
      "amount": 20.00,
      "duration": "180 minutes"
    },
    {
      "description": "1 additional hour @ $5/hr",
      "amount": 5.00,
      "duration": "60 minutes"
    }
  ],
  "calculation_type": "actual"
}
```

## Current Status ✅

- **Database Schema**: Both tables deployed to Supabase
- **Service Layer**: EnhancedRatesService with full CRUD operations
- **UI Components**: Rate management and calculation modals
- **Analytics**: Comprehensive reporting and history screens
- **Audit Trail**: All calculations logged with full context
- **Sample Data**: Test data created for validation

The two-table architecture provides the perfect balance of flexibility, performance, and auditability for a production valet parking rate system.
