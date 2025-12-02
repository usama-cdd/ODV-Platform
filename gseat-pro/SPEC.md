# GSEAT Pro - Technical Specifications & API

*Last Updated: 2025-09-02*  
*Consolidated from: BUILD_INSTRUCTIONS.md, NATIVE_FEATURES_GUIDE.md, TESTING_DEPLOYMENT_GUIDE.md, and 8+ technical specification files*

## Development Environment Setup

### Prerequisites
- Node.js 18+ with npm
- Android Studio with SDK 34
- Java Development Kit 17
- Git

### Development Setup
```bash
# Clone and navigate
cd /workspace/odv-platform/gseat-pro

# Install dependencies
npm install --legacy-peer-deps

# Start Metro bundler
npm start

# Run on Android (in another terminal)
npm run android
```

### Android Studio Configuration
```bash
# Set ANDROID_HOME environment variable
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/tools
export PATH=$PATH:$ANDROID_HOME/tools/bin
export PATH=$PATH:$ANDROID_HOME/platform-tools

# Required SDK packages
- Android SDK Platform 34
- Android SDK Build-Tools 34.0.0
- Google Play Services
- Android Emulator
```

## Build & Deployment Specifications

### Development Build
```bash
npm run android                    # Debug build
npx react-native log-android      # View logs
```

### Production Build
```bash
cd android && ./gradlew assembleRelease    # APK build
cd android && ./gradlew bundleRelease      # App Bundle for Play Store
```

### Build Configuration
**File:** `android/app/build.gradle`
```gradle
android {
    compileSdkVersion 34
    buildToolsVersion "34.0.0"
    
    defaultConfig {
        applicationId "gseat.apperation"
        minSdkVersion 23
        targetSdkVersion 34
        versionCode 1
        versionName "1.0"
    }
    
    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}
```

### Signing Configuration
```gradle
android {
    signingConfigs {
        release {
            if (project.hasProperty('MYAPP_RELEASE_STORE_FILE')) {
                storeFile file(MYAPP_RELEASE_STORE_FILE)
                storePassword MYAPP_RELEASE_STORE_PASSWORD
                keyAlias MYAPP_RELEASE_KEY_ALIAS
                keyPassword MYAPP_RELEASE_KEY_PASSWORD
            }
        }
    }
}
```

## Firebase Integration Specifications

### Firebase Configuration
**Project Details:**
- **Project ID**: gseat-odv
- **Package Name**: gseat.apperation
- **API Key**: Auto-configured via google-services.json

### Firebase Services Used
```javascript
// Firebase v9 Modular SDK
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "auto-configured",
  authDomain: "gseat-odv.firebaseapp.com",
  projectId: "gseat-odv",
  storageBucket: "gseat-odv.appspot.com",
  messagingSenderId: "auto-configured",
  appId: "auto-configured"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
```

### Firestore Collections Structure
```javascript
// Users collection
users: {
  [userId]: {
    email: string,
    displayName: string,
    role: string, // 'valet', 'kot', 'admin'
    badges: string[], // Badge IDs for access control
    phonePoints: number,
    callStats: {
      totalCalls: number,
      answeredCalls: number,
      avgDuration: number
    },
    profile: {
      avatar: string,
      phone: string,
      address: object
    }
  }
}

// Assignments collection
assignments: {
  [assignmentId]: {
    clientId: string,
    valetId: string,
    date: string, // ISO date
    startTime: string,
    endTime: string,
    status: string,
    location: {
      address: string,
      coordinates: { lat: number, lng: number },
      geofence: { center: object, radius: number }
    },
    earnings: number,
    completed: boolean,
    documentation: {
      photos: string[],
      notes: string,
      customerInteractions: array
    }
  }
}

// Tickets collection (GSEATer)
tickets: {
  [ticketId]: {
    assignmentId: string,
    customerId: string,
    valetId: string,
    type: string, // 'damage', 'complaint', 'compliment'
    priority: string,
    status: string,
    description: string,
    photos: string[],
    resolution: {
      notes: string,
      resolvedBy: string,
      resolvedAt: timestamp
    }
  }
}

// Calls collection (Jack Phone System)
calls: {
  [callId]: {
    userId: string,
    clientId: string,
    customerId: string,
    duration: number,
    status: string, // 'answered', 'missed', 'busy'
    points: number,
    timestamp: timestamp,
    callType: string // 'incoming', 'outgoing'
  }
}

// Customers collection
customers: {
  [customerId]: {
    name: string,
    phone: string,
    email: string,
    vehicles: [{
      make: string,
      model: string,
      year: number,
      color: string,
      licensePlate: string,
      photos: string[]
    }],
    visits: number,
    loyaltyTier: string,
    preferences: object,
    tags: string[]
  }
}
```

