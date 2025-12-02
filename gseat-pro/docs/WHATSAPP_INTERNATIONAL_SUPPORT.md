# WhatsApp International Support
**OOBEO KILLER FEATURE** 🌍

## The Problem We Solved

**Oobeo Pain Point:**
- Foreign/international phone numbers **don't work** for SMS notifications
- Customers with non-US/Canada numbers never receive their valet tickets
- Lost business from international tourists and visitors
- Manual workarounds required (staff calling/texting from personal phones)

**Our Solution:**
- ✅ **Automatic WhatsApp fallback** for foreign numbers
- ✅ **Smart detection** of international phone numbers
- ✅ **Better delivery rates** than SMS internationally
- ✅ **Richer experience** with WhatsApp formatting and media support

---

## How It Works

### 1. Automatic Number Detection

```javascript
import WhatsAppService from '../services/WhatsAppService';

const customerPhone = '+447911123456'; // UK number

// Automatically detect if foreign
const isForeign = WhatsAppService.isForeignNumber(customerPhone);
// Returns: true ✅

// Auto-select best method
const result = await WhatsAppService.smartSendTicket(
  ticket,
  customerPhone,
  locationId
);
// Automatically sends via WhatsApp for foreign numbers! 🎉
```

### 2. Smart Routing Logic

```
Customer Phone Number
        │
        ▼
┌───────────────┐
│ Parse Number  │
└───────┬───────┘
        │
        ▼
   ┌─────────┐
   │ Region? │
   └────┬────┘
        │
    ┌───┴────┐
    │        │
┌───▼──┐  ┌──▼────┐
│ +1?  │  │Foreign│
│US/CA │  │Number │
└───┬──┘  └──┬────┘
    │        │
    ▼        ▼
┌───────┐ ┌──────────┐
│  SMS  │ │ WhatsApp │
└───────┘ └──────────┘
```

### 3. Country Code Detection

**US/Canada (SMS):**
- `+1` prefix
- `+1-555-123-4567`
- `+15551234567`
- `1 (555) 123-4567`

**Foreign (WhatsApp):**
- `+44` (UK)
- `+33` (France)
- `+86` (China)
- `+52` (Mexico)
- `+91` (India)
- Any non-`+1` country code

---

## Implementation Guide

### Step 1: Database Migration

```bash
# Apply WhatsApp support migration
cd gseat-pro
npx supabase migration up 20251018_add_whatsapp_support
```

**What it creates:**
- `whatsapp_messages` table (message log)
- `is_foreign_phone_number()` SQL function
- `get_notification_method()` helper
- RLS policies for security
- Analytics views

### Step 2: Deploy Edge Function

```bash
# Deploy WhatsApp sender function
npx supabase functions deploy send-whatsapp

# Set Twilio credentials
npx supabase secrets set \
  TWILIO_ACCOUNT_SID=your_account_sid \
  TWILIO_AUTH_TOKEN=your_auth_token
```

### Step 3: Integrate in UI

```jsx
import WhatsAppService from '../services/WhatsAppService';
import NotificationMethodSelector from '../components/tickets/NotificationMethodSelector';

function TicketCreationScreen() {
  const [notificationMethod, setNotificationMethod] = useState('auto');

  const sendTicket = async () => {
    if (notificationMethod === 'auto') {
      // Smart send - automatically chooses SMS or WhatsApp
      await WhatsAppService.smartSendTicket(ticket, customerPhone, locationId);
    } else if (notificationMethod === 'whatsapp') {
      // Force WhatsApp
      await WhatsAppService.sendTicketWhatsApp(ticket, customerPhone, locationId);
    }
  };

  return (
    <NotificationMethodSelector
      customerPhone={customerPhone}
      onMethodChange={setNotificationMethod}
    />
  );
}
```

---

## API Reference

### WhatsAppService Methods

#### `isForeignNumber(phoneNumber)`
Detects if phone number is foreign (non-US/Canada).

