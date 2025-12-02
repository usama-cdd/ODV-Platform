/**
 * OpenAI Cloud Functions
 * Firebase Cloud Functions for OpenAI integration
 * Handles server-side GPT operations and secure API calls
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const OpenAI = require('openai');

// Lazy initializer for OpenAI client
function getOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing OpenAI API key (OPENAI_API_KEY environment variable)');
  }
  return new OpenAI({ apiKey });
}

/**
 * Process chat completion request
 * Secure server-side OpenAI API calls
 */
exports.processChatCompletion = functions.https.onCall(async (data, context) => {
  try {
    // Verify authentication
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated to use AI features.'
      );
    }

    const { messages, options = {} } = data;

    if (!messages || !Array.isArray(messages)) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Messages array is required.'
      );
    }

    // Default options
    const requestOptions = {
      model: options.model || 'gpt-4-turbo',
      messages: messages,
      max_tokens: Math.min(options.maxTokens || 1000, 2000), // Cap at 2000 tokens
      temperature: Math.max(0, Math.min(options.temperature || 0.7, 1)), // Clamp 0-1
    };

    console.log('Processing chat completion for user:', context.auth.uid);

    const openai = getOpenAI();
    const response = await openai.chat.completions.create(requestOptions);

    // Log usage for monitoring
    await admin.firestore.collection('ai_usage').add({
      userId: context.auth.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      model: response.model,
      usage: response.usage,
      type: 'chat_completion',
    });

    return {
      success: true,
      content: response.choices[0].message.content,
      usage: response.usage,
      model: response.model,
    };

  } catch (error) {
    console.error('Chat completion error:', error);
    
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    throw new functions.https.HttpsError(
      'internal',
      'Failed to process chat completion.',
      error.message
    );
  }
});

/**
 * Generate embeddings for text
 */
exports.generateEmbeddings = functions.https.onCall(async (data, context) => {
  try {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated.'
      );
    }

    const { text, model = 'text-embedding-ada-002' } = data;

    if (!text || typeof text !== 'string') {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Text string is required.'
      );
    }

    console.log('Generating embeddings for user:', context.auth.uid);

    const response = await openai.embeddings.create({
      model: model,
      input: text,
    });

    // Log usage
    await admin.firestore.collection('ai_usage').add({
      userId: context.auth.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      model: model,
      usage: response.usage,
      type: 'embeddings',
    });

    return {
      success: true,
      embeddings: response.data[0].embedding,
      usage: response.usage,
    };

  } catch (error) {
    console.error('Embeddings error:', error);
    
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    throw new functions.https.HttpsError(
      'internal',
      'Failed to generate embeddings.',
      error.message
    );
  }
});

/**
 * Analyze valet assignment data
 */
exports.analyzeAssignmentData = functions.https.onCall(async (data, context) => {
  try {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated.'
      );
    }

    const { assignmentData } = data;

    if (!assignmentData) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Assignment data is required.'
      );
    }

    const prompt = `Analyze this valet assignment data and provide actionable insights:
    ${JSON.stringify(assignmentData)}
    
    Focus on:
    1. Performance metrics and trends
    2. Efficiency opportunities
    3. Potential issues or risks
    4. Recommendations for improvement
    
    Provide a structured response with clear, actionable insights.`;

    const messages = [
      {
        role: 'system',
        content: 'You are an expert valet operations analyst. Provide clear, actionable insights based on assignment data.'
      },
      {
        role: 'user',
        content: prompt
      }
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: messages,
      max_tokens: 500,
      temperature: 0.3,
    });

    // Log usage
    await admin.firestore.collection('ai_usage').add({
      userId: context.auth.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      model: 'gpt-4-turbo',
      usage: response.usage,
      type: 'assignment_analysis',
    });

    return {
      success: true,
      analysis: response.choices[0].message.content,
      usage: response.usage,
    };

  } catch (error) {
    console.error('Assignment analysis error:', error);
    
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    throw new functions.https.HttpsError(
      'internal',
      'Failed to analyze assignment data.',
      error.message
    );
  }
});

/**
 * Generate smart suggestions for valet operations
 */
exports.generateSmartSuggestions = functions.https.onCall(async (data, context) => {
  try {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated.'
      );
    }

    const { userContext, suggestionType = 'general' } = data;

    let prompt;
    switch (suggestionType) {
      case 'performance':
        prompt = `Based on this valet's performance data, suggest 3 specific actions to improve:
        ${JSON.stringify(userContext)}`;
        break;
      case 'efficiency':
        prompt = `Based on this operational context, suggest 3 efficiency improvements:
        ${JSON.stringify(userContext)}`;
        break;
      default:
        prompt = `Based on this valet app context, suggest 3 helpful next actions:
        ${JSON.stringify(userContext)}`;
    }

    const messages = [
      {
        role: 'system',
        content: 'You are a helpful assistant for valet parking operations. Provide specific, actionable suggestions.'
      },
      {
        role: 'user',
        content: prompt
      }
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: messages,
      max_tokens: 300,
      temperature: 0.4,
    });

    // Log usage
    await admin.firestore.collection('ai_usage').add({
      userId: context.auth.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      model: 'gpt-4-turbo',
      usage: response.usage,
      type: 'smart_suggestions',
      suggestionType: suggestionType,
    });

    return {
      success: true,
      suggestions: response.choices[0].message.content,
      usage: response.usage,
    };

  } catch (error) {
    console.error('Smart suggestions error:', error);
    
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    throw new functions.https.HttpsError(
      'internal',
      'Failed to generate smart suggestions.',
      error.message
    );
  }
});

/**
 * Process voice command with AI
 */
exports.processVoiceCommand = functions.https.onCall(async (data, context) => {
  try {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated.'
      );
    }

    const { command, context: voiceContext = {} } = data;

    if (!command || typeof command !== 'string') {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Voice command is required.'
      );
    }

    const systemPrompt = `You are an AI assistant for GSeat-Pro valet parking app.
    Help users with:
    - Assignment management and check-ins
    - Earnings and wallet information
    - Navigation and location services
    - App features and troubleshooting
    
    Be concise, helpful, and action-oriented.
    Context: ${JSON.stringify(voiceContext)}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: command }
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo',
      messages: messages,
      max_tokens: 200,
      temperature: 0.3,
    });

    // Log usage
    await admin.firestore.collection('ai_usage').add({
      userId: context.auth.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      model: 'gpt-4-turbo',
      usage: response.usage,
      type: 'voice_command',
    });

    return {
      success: true,
      response: response.choices[0].message.content,
      usage: response.usage,
    };

  } catch (error) {
    console.error('Voice command error:', error);
    
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }

    throw new functions.https.HttpsError(
      'internal',
      'Failed to process voice command.',
      error.message
    );
  }
});