## API Service Specifications

### UnifiedAuthService
```javascript
class UnifiedAuthService {
  constructor() {
    this.auth = getAuth();
    this.db = getFirestore();
  }

  // Authentication methods
  async signInWithEmailAndPassword(email, password)
  async signOut()
  async getCurrentUser()
  async getUserProfile(userId)
  async updateUserProfile(userId, updates)

  // Role and access management
  async getUserRole(userId)
  async hasPermission(userId, permission)
  async getUserBadges(userId)
  async addBadge(userId, badgeId)
}
```

### AssignmentService
```javascript
class AssignmentService {
  // Assignment CRUD operations
  async getAssignments(valetId, filters = {})
  async getAssignmentById(assignmentId)
  async acceptAssignment(assignmentId, valetId)
  async declineAssignment(assignmentId, valetId, reason)
  async completeAssignment(assignmentId, completionData)
  
  // Real-time listeners
  subscribeToAssignments(valetId, callback)
  subscribeToAssignmentUpdates(assignmentId, callback)
  
  // Status management
  async updateAssignmentStatus(assignmentId, status, metadata)
  async addAssignmentDocumentation(assignmentId, documentation)
}
```

### LocationService (Geofencing)
```javascript
class LocationService {
  // Location tracking
  async startLocationTracking()
  async stopLocationTracking()
  async getCurrentLocation()
  
  // Geofencing
  async createGeofence(location, radius)
  async removeGeofence(geofenceId)
  subscribeToGeofenceEvents(callback)
  
  // Check-in/out automation
  async handleGeofenceEnter(assignmentId)
  async handleGeofenceExit(assignmentId)
  async manualCheckIn(assignmentId, location)
  async manualCheckOut(assignmentId, location)
}
```

### VegasJackService (Phone System)
```javascript
class VegasJackService {
  // Access control
  async checkAccess(userId, feature)
  async getAvailablePhoneLines(userId)
  async validatePhoneAccess(userId, clientId)
  
  // Phone operations
  async sendSMS(fromNumber, toNumber, message, clientId)
  async initiateCall(fromNumber, toNumber, clientId)
  async getCallHistory(userId, filters)
  
  // Analytics and points
  async logPhoneActivity(activity)
  async awardCallPoints(userId, callId, points)
  async getPhoneStats(userId)
}
```

### WalletService (Early Cashout)
```javascript
class WalletService {
  // Earnings calculation
  async calculateEarnings(valetId, timeframe)
  async getEarningsBreakdown(valetId, period)
  async getPendingEarnings(valetId)
  
  // Cashout operations
  async requestEarlyCashout(valetId, amount)
  async calculateCashoutFee(amount, method)
  async processPayment(paymentData)
  
  // Transaction history
  async getTransactionHistory(valetId, filters)
  async getPayoutHistory(valetId)
}
```

## Voice Intelligence API Specifications

