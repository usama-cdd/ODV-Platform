/**
 * OpenAI Service Tests
 * Test suite for OpenAI integration
 */

import OpenAIService from '../../services/OpenAIService';
import { useOpenAI } from '../../hooks/useOpenAI';
import { renderHook, act } from '@testing-library/react-native';

// Mock OpenAI module
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue({
          choices: [{ message: { content: 'Test response' } }],
          usage: { total_tokens: 50 },
          model: 'gpt-4-turbo',
        }),
      },
    },
    embeddings: {
      create: jest.fn().mockResolvedValue({
        data: [{ embedding: [0.1, 0.2, 0.3] }],
        usage: { total_tokens: 10 },
      }),
    },
  }));
});

// Mock environment variables
const originalEnv = process.env;

beforeEach(() => {
  jest.resetModules();
  process.env = {
    ...originalEnv,
    REACT_APP_OPENAI_API_KEY: 'test-api-key',
    OPENAI_MODEL: 'gpt-4-turbo',
  };
});

afterEach(() => {
  process.env = originalEnv;
});

describe('OpenAIService', () => {
  describe('Initialization', () => {
    test('should initialize with API key', async () => {
      const status = OpenAIService.getStatus();
      expect(status.hasApiKey).toBe(true);
    });

    test('should handle missing API key gracefully', async () => {
      process.env.REACT_APP_OPENAI_API_KEY = '';
      process.env.OPENAI_API_KEY = '';
      
      // Reinitialize service
      await OpenAIService.initialize();
      
      const status = OpenAIService.getStatus();
      expect(status.hasApiKey).toBe(false);
    });
  });

  describe('Chat Completion', () => {
    test('should generate chat completion successfully', async () => {
      const messages = [
        { role: 'user', content: 'Hello' }
      ];

      const result = await OpenAIService.generateChatCompletion(messages);

      expect(result.success).toBe(true);
      expect(result.content).toBe('Test response');
      expect(result.usage).toBeDefined();
    });

    test('should handle chat completion errors', async () => {
      // Mock error
      const mockError = new Error('API Error');
      OpenAIService.client = {
        chat: {
          completions: {
            create: jest.fn().mockRejectedValue(mockError),
          },
        },
      };

      const messages = [{ role: 'user', content: 'Hello' }];
      const result = await OpenAIService.generateChatCompletion(messages);

      expect(result.success).toBe(false);
      expect(result.error).toBe('API Error');
    });
  });

  describe('Voice Commands', () => {
    test('should process voice command with context', async () => {
      const command = 'Show my assignments';
      const context = { userId: 'test-user' };

      const result = await OpenAIService.processVoiceCommand(command, context);

      expect(result.success).toBe(true);
      expect(result.content).toBe('Test response');
    });
  });

  describe('Assignment Analysis', () => {
    test('should analyze assignment data', async () => {
      const assignmentData = {
        id: 'test-assignment',
        duration: 120,
        earnings: 25.50,
      };

      const result = await OpenAIService.analyzeAssignmentData(assignmentData);

      expect(result.success).toBe(true);
      expect(result.content).toBe('Test response');
    });
  });

  describe('Smart Suggestions', () => {
    test('should generate smart suggestions', async () => {
      const userContext = {
        currentLocation: 'Downtown',
        activeAssignments: 2,
      };

      const result = await OpenAIService.generateSmartSuggestions(userContext);

      expect(result.success).toBe(true);
    });
  });

  describe('Embeddings', () => {
    test('should generate embeddings for text', async () => {
      const text = 'Test text for embeddings';

      const result = await OpenAIService.generateEmbeddings(text);

      expect(result.success).toBe(true);
      expect(result.embeddings).toEqual([0.1, 0.2, 0.3]);
    });
  });

  describe('Conversation Cache', () => {
    test('should cache and retrieve conversations', () => {
      const conversationId = 'test-conversation';
      const messages = [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there!' },
      ];

      OpenAIService.cacheConversation(conversationId, messages);
      const cached = OpenAIService.getCachedConversation(conversationId);

      expect(cached).toEqual(messages);
    });

    test('should clear conversation cache', () => {
      const conversationId = 'test-conversation';
      const messages = [{ role: 'user', content: 'Hello' }];

      OpenAIService.cacheConversation(conversationId, messages);
      OpenAIService.clearConversationCache();
      
      const cached = OpenAIService.getCachedConversation(conversationId);
      expect(cached).toEqual([]);
    });
  });

  describe('Configuration', () => {
    test('should update configuration', () => {
      const newConfig = {
        model: 'gpt-3.5-turbo',
        maxTokens: 500,
        temperature: 0.5,
      };

      OpenAIService.updateConfig(newConfig);
      const status = OpenAIService.getStatus();

      expect(status.model).toBe('gpt-3.5-turbo');
    });
  });
});

describe('useOpenAI Hook', () => {
  test('should provide OpenAI functionality', () => {
    const { result } = renderHook(() => useOpenAI());

    expect(result.current.generateChatCompletion).toBeDefined();
    expect(result.current.processVoiceCommand).toBeDefined();
    expect(result.current.analyzeAssignmentData).toBeDefined();
    expect(result.current.generateSmartSuggestions).toBeDefined();
    expect(result.current.isLoading).toBe(false);
  });

  test('should handle loading states', async () => {
    const { result } = renderHook(() => useOpenAI());

    await act(async () => {
      result.current.testConnection();
    });

    // Loading state should be managed properly
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  test('should provide status information', () => {
    const { result } = renderHook(() => useOpenAI());

    expect(result.current.status).toBeDefined();
    expect(typeof result.current.isReady).toBe('boolean');
    expect(typeof result.current.hasApiKey).toBe('boolean');
  });
});
