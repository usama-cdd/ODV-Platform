# Enhanced Rate System Documentation

## Overview

The Enhanced Rate System supports complex pricing rules that can handle various real-world valet parking scenarios. This system replaces simple flat rates with sophisticated pricing models that can be configured per location.

## Supported Rate Types

### 1. Flat Rate
**Example**: $40 flat regardless of duration
- **Use Case**: Premium events, special venues
- **Configuration**: Single amount
- **Calculation**: Same price for any duration

```javascript
{
  type: 'flat',
  amount: 40
}
```

### 2. Hourly Rate  
**Example**: $5/hour with 15-minute grace period
- **Use Case**: Standard valet parking
- **Configuration**: Hourly rate + grace period
- **Calculation**: Rounds up to next hour after grace period

```javascript
{
  type: 'hourly',
  amount: 5,
  grace_period_minutes: 15
}
```

### 3. Capped Rate
**Example**: $20 first 3 hours, $5/hr thereafter, max $45
- **Use Case**: Long-term parking with reasonable caps
- **Configuration**: Initial charge, initial hours, hourly rate after, maximum
- **Calculation**: Tiered pricing with maximum cap

```javascript
{
  type: 'capped',
  initial_charge: 20,
  initial_hours: 3,
  hourly_rate_after: 5,
  max_charge: 45
}
```

### 4. Combination Rate
**Example**: $10 first 2 hours, then $20 flat
- **Use Case**: Complex multi-stage pricing
- **Configuration**: Multiple pricing stages
- **Calculation**: Sequential stage application

```javascript
{
  type: 'combination',
  stages: [
    {
      type: 'hourly',
      amount: 5,
      duration_minutes: 120,
      description: 'First 2 hours @ $5/hr'
    },
    {
      type: 'flat',
      amount: 20,
      description: 'Then $20 flat'
    }
  ]
}
```

### 5. Complimentary Rate
**Example**: Free valet service (tracked for reporting)
- **Use Case**: Complimentary valet at casinos, hotels
- **Configuration**: No additional config needed
- **Calculation**: Always $0, but tracked for statistics

```javascript
{
  type: 'complimentary'
}
```

### 6. Classification Rate
**Example**: Firebirds vs La Grange (both free, but separate counting)
- **Use Case**: Shared valet stands with multiple destinations
- **Configuration**: Classification name
- **Calculation**: Always $0, tracked separately for reporting

```javascript
{
  type: 'classification',
  name: 'Firebirds Restaurant'
}
```

## Database Schema