### VoiceAIAssistant
```javascript
class VoiceAIAssistant {
  constructor() {
    this.isListening = false;
    this.currentCommand = null;
  }

  // Voice recognition
  async startListening()
  async stopListening()
  async processVoiceCommand(audioData)
  
  // Natural language processing
  async parseCommand(transcript)
  async extractIntent(command)
  async validatePermissions(userId, intent)
  
  // Command execution
  async executeCommand(intent, parameters)
  async routeToService(intent, data)
  
  // Learning and improvement
  async recordInteraction(command, result, feedback)
  async updateLanguageModel(interactions)
}
```

### Voice Command Handlers
```javascript
// Emergency handler
async handleEmergencyCommand(location, details) {
  // "911 at BCP parking lot"
  const emergency = {
    location,
    details,
    timestamp: new Date(),
    userId: currentUser.id,
    priority: 'CRITICAL'
  };
  
  await EmergencyService.reportIncident(emergency);
  await NotificationService.alertEmergencyContacts(emergency);
}

// Coverage request handler
async handleCoverageRequest(venue, date, time) {
  // "Find me a cover for Friday at Rocco's"
  const coverageRequest = {
    requestingValet: currentUser.id,
    venue,
    date,
    time,
    status: 'pending'
  };
  
  await CoverageService.createRequest(coverageRequest);
  await NotificationService.notifyAvailableValets(coverageRequest);
}

// Client communication handler
async handleClientCommunication(clientId, action, details) {
  // "Email the client about their cancelled Saturday"
  const communication = {
    clientId,
    action, // 'email', 'call', 'text'
    details,
    sentBy: currentUser.id,
    timestamp: new Date()
  };
  
  await ClientCommunicationService.send(communication);
  await ActivityService.logCommunication(communication);
}
```

## Real-time Synchronization

### Firestore Listeners
```javascript
// Real-time assignment updates
const subscribeToAssignments = (valetId, callback) => {
  const q = query(
    collection(db, 'assignments'),
    where('valetId', '==', valetId),
    where('date', '>=', new Date()),
    orderBy('date', 'asc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const assignments = [];
    snapshot.forEach((doc) => {
      assignments.push({ id: doc.id, ...doc.data() });
    });
    callback(assignments);
  });
};

// Real-time location updates
const subscribeToLocationUpdates = (assignmentId, callback) => {
  const docRef = doc(db, 'assignments', assignmentId);
  
  return onSnapshot(docRef, (doc) => {
    if (doc.exists()) {
      const data = doc.data();
      callback(data.location, data.geofence);
    }
  });
};
```

## Security Specifications

### Authentication Flow
```javascript
// User login with role validation
const authenticateUser = async (email, password) => {
  try {
    // Firebase authentication
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    // Get user profile and role
    const profile = await getUserProfile(user.uid);
    
    // Validate user has app access
    const hasAccess = await validateAppAccess(user.uid, profile.role);
    
    if (!hasAccess) {
      throw new Error('Insufficient permissions for mobile app access');
    }
    
    return { user, profile };
  } catch (error) {
    console.error('Authentication failed:', error);
    throw error;
  }
};
```

### Permission System
```javascript
// Permission validation
const validatePermission = async (userId, requiredPermission) => {
  const userBadges = await getUserBadges(userId);
  const userRole = await getUserRole(userId);
  
  // Admin users have all permissions
  if (userRole === 'admin') return true;
  
  // Check role-based permissions
  const rolePermissions = ROLE_PERMISSIONS[userRole] || [];
  if (rolePermissions.includes(requiredPermission)) return true;
  
  // Check badge-based permissions
  const hasRequiredBadge = userBadges.some(badge => 
    BADGE_PERMISSIONS[badge]?.includes(requiredPermission)
  );
  
  return hasRequiredBadge;
};

const ROLE_PERMISSIONS = {
  'admin': ['*'], // All permissions
  'kot': ['manage_assignments', 'approve_requests', 'view_analytics'],
  'valet': ['view_assignments', 'accept_assignments', 'update_status']
};

const BADGE_PERMISSIONS = {
  'vegas_line_user': ['basic_phone_access'],
  'phone_supervisor': ['view_call_analytics', 'manage_team_calls'],
  'emergency_responder': ['handle_emergency_calls']
};
```

