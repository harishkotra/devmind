#!/usr/bin/env node
import { Command } from 'commander';
import knowledgeService from './services/knowledge';
import dotenv from 'dotenv';

dotenv.config();

const program = new Command();

program
  .name('devmind')
  .description('DevMind CLI - Quickly capture and search your developer knowledge')
  .version('1.0.0');

// Add a new entry
program
  .command('add')
  .description('Add a new knowledge entry')
  .option('-t, --title <title>', 'Entry title')
  .option('-c, --content <content>', 'Entry content')
  .option('--type <type>', 'Entry type (note, snippet, bug-fix, learning, tip)', 'note')
  .option('-l, --language <language>', 'Programming language for snippets')
  .option('--tags <tags>', 'Comma-separated tags')
  .action(async (options) => {
    try {
      if (!options.title || !options.content) {
        console.error('❌ Error: Both --title and --content are required');
        process.exit(1);
      }

      console.log('📝 Creating entry...');

      const entry = await knowledgeService.createEntry({
        title: options.title,
        content: options.content,
        entry_type: options.type,
        language: options.language,
        tags: options.tags ? options.tags.split(',').map((t: string) => t.trim()) : undefined,
      });

      console.log('\n✓ Entry created successfully!');
      console.log(`  ID: ${entry.id}`);
      console.log(`  Title: ${entry.title}`);
      console.log(`  Type: ${entry.entry_type}`);
      console.log(`  Tags: ${entry.tags?.join(', ')}`);
      if (entry.auto_summary) {
        console.log(`  Summary: ${entry.auto_summary}`);
      }

      process.exit(0);
    } catch (error) {
      console.error('❌ Error creating entry:', error);
      process.exit(1);
    }
  });

// Search entries
program
  .command('search <query>')
  .description('Search your knowledge base using hybrid search')
  .option('-l, --limit <limit>', 'Maximum number of results', '5')
  .action(async (query, options) => {
    try {
      console.log(`🔍 Searching for: "${query}"\n`);

      const results = await knowledgeService.hybridSearch(query, Number(options.limit));

      if (results.length === 0) {
        console.log('No results found.');
        process.exit(0);
      }

      console.log(`Found ${results.length} result(s):\n`);

      results.forEach((result, index) => {
        console.log(`${index + 1}. ${result.title} [ID: ${result.id}]`);
        console.log(`   Type: ${result.entry_type} | Tags: ${result.tags?.join(', ')}`);
        console.log(`   Score: ${result.combined_score?.toFixed(4)} (Semantic: ${result.semantic_rank || 'N/A'}, Keyword: ${result.keyword_rank || 'N/A'})`);
        console.log(`   Preview: ${result.content.substring(0, 100)}...`);
        console.log('');
      });

      process.exit(0);
    } catch (error) {
      console.error('❌ Error searching:', error);
      process.exit(1);
    }
  });

// List entries
program
  .command('list')
  .description('List recent entries')
  .option('-l, --limit <limit>', 'Maximum number of entries', '10')
  .option('-t, --type <type>', 'Filter by entry type')
  .option('--language <language>', 'Filter by language')
  .action(async (options) => {
    try {
      const entries = await knowledgeService.getEntries({
        entry_type: options.type,
        language: options.language,
        limit: Number(options.limit),
      });

      if (entries.length === 0) {
        console.log('No entries found.');
        process.exit(0);
      }

      console.log(`📚 Recent entries (${entries.length}):\n`);

      entries.forEach((entry, index) => {
        console.log(`${index + 1}. ${entry.title} [ID: ${entry.id}]`);
        console.log(`   Type: ${entry.entry_type} | Language: ${entry.language || 'N/A'}`);
        console.log(`   Tags: ${entry.tags?.join(', ')}`);
        console.log(`   Created: ${entry.created_at}`);
        console.log('');
      });

      process.exit(0);
    } catch (error) {
      console.error('❌ Error listing entries:', error);
      process.exit(1);
    }
  });

// Show entry details
program
  .command('show <id>')
  .description('Show full details of an entry')
  .action(async (id) => {
    try {
      const entry = await knowledgeService.getEntryById(Number(id));

      if (!entry) {
        console.log('❌ Entry not found.');
        process.exit(1);
      }

      console.log('\n' + '='.repeat(60));
      console.log(`📄 ${entry.title}`);
      console.log('='.repeat(60));
      console.log(`ID: ${entry.id}`);
      console.log(`Type: ${entry.entry_type}`);
      console.log(`Language: ${entry.language || 'N/A'}`);
      console.log(`Tags: ${entry.tags?.join(', ')}`);
      console.log(`Created: ${entry.created_at}`);
      console.log(`Updated: ${entry.updated_at}`);
      if (entry.auto_summary) {
        console.log(`Summary: ${entry.auto_summary}`);
      }
      console.log('\nContent:');
      console.log('-'.repeat(60));
      console.log(entry.content);
      console.log('-'.repeat(60) + '\n');

      process.exit(0);
    } catch (error) {
      console.error('❌ Error showing entry:', error);
      process.exit(1);
    }
  });

// Delete entry
program
  .command('delete <id>')
  .description('Delete an entry')
  .action(async (id) => {
    try {
      const success = await knowledgeService.deleteEntry(Number(id));

      if (!success) {
        console.log('❌ Entry not found.');
        process.exit(1);
      }

      console.log('✓ Entry deleted successfully!');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error deleting entry:', error);
      process.exit(1);
    }
  });

// Stats
program
  .command('stats')
  .description('Show knowledge base statistics')
  .action(async () => {
    try {
      const stats = await knowledgeService.getStats();

      console.log('\n📊 DevMind Statistics\n');
      console.log(`Total Entries: ${stats.total_entries}`);
      console.log(`Entry Types: ${stats.entry_types}`);
      console.log(`Languages: ${stats.languages}`);
      console.log('\nBreakdown by Type:');
      stats.by_type.forEach((stat: any) => {
        console.log(`  - ${stat.entry_type}: ${stat.count}`);
      });
      console.log('');

      process.exit(0);
    } catch (error) {
      console.error('❌ Error fetching stats:', error);
      process.exit(1);
    }
  });

program.parse();
