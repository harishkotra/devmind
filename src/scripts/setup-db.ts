import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

async function setupDatabase() {
  console.log('🚀 Setting up DevMind database...\n');

  // Use direct Client connection with longer timeout for setup
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: {
      rejectUnauthorized: false
    },
    connectionTimeoutMillis: 60000, // 60 seconds for setup
    query_timeout: 120000, // 2 minutes for long queries
  });

  try {
    console.log('📝 Connecting to database...');
    await client.connect();
    console.log('✓ Connected\n');

    // Read the schema SQL file
    const schemaPath = path.join(__dirname, '../../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    console.log('📝 Executing schema.sql...');

    // Execute the schema
    await client.query(schema);

    console.log('✓ Database schema created successfully');
    console.log('✓ Extensions enabled: vector, pg_textsearch');
    console.log('✓ Tables created: knowledge_entries');
    console.log('✓ Indexes created: BM25, vector, GIN');
    console.log('✓ Functions created: hybrid_search, update_search_vector');
    console.log('✓ Sample data inserted');

    console.log('\n🎉 Database setup complete!\n');

    await client.end();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error setting up database:', error);
    await client.end();
    process.exit(1);
  }
}

setupDatabase();