**Parameters:**
- `phoneNumber` (string) - Phone number in any format

**Returns:** `boolean`

**Example:**
```javascript
WhatsAppService.isForeignNumber('+447911123456'); // true (UK)
WhatsAppService.isForeignNumber('+15551234567');  // false (US)
WhatsAppService.isForeignNumber('+525512345678'); // true (Mexico)
```

---

#### `smartSendTicket(ticket, customerPhone, locationId)`
Automatically chooses SMS or WhatsApp based on phone number.

**Parameters:**
- `ticket` (Object) - Ticket object from Supabase
- `customerPhone` (string) - Customer phone (E.164 format)
- `locationId` (string) - Location UUID

**Returns:** Promise<Object>

**Example:**
```javascript
const result = await WhatsAppService.smartSendTicket(
  {
    id: 'abc-123',
    ticket_number: 'TK-001',
    vehicle_make: 'Toyota',
    vehicle_model: 'Camry',
    license_plate: 'ABC123'
  },
  '+447911123456', // UK number
  'location-uuid-here'
);

console.log(result);
// {
//   success: true,
//   channel: 'whatsapp',
//   messageId: 'msg-id',
//   ticketUrl: 'https://park.opendoorvalet.com/ticket/TK-001'
// }
```

---

#### `sendTicketWhatsApp(ticket, customerPhone, locationId)`
Force send via WhatsApp (regardless of number region).

**Use cases:**
- Customer preference for WhatsApp
- Better media support needed
- More reliable delivery for specific region

---

#### `sendWithFallback(ticket, customerPhone, locationId)`
Try WhatsApp first, fallback to SMS if it fails.

**Example:**
```javascript
// Try WhatsApp, fallback to SMS
const result = await WhatsAppService.sendWithFallback(
  ticket,
  customerPhone,
  locationId
);
```

---

## Message Format Comparison

### SMS Format
```
🚗 Your ODV Valet Ticket #TK-001

Vehicle: Blue Toyota Camry (ABC123)
Location: Secure parking

📱 View your digital ticket:
https://park.opendoorvalet.com/ticket/TK-001

✨ From your ticket you can:
• Track vehicle status
• Request vehicle return
• Message your valet team
• Leave a tip

Text READY when you need your car back!

- Open Door Valet Team
```

### WhatsApp Format (Enhanced)
```
🚗 *Your ODV Valet Ticket* #TK-001

*Vehicle:* Blue Toyota Camry (ABC123)
*Location:* Secure parking

📱 *View your digital ticket:*
https://park.opendoorvalet.com/ticket/TK-001

✨ *From your ticket you can:*
• Track vehicle status in real-time
• Request vehicle return
• Message your valet team directly
• Leave a tip for great service

💬 *Reply READY to this number when you need your car back!*

_- Open Door Valet Team_
```

**WhatsApp Benefits:**
- ✅ **Bold** and _italic_ formatting
- ✅ Better emoji support
- ✅ Link previews
- ✅ Read receipts
- ✅ Media attachments (future: QR codes, photos)
- ✅ Higher character limit (4096 vs 1600)

---

## Database Schema

### whatsapp_messages Table
```sql
CREATE TABLE whatsapp_messages (
  id UUID PRIMARY KEY,
  phone_line_id UUID,
  from_number TEXT,           -- whatsapp:+15551234567
  to_number TEXT,             -- whatsapp:+447911123456
  body TEXT,
  media_url TEXT,            -- Optional media attachment
  direction TEXT,            -- 'inbound' or 'outbound'
  status TEXT,               -- 'sent', 'delivered', 'read'
  twilio_message_sid TEXT,
  created_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ
);
```

### tickets Table Updates
```sql
ALTER TABLE tickets
ADD COLUMN whatsapp_sent_at TIMESTAMPTZ,
ADD COLUMN notification_method TEXT; -- 'sms' | 'whatsapp' | 'native_sms'
```

