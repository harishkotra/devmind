// Quick connection test script
require('dotenv').config();
const { Client } = require('pg');

async function testConnection() {
  console.log('🔍 Testing database connection...\n');

  const connectionString = process.env.DATABASE_URL;

  // Show masked URL
  const masked = connectionString.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:****@');
  console.log('URL:', masked);
  console.log('');

  // Check if password is present
  if (!connectionString.includes(':') || connectionString.indexOf(':@') > -1) {
    console.log('❌ ERROR: Password appears to be missing!');
    console.log('');
    console.log('Your DATABASE_URL should look like:');
    console.log('postgres://username:PASSWORD@host:port/database');
    console.log('                    ^^^^^^^^');
    console.log('');
    process.exit(1);
  }

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  });

  try {
    await client.connect();
    console.log('✅ Connection successful!\n');

    const res = await client.query('SELECT version()');
    console.log('📊 Database version:');
    console.log(res.rows[0].version.substring(0, 100) + '...\n');

    // Check for required extensions
    const extRes = await client.query(`
      SELECT extname, extversion
      FROM pg_extension
      WHERE extname IN ('vector', 'pg_textsearch')
      ORDER BY extname
    `);

    console.log('🔌 Extensions:');
    if (extRes.rows.length > 0) {
      extRes.rows.forEach(ext => {
        console.log(`  ✓ ${ext.extname} (${ext.extversion})`);
      });
    } else {
      console.log('  ⚠️  No vector or pg_textsearch extensions found');
      console.log('  → Your service needs AI add-ons enabled');
    }

    console.log('\n🎉 Connection test passed! You can now run: npm run db:setup\n');

  } catch (error) {
    console.log('❌ Connection failed!\n');
    console.log('Error:', error.message);
    console.log('');

    if (error.message.includes('password authentication failed')) {
      console.log('💡 The password is incorrect. Please check your credentials.');
    } else if (error.message.includes('timeout')) {
      console.log('💡 Connection timed out. Check:');
      console.log('   - Is your Tiger Cloud service running?');
      console.log('   - Is your IP allowed to connect?');
      console.log('   - Is the host/port correct?');
    } else if (error.message.includes('ENOTFOUND')) {
      console.log('💡 Hostname not found. Check your DATABASE_URL.');
    }

    process.exit(1);
  } finally {
    await client.end();
  }
}

testConnection();