## Performance Specifications

### Memory Management
```javascript
// Component cleanup
useEffect(() => {
  const unsubscribe = subscribeToAssignments(valetId, handleAssignmentUpdate);
  
  return () => {
    unsubscribe(); // Clean up Firestore listeners
  };
}, [valetId]);

// Image optimization
const optimizeImage = async (imageUri) => {
  const compressedImage = await ImageResizer.createResizedImage(
    imageUri,
    800, // max width
    600, // max height
    'JPEG',
    80   // quality
  );
  return compressedImage.uri;
};
```

### Battery Optimization
```javascript
// Background location tracking
const configureBackgroundLocation = () => {
  return {
    enableHighAccuracy: false, // Use cell tower/WiFi when possible
    distanceFilter: 10,        // Only update if moved 10m
    interval: 30000,           // Update every 30 seconds
    fastestInterval: 15000,    // Fastest update 15 seconds
    showLocationDialog: true,
    forceRequestLocation: true,
    continueInBackground: true,
    notificationTitle: 'GSEAT Pro Location',
    notificationText: 'Tracking location for automatic check-in/out'
  };
};
```

## Testing Specifications

### Unit Tests
```javascript
// Assignment service tests
describe('AssignmentService', () => {
  test('should accept assignment successfully', async () => {
    const assignment = await AssignmentService.acceptAssignment('test-id', 'valet-id');
    expect(assignment.status).toBe('accepted');
    expect(assignment.valetId).toBe('valet-id');
  });
  
  test('should handle geofence events', async () => {
    const result = await LocationService.handleGeofenceEnter('assignment-id');
    expect(result.checkedIn).toBe(true);
  });
});
```

### Integration Tests
```javascript
// Voice command integration
describe('Voice Commands', () => {
  test('should process emergency command', async () => {
    const command = "911 at BCP parking lot";
    const result = await VoiceAIAssistant.processVoiceCommand(command);
    expect(result.intent).toBe('emergency');
    expect(result.location).toBe('BCP parking lot');
  });
});
```

## Deployment Specifications

### Google Play Store Configuration
```json
{
  "packageName": "gseat.apperation",
  "versionCode": 1,
  "versionName": "1.0.0",
  "category": "BUSINESS",
  "contentRating": "Everyone",
  "targetAudience": "Business professionals",
  "permissions": [
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_BACKGROUND_LOCATION",
    "android.permission.CAMERA",
    "android.permission.RECORD_AUDIO",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "com.google.android.c2dm.permission.RECEIVE"
  ]
}
```

### Build Variants
```gradle
android {
    buildTypes {
        debug {
            applicationIdSuffix ".debug"
            debuggable true
            minifyEnabled false
        }
        release {
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
            signingConfig signingConfigs.release
        }
        staging {
            applicationIdSuffix ".staging"
            debuggable true
            minifyEnabled true
        }
    }
}
```

## Troubleshooting & Debug Commands

### Common Build Issues
```bash
# Clear Metro cache
npx react-native start --reset-cache

# Clean Android build
cd android && ./gradlew clean && cd ..

# Reinstall dependencies
rm -rf node_modules && npm install --legacy-peer-deps

# Reset React Native environment
npx react-native doctor
```

### Debug Commands
```bash
# View React Native logs
adb logcat | grep ReactNativeJS

# View all app logs
adb logcat | grep "gseat.apperation"

# Deep link testing
adb shell am start -a android.intent.action.VIEW -d "gseatpro://debug"

# Check app permissions
adb shell dumpsys package gseat.apperation | grep permission
```

### Performance Monitoring
```bash
# Memory usage
adb shell dumpsys meminfo gseat.apperation

# CPU usage
adb shell top | grep gseat.apperation

# Network usage
adb shell dumpsys netstats | grep gseat.apperation
```

---

*This document defines the complete technical specifications for the GSEAT Pro mobile application. For business logic, see SYSTEM.md. For development journey, see JOURNEY.md.*