---

## Analytics & Monitoring

### WhatsApp Message Analytics
```sql
SELECT * FROM whatsapp_analytics
WHERE date >= CURRENT_DATE - INTERVAL '7 days'
ORDER BY date DESC;
```

**Available metrics:**
- Total messages sent
- Delivery rate
- Read rate
- Unique recipients
- Average delivery time
- Foreign number percentage

### Query Examples

**Find all tickets sent via WhatsApp:**
```sql
SELECT
  t.ticket_number,
  t.customer_phone,
  t.whatsapp_sent_at,
  w.status as whatsapp_status,
  w.delivered_at
FROM tickets t
LEFT JOIN whatsapp_messages w ON t.whatsapp_message_id = w.id
WHERE t.notification_method = 'whatsapp'
ORDER BY t.whatsapp_sent_at DESC;
```

**Foreign number statistics:**
```sql
SELECT
  is_foreign_phone_number(customer_phone) as is_foreign,
  notification_method,
  COUNT(*) as total_tickets
FROM tickets
WHERE customer_phone IS NOT NULL
GROUP BY is_foreign_phone_number(customer_phone), notification_method;
```

---

## Incoming WhatsApp Messages

Customers can reply to WhatsApp messages:

**Supported commands:**
- `READY` → Request vehicle retrieval
- `STATUS` → Get current vehicle status
- Any other text → Forward to valet team

**Implementation:**
```javascript
// Handle incoming WhatsApp webhook
WhatsAppService.handleIncomingWhatsApp({
  From: 'whatsapp:+447911123456',
  Body: 'READY',
  MessageSid: 'msg-id'
});
```

**What happens:**
1. Parse customer intent (`READY`, `STATUS`, etc.)
2. Find active ticket for customer
3. Update ticket status if needed
4. Send confirmation back to customer

---

## Twilio Setup

### 1. Enable WhatsApp in Twilio

1. Go to Twilio Console
2. Navigate to **Messaging** → **WhatsApp**
3. Request a **WhatsApp Sender** (sandbox or production)
4. Configure webhook URLs:
   - **Inbound Messages:** `https://[your-project].supabase.co/functions/v1/whatsapp-webhook`
   - **Status Callbacks:** Same URL

### 2. WhatsApp Sandbox Testing

**Test numbers format:**
```
whatsapp:+14155238886
```

**Activation:**
1. Save Twilio's WhatsApp number in your phone
2. Send: `join [your-sandbox-code]`
3. You'll receive confirmation
4. Now you can send/receive test messages

### 3. Production WhatsApp Sender

**Requirements:**
- Facebook Business Manager account
- Verified business
- Approved WhatsApp template messages
- Production Twilio account

**Cost:**
- **Outbound:** $0.005 - $0.02 per message (varies by country)
- **Inbound:** Free
- **Much cheaper than SMS for international!**

---

## Testing Guide

### Test Foreign Number Detection

```javascript
// Test cases
const testNumbers = [
  { number: '+15551234567', expected: false, region: 'US' },
  { number: '+447911123456', expected: true,  region: 'UK' },
  { number: '+525512345678', expected: true,  region: 'Mexico' },
  { number: '+14165551234',  expected: false, region: 'Canada' },
  { number: '+33612345678',  expected: true,  region: 'France' },
];

testNumbers.forEach(({ number, expected, region }) => {
  const result = WhatsAppService.isForeignNumber(number);
  console.log(`${region}: ${number} → ${result} (expected: ${expected})`);
});
```

### Test Smart Send

```javascript
// US number → Should use SMS
await WhatsAppService.smartSendTicket(
  mockTicket,
  '+15551234567',
  locationId
);
// Expect: channel = 'sms'

// UK number → Should use WhatsApp
await WhatsAppService.smartSendTicket(
  mockTicket,
  '+447911123456',
  locationId
);
// Expect: channel = 'whatsapp'
```

---

