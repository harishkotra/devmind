import pool from '../config/database';
import { generateEmbedding, generateSummary, generateTags } from './openai';

export interface KnowledgeEntry {
  id?: number;
  title: string;
  content: string;
  tags?: string[];
  entry_type?: 'note' | 'snippet' | 'bug-fix' | 'learning' | 'tip';
  language?: string;
  embedding?: number[];
  auto_summary?: string;
  created_at?: Date;
  updated_at?: Date;
}

export interface SearchResult extends KnowledgeEntry {
  semantic_rank?: number;
  keyword_rank?: number;
  combined_score?: number;
}

/**
 * Create a new knowledge entry with AI-generated metadata
 */
export async function createEntry(entry: KnowledgeEntry): Promise<KnowledgeEntry> {
  const client = await pool.connect();

  try {
    // Generate embedding for the combined title and content
    const textForEmbedding = `${entry.title}\n\n${entry.content}`;
    const embedding = await generateEmbedding(textForEmbedding);

    // Generate summary if content is long
    const summary = await generateSummary(entry.content);

    // Auto-generate tags if not provided
    let tags = entry.tags || [];
    if (tags.length === 0) {
      tags = await generateTags(entry.title, entry.content);
    }

    const result = await client.query(
      `INSERT INTO knowledge_entries
       (title, content, tags, entry_type, language, embedding, auto_summary)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        entry.title,
        entry.content,
        tags,
        entry.entry_type || 'note',
        entry.language,
        JSON.stringify(embedding),
        summary
      ]
    );

    return result.rows[0];
  } finally {
    client.release();
  }
}

/**
 * Perform hybrid search using both semantic and keyword search
 */
export async function hybridSearch(
  query: string,
  limit: number = 10
): Promise<SearchResult[]> {
  const client = await pool.connect();

  try {
    // Generate embedding for the search query
    const queryEmbedding = await generateEmbedding(query);

    const result = await client.query(
      `SELECT * FROM hybrid_search($1, $2, $3)`,
      [query, JSON.stringify(queryEmbedding), limit]
    );

    return result.rows;
  } finally {
    client.release();
  }
}

/**
 * Get all entries with optional filtering
 */
export async function getEntries(options: {
  entry_type?: string;
  language?: string;
  tags?: string[];
  limit?: number;
  offset?: number;
}): Promise<KnowledgeEntry[]> {
  const client = await pool.connect();

  try {
    let query = 'SELECT * FROM knowledge_entries WHERE 1=1';
    const params: any[] = [];
    let paramCount = 1;

    if (options.entry_type) {
      query += ` AND entry_type = $${paramCount}`;
      params.push(options.entry_type);
      paramCount++;
    }

    if (options.language) {
      query += ` AND language = $${paramCount}`;
      params.push(options.language);
      paramCount++;
    }

    if (options.tags && options.tags.length > 0) {
      query += ` AND tags && $${paramCount}`;
      params.push(options.tags);
      paramCount++;
    }

    query += ' ORDER BY created_at DESC';

    if (options.limit) {
      query += ` LIMIT $${paramCount}`;
      params.push(options.limit);
      paramCount++;
    }

    if (options.offset) {
      query += ` OFFSET $${paramCount}`;
      params.push(options.offset);
      paramCount++;
    }

    const result = await client.query(query, params);
    return result.rows;
  } finally {
    client.release();
  }
}

/**
 * Get a single entry by ID
 */
export async function getEntryById(id: number): Promise<KnowledgeEntry | null> {
  const client = await pool.connect();

  try {
    const result = await client.query(
      'SELECT * FROM knowledge_entries WHERE id = $1',
      [id]
    );

    return result.rows[0] || null;
  } finally {
    client.release();
  }
}

/**
 * Update an existing entry
 */
export async function updateEntry(id: number, updates: Partial<KnowledgeEntry>): Promise<KnowledgeEntry | null> {
  const client = await pool.connect();

  try {
    const setClauses: string[] = [];
    const params: any[] = [];
    let paramCount = 1;

    // If title or content changed, regenerate embedding
    if (updates.title || updates.content) {
      const current = await getEntryById(id);
      if (!current) return null;

      const newTitle = updates.title || current.title;
      const newContent = updates.content || current.content;
      const textForEmbedding = `${newTitle}\n\n${newContent}`;

      const embedding = await generateEmbedding(textForEmbedding);
      updates.embedding = embedding;
      updates.auto_summary = await generateSummary(newContent);
    }

    for (const [key, value] of Object.entries(updates)) {
      if (key === 'embedding') {
        setClauses.push(`${key} = $${paramCount}`);
        params.push(JSON.stringify(value));
      } else {
        setClauses.push(`${key} = $${paramCount}`);
        params.push(value);
      }
      paramCount++;
    }

    if (setClauses.length === 0) return null;

    params.push(id);
    const query = `
      UPDATE knowledge_entries
      SET ${setClauses.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await client.query(query, params);
    return result.rows[0] || null;
  } finally {
    client.release();
  }
}

/**
 * Delete an entry
 */
export async function deleteEntry(id: number): Promise<boolean> {
  const client = await pool.connect();

  try {
    const result = await client.query(
      'DELETE FROM knowledge_entries WHERE id = $1',
      [id]
    );

    return result.rowCount !== null && result.rowCount > 0;
  } finally {
    client.release();
  }
}

/**
 * Get statistics about the knowledge base
 */
export async function getStats(): Promise<any> {
  const client = await pool.connect();

  try {
    const result = await client.query(`
      SELECT
        COUNT(*) as total_entries,
        COUNT(DISTINCT entry_type) as entry_types,
        COUNT(DISTINCT language) as languages,
        array_agg(DISTINCT entry_type) as types_list
      FROM knowledge_entries
    `);

    const typeStats = await client.query(`
      SELECT entry_type, COUNT(*) as count
      FROM knowledge_entries
      GROUP BY entry_type
      ORDER BY count DESC
    `);

    return {
      ...result.rows[0],
      by_type: typeStats.rows
    };
  } finally {
    client.release();
  }
}

export default {
  createEntry,
  hybridSearch,
  getEntries,
  getEntryById,
  updateEntry,
  deleteEntry,
  getStats,
};
