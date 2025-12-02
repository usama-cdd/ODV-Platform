/**
 * OpenAI Configuration
 * Centralized configuration for OpenAI integration
 */

// Environment variable keys for different platforms
export const ENV_KEYS = {
  // React Native / Expo
  EXPO_PUBLIC_OPENAI_API_KEY: 'EXPO_PUBLIC_OPENAI_API_KEY',
  REACT_APP_OPENAI_API_KEY: 'REACT_APP_OPENAI_API_KEY',
  
  // Node.js / Firebase Functions
  OPENAI_API_KEY: 'OPENAI_API_KEY',
  
  // Model configuration
  OPENAI_MODEL: 'OPENAI_MODEL',
  REACT_APP_OPENAI_MODEL: 'REACT_APP_OPENAI_MODEL',
};

// Default configuration
export const DEFAULT_CONFIG = {
  model: 'gpt-4-turbo',
  maxTokens: 1000,
  temperature: 0.7,
  
  // Model options
  models: {
    chat: 'gpt-4-turbo',
    embeddings: 'text-embedding-ada-002',
    vision: 'gpt-4-vision-preview',
    fast: 'gpt-3.5-turbo',
  },
  
  // Feature flags
  features: {
    voiceCommands: true,
    smartSuggestions: true,
    assignmentAnalysis: true,
    embeddings: true,
    vision: true,
  },
  
  // Rate limiting
  rateLimits: {
    requestsPerMinute: 60,
    tokensPerMinute: 40000,
  },
  
  // Cache settings
  cache: {
    maxConversations: 50,
    conversationTTL: 3600000, // 1 hour in ms
  },
};

// Get API key from environment
export const getApiKey = () => {
  // Try different environment variable names
  return (
    process.env[ENV_KEYS.EXPO_PUBLIC_OPENAI_API_KEY] ||
    process.env[ENV_KEYS.REACT_APP_OPENAI_API_KEY] ||
    process.env[ENV_KEYS.OPENAI_API_KEY] ||
    null
  );
};

// Get model from environment
export const getModel = () => {
  return (
    process.env[ENV_KEYS.OPENAI_MODEL] ||
    process.env[ENV_KEYS.REACT_APP_OPENAI_MODEL] ||
    DEFAULT_CONFIG.model
  );
};

// Validate configuration
export const validateConfig = (config = {}) => {
  const errors = [];
  
  if (!config.apiKey && !getApiKey()) {
    errors.push('OpenAI API key is required');
  }
  
  if (config.maxTokens && (config.maxTokens < 1 || config.maxTokens > 4000)) {
    errors.push('maxTokens must be between 1 and 4000');
  }
  
  if (config.temperature && (config.temperature < 0 || config.temperature > 2)) {
    errors.push('temperature must be between 0 and 2');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
};

// Create configuration object
export const createConfig = (overrides = {}) => {
  const config = {
    ...DEFAULT_CONFIG,
    ...overrides,
    apiKey: overrides.apiKey || getApiKey(),
    model: overrides.model || getModel(),
  };
  
  const validation = validateConfig(config);
  
  if (!validation.isValid) {
    console.warn('OpenAI configuration validation failed:', validation.errors);
  }
  
  return config;
};

// Environment-specific configurations
export const ENVIRONMENT_CONFIGS = {
  development: {
    ...DEFAULT_CONFIG,
    model: 'gpt-3.5-turbo', // Use faster/cheaper model in dev
    maxTokens: 500,
    rateLimits: {
      requestsPerMinute: 30,
      tokensPerMinute: 20000,
    },
  },
  
  staging: {
    ...DEFAULT_CONFIG,
    model: 'gpt-4-turbo',
    maxTokens: 800,
  },
  
  production: {
    ...DEFAULT_CONFIG,
    model: 'gpt-4-turbo',
    maxTokens: 1000,
    rateLimits: {
      requestsPerMinute: 100,
      tokensPerMinute: 60000,
    },
  },
};

// Get environment-specific config
export const getEnvironmentConfig = (environment = 'development') => {
  return createConfig(ENVIRONMENT_CONFIGS[environment] || ENVIRONMENT_CONFIGS.development);
};

// Feature availability check
export const isFeatureEnabled = (feature, config = DEFAULT_CONFIG) => {
  return config.features[feature] === true;
};

// Model cost estimation (tokens to USD)
export const MODEL_COSTS = {
  'gpt-4-turbo': {
    input: 0.01 / 1000,  // $0.01 per 1K tokens
    output: 0.03 / 1000, // $0.03 per 1K tokens
  },
  'gpt-3.5-turbo': {
    input: 0.0005 / 1000,  // $0.0005 per 1K tokens
    output: 0.0015 / 1000, // $0.0015 per 1K tokens
  },
  'text-embedding-ada-002': {
    input: 0.0001 / 1000,  // $0.0001 per 1K tokens
    output: 0,
  },
};

// Estimate cost for a request
export const estimateCost = (model, inputTokens, outputTokens = 0) => {
  const costs = MODEL_COSTS[model];
  if (!costs) return 0;
  
  return (inputTokens * costs.input) + (outputTokens * costs.output);
};

export default {
  ENV_KEYS,
  DEFAULT_CONFIG,
  getApiKey,
  getModel,
  validateConfig,
  createConfig,
  getEnvironmentConfig,
  isFeatureEnabled,
  estimateCost,
};