## Comparison: Oobeo vs GSEAT Pro

| Feature | Oobeo | GSEAT Pro |
|---------|-------|-----------|
| Foreign Number SMS | ❌ Doesn't work | ✅ Auto WhatsApp |
| International Support | ❌ Limited | ✅ Full support |
| Smart Detection | ❌ No | ✅ Automatic |
| Delivery Tracking | ⚠️ Basic | ✅ Full analytics |
| Cost for International | 💰 $0.10+/SMS | 💚 $0.005-$0.02 |
| Rich Formatting | ❌ Plain text | ✅ WhatsApp formatting |
| Media Support | ❌ No | ✅ Images, PDFs |
| Read Receipts | ❌ No | ✅ Yes |
| Two-Way Communication | ⚠️ Limited | ✅ Full support |

---

## Future Enhancements

### Phase 2: Rich Media
- [ ] Send QR code images via WhatsApp
- [ ] Send parking location maps
- [ ] Send vehicle photos on retrieval
- [ ] Interactive buttons (Quick replies)

### Phase 3: WhatsApp Templates
- [ ] Pre-approved message templates
- [ ] Multi-language support
- [ ] Branded message formatting
- [ ] Automated follow-ups

### Phase 4: WhatsApp Business API
- [ ] Business verification
- [ ] Catalog integration
- [ ] Payment support
- [ ] Customer profiles

---

## Troubleshooting

### Issue: WhatsApp not sending

**Check:**
1. Twilio WhatsApp sandbox activated
2. Edge function deployed: `npx supabase functions list`
3. Secrets configured: `npx supabase secrets list`
4. Phone number in E.164 format (`+1234567890`)
5. Check logs: `npx supabase functions logs send-whatsapp`

### Issue: Foreign number detected as US

**Fix:**
- Ensure number starts with `+` (E.164 format)
- Check country code is not `+1`
- Update `isForeignNumber()` logic if needed

### Issue: Message shows as "sent" but not "delivered"

**Reasons:**
1. Customer hasn't accepted WhatsApp terms
2. Customer blocked your business number
3. Customer's WhatsApp is offline
4. Phone number is invalid

**Solution:**
- Fallback to SMS automatically
- Log for manual follow-up

---

## Cost Analysis

### International SMS (Twilio)
- **UK:** $0.08/message
- **Mexico:** $0.10/message
- **France:** $0.12/message
- **Total for 1000 msgs:** $80-$120

### WhatsApp (Twilio)
- **Any country:** $0.005-$0.02/message
- **Total for 1000 msgs:** $5-$20

**Savings: 75-95%** 🎉

---

## Success Metrics

Track the impact of WhatsApp support:

```sql
-- Before/After comparison
SELECT
  DATE_TRUNC('month', created_at) as month,
  COUNT(*) FILTER (WHERE notification_method = 'whatsapp') as whatsapp_tickets,
  COUNT(*) FILTER (WHERE notification_method = 'sms') as sms_tickets,
  COUNT(*) FILTER (WHERE is_foreign_phone_number(customer_phone)) as foreign_customers,
  ROUND(AVG(CASE WHEN notification_method = 'whatsapp' THEN 1 ELSE 0 END) * 100, 2) as whatsapp_adoption_pct
FROM tickets
WHERE created_at >= '2025-10-01'
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY month DESC;
```

---

## Support

**Documentation:**
- [Twilio WhatsApp API](https://www.twilio.com/docs/whatsapp)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)

**Issues:**
- Report bugs in GitHub Issues
- Tag with `whatsapp` label

**Questions:**
- Post in #dev-support Slack channel
- Tag @doug for WhatsApp-specific questions

---

**REMEMBER:** This feature is what sets us apart from Oobeo! 🚀

**The Oobeo pain point:** Foreign numbers don't work
**Our solution:** Automatic WhatsApp fallback with smart detection

**This is a HUGE competitive advantage!** 🌍