### Enhanced Rates Table
```sql
CREATE TABLE rates (
  id UUID PRIMARY KEY,
  location_id UUID REFERENCES locations(id),
  client_id UUID REFERENCES clients(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- flat, hourly, capped, combination, complimentary, classification
  amount DECIMAL(10,2) DEFAULT 0,
  
  -- Complex rate configuration
  rate_config JSONB DEFAULT '{}',
  hourly_rate DECIMAL(10,2),
  grace_period_minutes INTEGER DEFAULT 0,
  initial_charge DECIMAL(10,2),
  initial_hours INTEGER,
  hourly_rate_after DECIMAL(10,2),
  max_charge DECIMAL(10,2),
  
  -- Metadata
  is_classification BOOLEAN DEFAULT false,
  no_fee BOOLEAN DEFAULT false,
  description TEXT,
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Rate Calculations Audit Table
```sql
CREATE TABLE rate_calculations (
  id UUID PRIMARY KEY,
  rate_id UUID REFERENCES rates(id),
  location_id UUID REFERENCES locations(id),
  ticket_id UUID, -- Optional reference to actual ticket
  
  duration_minutes INTEGER NOT NULL,
  rate_config JSONB NOT NULL,
  calculated_amount DECIMAL(10,2) NOT NULL,
  breakdown JSONB NOT NULL,
  
  calculated_by UUID,
  calculation_type TEXT DEFAULT 'actual', -- actual, preview, test
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## API Usage

### Calculate Rate
```javascript
import EnhancedRatesService from './services/EnhancedRatesService';

// Calculate rate for 2.5 hours (150 minutes)
const calculation = EnhancedRatesService.calculateRate(rateConfig, 150);

console.log(calculation);
// {
//   amount: 25.00,
//   type: 'capped',
//   breakdown: [
//     { description: 'First 3 hours', amount: 20.00, duration: '150 minutes' }
//   ],
//   rateDetails: {
//     initialCharge: 20,
//     initialHours: 3,
//     totalDuration: 150
//   }
// }
```

### Save New Rate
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

### Load Location Rates
```javascript
const rates = await EnhancedRatesService.getLocationRates(locationId);
console.log(rates); // Array of rate objects
```

## UI Components

### Rate Management Modal
- **Purpose**: Create and manage complex rates
- **Features**: Visual rate type selection, configuration forms, preview calculations
- **Location**: `gseat-pro/components/location/RateManagementModal.jsx`

### Rate Calculator Modal  
- **Purpose**: Test rate calculations with different scenarios
- **Features**: Rate selection, custom duration testing, preset duration comparisons
- **Location**: `gseat-pro/components/location/RateCalculatorModal.jsx`

### Location Config Integration
- **Purpose**: Access rate management from location configuration
- **Features**: Current rate display, quick access to rate management
- **Location**: `gseat-pro/screens/gseater/LocationConfigScreen.jsx`

## Real-World Examples

### Casino Complimentary Valet
```javascript
{
  name: 'Complimentary Valet',
  type: 'complimentary',
  description: 'Free valet service for casino guests'
}
// All durations = $0.00
```

### Hotel Valet with Grace Period
```javascript
{
  name: 'Hotel Valet',
  type: 'hourly',
  amount: 8,
  grace_period_minutes: 30,
  description: '$8/hour with 30-minute grace period'
}
// 20 minutes = $0.00 (grace period)
// 90 minutes = $8.00 (1 hour after grace)
// 150 minutes = $16.00 (2 hours after grace)
```

### Event Flat Rate
```javascript
{
  name: 'Wedding Event',
  type: 'flat',
  amount: 50,
  description: '$50 flat rate for wedding guests'
}
// Any duration = $50.00
```

### Restaurant Capped Rate
```javascript
{
  name: 'Restaurant Capped',
  type: 'capped',
  initial_charge: 15,
  initial_hours: 2,
  hourly_rate_after: 5,
  max_charge: 35,
  description: '$15 for 2 hours, then $5/hr, max $35'
}
// 1 hour = $15.00
// 3 hours = $20.00 ($15 + 1hr @ $5)
// 8 hours = $35.00 (capped at maximum)
```

### Multi-Stage Combination
```javascript
{
  name: 'Complex Event Rate',
  type: 'combination',
  stages: [
    {
      type: 'flat',
      amount: 20,
      duration_minutes: 180,
      description: 'First 3 hours flat $20'
    },
    {
      type: 'hourly',
      amount: 10,
      description: 'Then $10/hour'
    }
  ]
}
// 2 hours = $20.00 (stage 1)
// 5 hours = $40.00 ($20 stage 1 + $20 stage 2)
```

## Badge-Based Permissions

Rate management requires specific badges:
- **rate_management**: Create, edit, and delete rates
- **manager**: Set active rates and view all location rates
- **reports_access**: View rate calculation history and analytics

## Integration with Service Agreements

Rates can be generated from service agreements or created manually:
1. **Service Agreement Import**: Automatically create rates based on contract terms
2. **Manual Creation**: Field managers can create rates on-demand
3. **Template System**: Common rate patterns can be saved as templates
4. **Approval Workflow**: Complex rates may require manager approval

## Testing and Validation

The system includes comprehensive testing tools:
- **Rate Calculator**: Test rates with different durations
- **Preview Mode**: See calculations before saving
- **Audit Trail**: Track all rate calculations for compliance
- **Examples Database**: Built-in examples for each rate type

This enhanced rate system provides the flexibility needed for real-world valet operations while maintaining simplicity for common use cases.
