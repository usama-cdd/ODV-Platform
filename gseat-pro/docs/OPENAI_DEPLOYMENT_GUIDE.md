# OpenAI Infrastructure Deployment Guide

## Overview

This guide covers the deployment and configuration of OpenAI integration for GSeat-Pro mobile app and Firebase Functions.

## Prerequisites

- OpenAI API key with sufficient credits
- Firebase project with Functions enabled
- React Native development environment
- Node.js 18+ for Firebase Functions

## Environment Variables Setup

### 1. Mobile App (.env file)

The following environment variables are already configured in `gseat-pro/.env`:

```bash
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL="gpt-4-turbo"

# React Native specific
REACT_APP_OPENAI_API_KEY=your_openai_api_key_here
REACT_APP_OPENAI_MODEL="gpt-4-turbo"

# Expo specific (if using Expo)
EXPO_PUBLIC_OPENAI_API_KEY=your_openai_api_key_here
```

### 2. Firebase Functions Environment

Set environment variables for Firebase Functions:

```bash
# Navigate to functions directory
cd gseat-pro/functions

# Set OpenAI API key
firebase functions:config:set openai.api_key="your_openai_api_key_here"

# Set default model
firebase functions:config:set openai.model="gpt-4-turbo"

# Deploy configuration
firebase deploy --only functions:config
```

## Installation Steps

### 1. Install Dependencies

Mobile app dependencies are already installed:
- `openai` - OpenAI JavaScript client
- `@react-native-async-storage/async-storage` - For caching

Functions dependencies are already installed:
- `openai` - OpenAI Node.js client
- `firebase-functions` - Firebase Functions SDK
- `firebase-admin` - Firebase Admin SDK

### 2. Verify Installation

Run the test suite to verify OpenAI integration:

```bash
cd gseat-pro
npm test -- __tests__/services/OpenAIService.test.js
```

### 3. Test Local Development

Start the React Native development server:

```bash
cd gseat-pro
npm start
```

Test OpenAI functionality in the app:

```javascript
import { useOpenAI } from '../hooks/useOpenAI';

const TestComponent = () => {
  const { testConnection, isReady } = useOpenAI();
  
  useEffect(() => {
    if (isReady) {
      testConnection();
    }
  }, [isReady]);
};
```

## Firebase Functions Deployment

### 1. Deploy Functions

```bash
cd gseat-pro/functions
firebase deploy --only functions
```

### 2. Verify Function Deployment

Check Firebase Console for deployed functions:
- `processChatCompletion`
- `generateEmbeddings`
- `analyzeAssignmentData`
- `generateSmartSuggestions`
- `processVoiceCommand`

### 3. Test Functions

Use Firebase Functions emulator for local testing:

```bash
cd gseat-pro/functions
firebase emulators:start --only functions
```

## Configuration Options

### Model Configuration

Update models in `src/config/openai.config.js`:

```javascript
export const DEFAULT_CONFIG = {
  model: 'gpt-4-turbo',        // Primary model
  models: {
    chat: 'gpt-4-turbo',       // Chat completions
    embeddings: 'text-embedding-ada-002', // Embeddings
    vision: 'gpt-4-vision-preview',       // Image analysis
    fast: 'gpt-3.5-turbo',     // Quick responses
  },
};
```

### Rate Limiting

Configure rate limits to manage costs:

```javascript
rateLimits: {
  requestsPerMinute: 60,
  tokensPerMinute: 40000,
}
```

### Feature Flags

Enable/disable features:

```javascript
features: {
  voiceCommands: true,
  smartSuggestions: true,
  assignmentAnalysis: true,
  embeddings: true,
  vision: true,
}
```

## Security Considerations

### 1. API Key Protection

- ✅ API keys are stored in environment variables
- ✅ Firebase Functions provide server-side security
- ✅ Client-side fallback with proper error handling

### 2. User Authentication

All Firebase Functions require authentication:

```javascript
if (!context.auth) {
  throw new functions.https.HttpsError(
    'unauthenticated',
    'User must be authenticated.'
  );
}
```

### 3. Input Validation

Functions validate all inputs:

```javascript
if (!messages || !Array.isArray(messages)) {
  throw new functions.https.HttpsError(
    'invalid-argument',
    'Messages array is required.'
  );
}
```

## Monitoring and Logging

### 1. Usage Tracking

All AI requests are logged to Firestore:

```javascript
await admin.firestore().collection('ai_usage').add({
  userId: context.auth.uid,
  timestamp: admin.firestore.FieldValue.serverTimestamp(),
  model: response.model,
  usage: response.usage,
  type: 'chat_completion',
});
```

### 2. Error Monitoring

Errors are logged with context:

```javascript
console.error('Chat completion error:', error);
logger.error('OpenAI Service error:', error);
```

### 3. Cost Monitoring

Use the cost estimation utility:

```javascript
import { estimateCost } from '../src/config/openai.config';

const cost = estimateCost('gpt-4-turbo', inputTokens, outputTokens);
```

## Testing

### 1. Unit Tests

Run OpenAI service tests:

```bash
npm test -- __tests__/services/OpenAIService.test.js
```

### 2. Integration Tests

Test with real API (requires valid API key):

```bash
# Set test API key
export OPENAI_API_KEY="your_test_api_key"

# Run integration tests
npm run test:integration
```

### 3. Load Testing

Test rate limits and performance:

```bash
# Use Firebase Functions emulator
firebase emulators:start --only functions

# Run load tests against emulator
npm run test:load
```

## Troubleshooting

### Common Issues

1. **API Key Not Found**
   - Verify environment variables are set
   - Check `.env` file exists and is properly formatted
   - Restart development server after changes

2. **Rate Limit Exceeded**
   - Check OpenAI dashboard for usage
   - Implement request queuing
   - Reduce token limits

3. **Function Deployment Fails**
   - Verify Firebase project configuration
   - Check function syntax and dependencies
   - Review Firebase Console logs

4. **Authentication Errors**
   - Ensure user is logged in before calling functions
   - Verify Firebase Auth is properly configured
   - Check function security rules

### Debug Mode

Enable debug logging:

```javascript
import logger from '../utils/logger/LoggerService.js';
logger.setLevel('debug');
```

## Production Checklist

- [ ] OpenAI API key configured in production environment
- [ ] Firebase Functions deployed and tested
- [ ] Rate limiting configured appropriately
- [ ] Error monitoring enabled
- [ ] Usage tracking implemented
- [ ] Security rules validated
- [ ] Performance testing completed
- [ ] Cost monitoring in place

## Support

For issues with OpenAI integration:

1. Check Firebase Console logs
2. Review OpenAI API documentation
3. Test with Firebase Functions emulator
4. Verify environment configuration
5. Check network connectivity and API status

## Next Steps

After deployment:

1. Monitor usage and costs
2. Optimize prompts for better performance
3. Implement advanced features (embeddings, vision)
4. Add user feedback collection
5. Scale based on usage patterns
