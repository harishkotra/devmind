// Try creating a new database within the same service
require('dotenv').config();
const { Client } = require('pg');

async function tryNewDatabase() {
  console.log('🔧 Attempting to create a new database...\n');

  // Connect to default postgres database
  const currentUrl = process.env.DATABASE_URL;
  const defaultDbUrl = currentUrl.replace(/\/[^\/]+$/, '/postgres');

  const client = new Client({
    connectionString: defaultDbUrl,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 30000,
  });

  try {
    await client.connect();
    console.log('✓ Connected to default database\n');

    // Try to create a new database
    const dbName = 'devmind';

    console.log(`📝 Creating database: ${dbName}...`);

    try {
      await client.query(`CREATE DATABASE ${dbName};`);
      console.log(`✓ Database '${dbName}' created successfully!\n`);
      console.log('Update your .env file:');
      console.log(`DATABASE_URL=${currentUrl.replace(/\/[^\/]+$/, '/' + dbName)}`);
      console.log('\nThen run: npm run db:setup\n');
    } catch (error) {
      if (error.message.includes('already exists')) {
        console.log(`✓ Database '${dbName}' already exists\n`);
        console.log('Update your .env file to use it:');
        console.log(`DATABASE_URL=${currentUrl.replace(/\/[^\/]+$/, '/' + dbName)}`);
        console.log('\nThen run: npm run db:setup\n');
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error('❌ Failed:', error.message);
    console.log('\nThis approach won\'t work. Please create a new Tiger Cloud service instead.\n');
    process.exit(1);
  } finally {
    await client.end();
  }
}

tryNewDatabase();
