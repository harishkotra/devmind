-- DevMind Database Schema
-- Enables hybrid search using pgvector (semantic) and pg_textsearch (keyword/BM25)

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_textsearch;

-- Knowledge entries table
-- Stores developer notes, code snippets, bug fixes, and learnings
CREATE TABLE IF NOT EXISTS knowledge_entries (
    id SERIAL PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,

    -- Metadata
    tags TEXT[] DEFAULT '{}',
    entry_type VARCHAR(50) DEFAULT 'note', -- note, snippet, bug-fix, learning, tip
    language VARCHAR(50), -- programming language for snippets

    -- AI-powered fields
    embedding vector(768), -- OpenAI ada-002 embeddings
    auto_summary TEXT, -- AI-generated summary

    -- Search optimization
    search_vector tsvector, -- For pg_textsearch BM25 indexing

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create BM25 index for keyword search using pg_textsearch
CREATE INDEX IF NOT EXISTS idx_knowledge_bm25
ON knowledge_entries
USING bm25(id, search_vector);

-- Create vector index for semantic search using pgvector
CREATE INDEX IF NOT EXISTS idx_knowledge_embedding
ON knowledge_entries
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Create GIN index for tags
CREATE INDEX IF NOT EXISTS idx_knowledge_tags
ON knowledge_entries
USING GIN(tags);

-- Create index on entry type and language
CREATE INDEX IF NOT EXISTS idx_knowledge_type_lang
ON knowledge_entries(entry_type, language);

-- Function to automatically update search_vector
CREATE OR REPLACE FUNCTION update_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(NEW.content, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(array_to_string(NEW.tags, ' '), '')), 'C');
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update search_vector on insert/update
DROP TRIGGER IF EXISTS trigger_update_search_vector ON knowledge_entries;
CREATE TRIGGER trigger_update_search_vector
    BEFORE INSERT OR UPDATE ON knowledge_entries
    FOR EACH ROW
    EXECUTE FUNCTION update_search_vector();

-- Hybrid search function using Reciprocal Rank Fusion (RRF)
-- Combines semantic search (pgvector) and keyword search (pg_textsearch BM25)
CREATE OR REPLACE FUNCTION hybrid_search(
    query_text TEXT,
    query_embedding vector(768),
    match_limit INT DEFAULT 10,
    rrf_k INT DEFAULT 60
)
RETURNS TABLE (
    id INT,
    title VARCHAR(500),
    content TEXT,
    tags TEXT[],
    entry_type VARCHAR(50),
    language VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE,
    semantic_rank BIGINT,
    keyword_rank BIGINT,
    combined_score DOUBLE PRECISION
) AS $$
BEGIN
    RETURN QUERY
    WITH semantic_search AS (
        SELECT
            ke.id,
            ROW_NUMBER() OVER (ORDER BY ke.embedding <=> query_embedding) AS rank
        FROM knowledge_entries ke
        WHERE ke.embedding IS NOT NULL
        ORDER BY ke.embedding <=> query_embedding
        LIMIT 20
    ),
    keyword_search AS (
        SELECT
            ke.id,
            ROW_NUMBER() OVER (ORDER BY bm25_score(ke.id, 'idx_knowledge_bm25')) AS rank
        FROM knowledge_entries ke
        WHERE ke.search_vector @@ plainto_tsquery('english', query_text)
        ORDER BY bm25_score(ke.id, 'idx_knowledge_bm25')
        LIMIT 20
    ),
    combined AS (
        SELECT
            COALESCE(s.id, k.id) AS entry_id,
            COALESCE(1.0 / (rrf_k + s.rank), 0.0) +
            COALESCE(1.0 / (rrf_k + k.rank), 0.0) AS score,
            s.rank AS semantic_rank,
            k.rank AS keyword_rank
        FROM semantic_search s
        FULL OUTER JOIN keyword_search k ON s.id = k.id
        ORDER BY score DESC
        LIMIT match_limit
    )
    SELECT
        ke.id,
        ke.title,
        ke.content,
        ke.tags,
        ke.entry_type,
        ke.language,
        ke.created_at,
        c.semantic_rank,
        c.keyword_rank,
        c.score AS combined_score
    FROM combined c
    JOIN knowledge_entries ke ON ke.id = c.entry_id
    ORDER BY c.score DESC;
END;
$$ LANGUAGE plpgsql;

-- View for recent entries
CREATE OR REPLACE VIEW recent_entries AS
SELECT
    id,
    title,
    content,
    tags,
    entry_type,
    language,
    created_at,
    updated_at,
    LEFT(content, 200) AS preview
FROM knowledge_entries
ORDER BY created_at DESC
LIMIT 50;

-- Insert some sample data
INSERT INTO knowledge_entries (title, content, tags, entry_type, language) VALUES
('Fix PostgreSQL Connection Pool Exhaustion',
 'When getting "sorry, too many clients" error, increase max_connections in postgresql.conf or use connection pooling with pgbouncer. Set pool_mode to transaction for better resource usage.',
 ARRAY['postgresql', 'database', 'performance'],
 'bug-fix',
 'sql'),

('React useEffect Cleanup Pattern',
 'Always return a cleanup function in useEffect to prevent memory leaks:

useEffect(() => {
  const subscription = source.subscribe();
  return () => subscription.unsubscribe();
}, []);',
 ARRAY['react', 'javascript', 'hooks'],
 'snippet',
 'javascript'),

('Docker Multi-stage Build Optimization',
 'Use multi-stage builds to reduce image size. Copy only production dependencies in final stage:

FROM node:18 AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-slim
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
CMD ["node", "dist/server.js"]',
 ARRAY['docker', 'devops', 'optimization'],
 'snippet',
 'dockerfile'),

('Understanding PostgreSQL EXPLAIN ANALYZE',
 'EXPLAIN ANALYZE actually runs the query and shows real execution time. Key things to look for:
- Seq Scan (bad for large tables)
- Index Scan (good)
- Nested Loop with high row count (can be slow)
- Hash Join (usually fast)
Check "Execution Time" vs "Planning Time" to identify bottlenecks.',
 ARRAY['postgresql', 'performance', 'database'],
 'learning',
 'sql');
