# GSEAT Pro - Mobile Valet Operations Platform

## 🎯 Overview
GSEAT Pro is the mobile companion app for ODV's valet operations platform. It provides valets with all the tools they need to manage assignments, track earnings, handle equipment requests, and access training resources.

## 🚀 Features

### Core Features (Available to All Valets)
- **Assignments** - View and manage work schedules with enhanced history and navigation
- **Navigation** - Get directions to assignment locations using preferred map app
- **Wallet** - Track earnings, tips, and payouts
- **Parkology** - Access training modules and earn XP
- **Equipment** - Request and track equipment with AI-powered optimization
- **Swag Shop** - Purchase ODV apparel and merchandise with XP rewards

### Badge-Controlled Features
- **Claims** - Incident reporting (certified valets)
- **Invoicing** - Send payment links (leads/managers)
- **Square POS** - Take payments on the spot (authorized valets)
- **Onboarding** - Help new recruits (trainers)
- **Events** - Special event management (coordinators)
- **Manager Tools** - Comprehensive management suite (managers/leads)

## 🏗️ Architecture

### Technology Stack
- React Native with Expo
- Supabase for backend
- Integration with Lots business logic
- Real-time messaging with RealRap
- Voice-first interface with PTT

### Key Services
- `EquipmentService` - Equipment management from Lots
- `WorkHistoryService` - Assignment history and statistics
- `WalletService` - Earnings and payout tracking
- `BadgeService` - Permission and achievement system
- `NavigationService` - Multi-app navigation with user preferences

## 📱 Screens

### Home Screen (`/screens/HomeScreen.jsx`)
Dynamic tile-based navigation with badge-based visibility. Shows only the features each valet has access to based on their badges.

### Assignments (`/screens/assignments/EnhancedAssignmentsScreen.jsx`)
- Upcoming assignments tab
- History tab with year/week filtering
- Recent assignments quick access
- 50 assignments per page load
- Navigation integration for accepted assignments

### Equipment (`/screens/equipment/EquipmentScreen.jsx`)
- Location-based equipment tracking
- Request workflow with AI optimization
- Purchase authority display
- Integration with Ramp.com

### Swag Shop (`/screens/swag/SwagShopScreen.jsx`)
- ODV branded merchandise
- Category filtering
- XP rewards for purchases
- Cart management

### Parkology (`/screens/parkology/ParkologyDashboard.jsx`)
- Training modules by track
- XP progress tracking
- Badges and achievements
- Knowledge base access (planned)

## 🔐 Permission System

Permissions are controlled through the badge system:

```javascript
// Badge types that grant access
const badgePermissions = {
  'certified': ['claims'],
  'finance': ['invoicing'],
  'billing': ['invoicing'],
  'pos': ['square-pos'],
  'payments': ['square-pos'],
  'trainer': ['onboarding'],
  'kot': ['onboarding'],
  'events': ['events'],
  'coordinator': ['events'],
  'manager': ['all'],
  'lead': ['all'],
  'admin': ['all']
};
```

## 🎨 Design System

### Colors
- Primary: Vegas Gold (`#AEA36D`)
- Background: Dark (`#000000`)
- Cards: Dark Blue (`#1E2132`)
- Text Primary: White (`#FFFFFF`)
- Text Secondary: Gray (`#888888`)

### Components
- Badge-based tile visibility
- Consistent card styling
- Vegas Gold accent throughout
- Professional hospitality aesthetic

## 🚧 Development

### Setup
```bash
cd gseat-pro
npm install
npm start
```

### Key Dependencies
- `@supabase/supabase-js` - Database
- `react-navigation` - Navigation
- `@dnd-kit` - Drag and drop (equipment kanban)
- `react-native-vector-icons` - Icons

### Environment Variables
```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

## 📊 Data Integration

### Supabase Tables
- `assignments` - Work schedules
- `users` - Valet profiles with XP
- `badges` - Permissions and achievements
- `equipment_requests` - Equipment workflow
- `payouts` - Earnings and disbursements
- `parkology_lessons` - Training content

### Lots Integration
The app integrates with the Lots business logic layer:
```javascript
import { EquipmentService } from '@lots/equipment';
import { BadgeService } from '@lots/badges';
```

## 🔄 Recent Updates (October 2025)

### Assignment History Enhancement
- Increased page size from 25 to 50
- Added search functionality
- Recent assignments section
- Improved date filtering

### New Features Added
- Equipment management screen
- ODV Swag Shop
- Badge-based tile visibility
- Coming soon placeholders for future features

### Migration from Firebase
- Completed migration to Supabase
- Updated all services to use Supabase
- Maintained backward compatibility

## 🚀 Upcoming Features

### Parkology Knowledge Base Expansion
- ODV Policies section
- SOPs Library
- Contract Templates
- Company History
- System Guides
- Compliance Documents

### Additional Features
- Claims management system
- Invoice generation
- Square POS integration
- Event coordination tools
- Enhanced onboarding flow

## 📝 Notes

- The app uses a voice-first interface with PTT (push-to-talk)
- All features earn XP as part of the gamification system
- Equipment requests integrate with AI for cost optimization
- The badge system is the single source of truth for permissions

---

*GSEAT Pro - Empowering valets with mobile-first operations management*