#!/usr/bin/env node
/**
 * Tiger Data Fork Helper
 *
 * This script demonstrates how to use Tiger Cloud's fork feature
 * to create separate knowledge contexts for different projects.
 *
 * Usage:
 * 1. Fork your service via Tiger CLI:
 *    tiger service fork <service-id> --name devmind-project-x
 *
 * 2. Update your .env to point to the new fork
 *
 * 3. Run the app with the forked database
 */

import { Command } from 'commander';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const program = new Command();

program
  .name('fork-helper')
  .description('Helper script for managing Tiger Data service forks')
  .version('1.0.0');

program
  .command('guide')
  .description('Show guide for creating and using database forks')
  .action(() => {
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║  🔱 DevMind Fork Guide - Project Context Isolation             ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝

Database forks allow you to create isolated knowledge contexts for
different projects while maintaining the same schema and application.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📌 Use Cases:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Project Isolation
   - Create a fork for each major project
   - Keep project-specific knowledge separate
   - Example: devmind-backend, devmind-frontend, devmind-mobile

2. Team Collaboration
   - Personal fork for individual notes
   - Team fork for shared knowledge
   - Merge insights by copying entries between forks

3. Testing & Development
   - Production knowledge base
   - Staging fork for testing new features
   - Development fork for experimentation

4. Client Separation (for consultants)
   - One fork per client project
   - Keep client knowledge isolated
   - Easy to archive when project ends

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚀 Creating a Fork with Tiger CLI:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# List your services to get the service ID
$ tiger service list

# Fork from current point in time
$ tiger service fork <service-id> --name devmind-backend-project

# Fork from last snapshot (faster, cost-effective)
$ tiger service fork <service-id> --name devmind-mobile --last-snapshot

# Fork to a specific point in time
$ tiger service fork <service-id> --name devmind-archived --to-timestamp "2024-01-01T00:00:00Z"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔧 Using Your Fork:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Get connection string for your new fork:
   $ tiger service get <new-fork-id> --with-password

2. Create a new .env file for this context:
   $ cp .env .env.backend-project

3. Update DATABASE_URL in the new .env file

4. Run DevMind with the fork:
   $ export $(cat .env.backend-project | xargs) && npm run dev

5. Or use multiple terminals with different forks!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💡 Pro Tips:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✓ Forks are fast and cheap with Tiger's zero-copy technology
✓ Use tags to indicate which project entries belong to
✓ Fork before major experiments to preserve your knowledge
✓ Archive old forks instead of deleting valuable knowledge
✓ Use --last-snapshot for faster, more economical forks

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📚 More Information:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Tiger CLI Docs: https://docs.tigerdata.cloud/use-tiger/tiger-cli/
Service Forks: https://docs.tigerdata.cloud/use-tiger/operations/

    `);
  });

program
  .command('create <service-id> <fork-name>')
  .description('Create a new fork of your service')
  .option('--last-snapshot', 'Fork from last snapshot (faster)')
  .action(async (serviceId, forkName, options) => {
    try {
      console.log(`\n🔱 Creating fork "${forkName}" from service ${serviceId}...\n`);

      const snapshotFlag = options.lastSnapshot ? '--last-snapshot' : '--now';
      const command = `tiger service fork ${serviceId} --name ${forkName} ${snapshotFlag}`;

      console.log(`Running: ${command}\n`);

      const { stdout, stderr } = await execAsync(command);

      if (stderr) {
        console.error('Error:', stderr);
        process.exit(1);
      }

      console.log(stdout);
      console.log('\n✅ Fork created successfully!');
      console.log('\nNext steps:');
      console.log('1. Get connection info: tiger service get <new-fork-id> --with-password');
      console.log('2. Update your .env file with the new DATABASE_URL');
      console.log('3. Run: npm run db:setup');
      console.log('4. Start the app: npm run dev\n');

    } catch (error: any) {
      console.error('❌ Error creating fork:', error.message);
      console.log('\nMake sure you have Tiger CLI installed:');
      console.log('  curl -fsSL https://install.tigerdata.cloud | sh\n');
      process.exit(1);
    }
  });

program.parse();
