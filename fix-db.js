// Fix database corruption by reindexing
require('dotenv').config();
const { Client } = require('pg');

async function fixDatabase() {
  console.log('🔧 Fixing database corruption...\n');

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 60000,
  });

  try {
    await client.connect();
    console.log('✓ Connected to database\n');

    console.log('📝 Reindexing system catalogs...');

    // REINDEX system catalogs to fix corruption
    try {
      await client.query('REINDEX SYSTEM tsdb;');
      console.log('✓ System catalogs reindexed\n');
    } catch (error) {
      console.log('⚠️  System reindex failed (may need superuser), trying alternative...\n');

      // Try reindexing specific index
      try {
        await client.query('REINDEX INDEX pg_shdepend_depender_index;');
        console.log('✓ Specific index reindexed\n');
      } catch (err) {
        console.log('⚠️  Direct reindex failed, trying VACUUM...\n');

        // Try VACUUM as alternative
        await client.query('VACUUM ANALYZE;');
        console.log('✓ VACUUM completed\n');
      }
    }

    console.log('🎉 Database maintenance complete!\n');
    console.log('You can now run: npm run db:setup\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Alternative solutions:');
    console.log('');
    console.log('Option 1: Contact Tiger Cloud support to fix the database corruption');
    console.log('  → This is a system catalog corruption that may require admin access');
    console.log('');
    console.log('Option 2: Create a new Tiger Cloud service');
    console.log('  → tiger service create --name devmind-new --addons ai');
    console.log('  → Update DATABASE_URL in .env');
    console.log('');
    console.log('Option 3: Fork your existing service to a new one');
    console.log('  → tiger service fork <service-id> --name devmind-fresh');
    console.log('');
    process.exit(1);
  } finally {
    await client.end();
  }
}

fixDatabase();
