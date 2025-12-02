# User Creation Scripts

## ⚡ Quick Start (2 Steps)

### Step 1: Disable Trigger (One-time, in Supabase Dashboard)

```sql
-- Run this in Supabase SQL Editor
ALTER TABLE auth.users DISABLE TRIGGER on_auth_user_created;
```

### Step 2: Create User

```bash
node scripts/createUserManual.js "email@example.com" "Full Name" role [password] [phone]
```

## 📜 Available Scripts

### 1. `createUserManual.js` ⭐ RECOMMENDED

**The working solution!** Creates users without relying on database triggers.

```bash
# Basic usage
node scripts/createUserManual.js "user@example.com" "User Name" valet

# With password and phone
node scripts/createUserManual.js "user@example.com" "User Name" admin "Pass123!" "+923001234567"
```

**What it does:**
- ✅ Creates Supabase Auth user
- ✅ Creates users table profile
- ✅ Creates valet profile (if role is valet)
- ✅ Grants starter badge
- ✅ Auto-generates password if not provided

---

### 2. `createNewUser.js` 

Original script - **requires trigger to be disabled first**.

```bash
node scripts/createNewUser.js "email@example.com" "User Name" role [password] [phone]
```

---

### 3. `createUserDirect.js`

Minimal debugging script.

```bash
node scripts/createUserDirect.js "email@example.com" "User Name" role [password]
```

---

### 4. `disableTrigger.sql`

SQL commands for reference. Run in Supabase Dashboard.

---

## 🎯 Available Roles

- `valet` - Valet staff member
- `kot` - Kitchen/Operations team
- `admin` - Administrator
- `council` - Council member (senior)
- `client` - Customer/Client

---

## 📖 Full Documentation

See: **`/SOLUTION-USER-CREATION.md`** for complete guide.

---

## 🐛 Common Issues

**Error: "Database error creating new user"**
→ Trigger is still enabled. Disable it in Supabase Dashboard.

**Error: "SUPABASE_SERVICE_ROLE_KEY not found"**
→ Add service key to `.env` file in project root.

**Error: "User already exists"**
→ Use a different email address.

---

## ✅ Test Command

```bash
# Test user creation (use a unique email)
node scripts/createUserManual.js "test@example.com" "Test User" admin
```

---

**Need help?** Check `/SOLUTION-USER-CREATION.md` or `/FIXING_USER_CREATION.md`

