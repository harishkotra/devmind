import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

// Support for both OpenAI and Gaia nodes (OpenAI-compatible API)
const openai = new OpenAI({
  apiKey: process.env.GAIA_API_KEY || process.env.OPENAI_API_KEY,
  baseURL: process.env.GAIA_API_BASE_URL || undefined, // Use Gaia node if specified
});

/**
 * Generate embedding for text using embedding model
 * Returns a 1536-dimensional vector
 * Supports both OpenAI (text-embedding-ada-002) and Gaia nodes
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const embeddingModel = process.env.EMBEDDING_MODEL || 'text-embedding-ada-002';

    const response = await openai.embeddings.create({
      model: embeddingModel,
      input: text,
    });

    return response.data[0].embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    throw new Error('Failed to generate embedding');
  }
}

/**
 * Generate a summary for content using chat model
 * Supports both OpenAI (gpt-3.5-turbo) and Gaia nodes
 */
export async function generateSummary(content: string): Promise<string> {
  try {
    // If content is short, no need to summarize
    if (content.length < 150) {
      return content;
    }

    const chatModel = process.env.CHAT_MODEL || 'gpt-3.5-turbo';

    const response = await openai.chat.completions.create({
      model: chatModel,
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that creates concise summaries of technical content. Keep summaries to 1-2 sentences.',
        },
        {
          role: 'user',
          content: `Summarize this technical note:\n\n${content}`,
        },
      ],
      max_tokens: 100,
      temperature: 0.3,
    });

    return response.choices[0].message.content || content.substring(0, 150);
  } catch (error) {
    console.error('Error generating summary:', error);
    // Return first 150 chars if summary fails
    return content.substring(0, 150);
  }
}

/**
 * Auto-generate tags for content using chat model
 * Supports both OpenAI (gpt-3.5-turbo) and Gaia nodes
 */
export async function generateTags(title: string, content: string): Promise<string[]> {
  try {
    const chatModel = process.env.CHAT_MODEL || 'gpt-3.5-turbo';

    const response = await openai.chat.completions.create({
      model: chatModel,
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that generates relevant tags for technical content. Return only a comma-separated list of 3-5 lowercase tags.',
        },
        {
          role: 'user',
          content: `Generate tags for this:\nTitle: ${title}\nContent: ${content.substring(0, 300)}`,
        },
      ],
      max_tokens: 50,
      temperature: 0.5,
    });

    const tagsText = response.choices[0].message.content || '';
    return tagsText.split(',').map(tag => tag.trim().toLowerCase()).filter(tag => tag.length > 0);
  } catch (error) {
    console.error('Error generating tags:', error);
    return [];
  }
}

export default {
  generateEmbedding,
  generateSummary,
  generateTags,
};
