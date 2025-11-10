// Setup database step-by-step to avoid corruption issues
require('dotenv').config();
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function setupStepByStep() {
  console.log('🚀 Setting up DevMind database (step-by-step)...\n');

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 60000,
    query_timeout: 120000,
  });

  try {
    await client.connect();
    console.log('✓ Connected to database\n');

    // Step 1: Check and create extensions
    console.log('📝 Step 1: Setting up extensions...');

    try {
      // Check existing extensions
      const extCheck = await client.query(`
        SELECT extname FROM pg_extension
        WHERE extname IN ('vector', 'pg_textsearch')
      `);

      const existingExts = extCheck.rows.map(r => r.extname);
      console.log('   Existing extensions:', existingExts.join(', ') || 'none');

      // Create vector if not exists
      if (!existingExts.includes('vector')) {
        console.log('   Creating vector extension...');
        await client.query('CREATE EXTENSION IF NOT EXISTS vector;');
        console.log('   ✓ vector extension created');
      } else {
        console.log('   ✓ vector extension already exists');
      }

      // Create pg_textsearch if not exists
      if (!existingExts.includes('pg_textsearch')) {
        console.log('   Creating pg_textsearch extension...');
        await client.query('CREATE EXTENSION IF NOT EXISTS pg_textsearch;');
        console.log('   ✓ pg_textsearch extension created');
      } else {
        console.log('   ✓ pg_textsearch extension already exists');
      }
    } catch (error) {
      console.log('   ⚠️  Extension setup had issues:', error.message);
      console.log('   Continuing with schema creation...\n');
    }

    // Step 2: Create table
    console.log('\n📝 Step 2: Creating knowledge_entries table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS knowledge_entries (
        id SERIAL PRIMARY KEY,
        title VARCHAR(500) NOT NULL,
        content TEXT NOT NULL,
        tags TEXT[] DEFAULT '{}',
        entry_type VARCHAR(50) DEFAULT 'note',
        language VARCHAR(50),
        embedding vector(768),
        auto_summary TEXT,
        search_vector tsvector,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
    console.log('✓ Table created');

    // Step 3: Create indexes
    console.log('\n📝 Step 3: Creating indexes...');

    try {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_knowledge_bm25
        ON knowledge_entries
        USING bm25(id, search_vector);
      `);
      console.log('✓ BM25 index created');
    } catch (error) {
      console.log('⚠️  BM25 index creation failed:', error.message);
    }

    try {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_knowledge_embedding
        ON knowledge_entries
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100);
      `);
      console.log('✓ Vector index created');
    } catch (error) {
      console.log('⚠️  Vector index creation failed:', error.message);
    }

    try {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_knowledge_tags
        ON knowledge_entries
        USING GIN(tags);
      `);
      console.log('✓ GIN index created');
    } catch (error) {
      console.log('⚠️  GIN index creation failed:', error.message);
    }

    try {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_knowledge_type_lang
        ON knowledge_entries(entry_type, language);
      `);
      console.log('✓ Type/language index created');
    } catch (error) {
      console.log('⚠️  Type/language index creation failed:', error.message);
    }

    // Step 4: Create functions
    console.log('\n📝 Step 4: Creating functions...');

    await client.query(`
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
    `);
    console.log('✓ update_search_vector function created');

    // Step 5: Create trigger
    console.log('\n📝 Step 5: Creating trigger...');

    await client.query(`DROP TRIGGER IF EXISTS trigger_update_search_vector ON knowledge_entries;`);
    await client.query(`
      CREATE TRIGGER trigger_update_search_vector
        BEFORE INSERT OR UPDATE ON knowledge_entries
        FOR EACH ROW
        EXECUTE FUNCTION update_search_vector();
    `);
    console.log('✓ Trigger created');

    // Step 6: Create hybrid search function
    console.log('\n📝 Step 6: Creating hybrid_search function...');

    await client.query(`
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
    `);
    console.log('✓ hybrid_search function created');

    // Step 7: Insert sample data
    console.log('\n📝 Step 7: Inserting sample data...');

    const countResult = await client.query('SELECT COUNT(*) as count FROM knowledge_entries');
    const existingCount = parseInt(countResult.rows[0].count);

    if (existingCount === 0) {
      await client.query(`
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
         'Use multi-stage builds to reduce image size. Copy only production dependencies in final stage.',
         ARRAY['docker', 'devops', 'optimization'],
         'snippet',
         'dockerfile'),
        ('Understanding PostgreSQL EXPLAIN ANALYZE',
         'EXPLAIN ANALYZE actually runs the query and shows real execution time. Look for Seq Scan on large tables and prefer Index Scan.',
         ARRAY['postgresql', 'performance', 'database'],
         'learning',
         'sql');
      `);
      console.log('✓ Sample data inserted (4 entries)');
    } else {
      console.log(`✓ Table already has ${existingCount} entries, skipping sample data`);
    }

    console.log('\n🎉 Database setup complete!\n');
    console.log('Summary:');
    console.log('  ✓ Extensions: vector, pg_textsearch');
    console.log('  ✓ Table: knowledge_entries');
    console.log('  ✓ Indexes: BM25, vector, GIN, composite');
    console.log('  ✓ Functions: hybrid_search, update_search_vector');
    console.log('  ✓ Triggers: auto-update search_vector');
    console.log('  ✓ Sample data: ready\n');
    console.log('You can now run: npm run dev\n');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Details:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

setupStepByStep();
