import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import knowledgeService from './services/knowledge';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', message: 'DevMind API is running' });
});

// Get statistics
app.get('/api/stats', async (req: Request, res: Response) => {
  try {
    const stats = await knowledgeService.getStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Create a new knowledge entry
app.post('/api/entries', async (req: Request, res: Response) => {
  try {
    const { title, content, tags, entry_type, language } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const entry = await knowledgeService.createEntry({
      title,
      content,
      tags,
      entry_type,
      language,
    });

    res.status(201).json(entry);
  } catch (error) {
    console.error('Error creating entry:', error);
    res.status(500).json({ error: 'Failed to create entry' });
  }
});

// Search knowledge base
app.post('/api/search', async (req: Request, res: Response) => {
  try {
    const { query, limit = 10 } = req.body;

    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const results = await knowledgeService.hybridSearch(query, limit);
    res.json(results);
  } catch (error) {
    console.error('Error searching:', error);
    res.status(500).json({ error: 'Failed to search' });
  }
});

// Get all entries with optional filters
app.get('/api/entries', async (req: Request, res: Response) => {
  try {
    const {
      entry_type,
      language,
      tags,
      limit = 50,
      offset = 0,
    } = req.query;

    const entries = await knowledgeService.getEntries({
      entry_type: entry_type as string,
      language: language as string,
      tags: tags ? (tags as string).split(',') : undefined,
      limit: Number(limit),
      offset: Number(offset),
    });

    res.json(entries);
  } catch (error) {
    console.error('Error fetching entries:', error);
    res.status(500).json({ error: 'Failed to fetch entries' });
  }
});

// Get a single entry by ID
app.get('/api/entries/:id', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const entry = await knowledgeService.getEntryById(id);

    if (!entry) {
      return res.status(404).json({ error: 'Entry not found' });
    }

    res.json(entry);
  } catch (error) {
    console.error('Error fetching entry:', error);
    res.status(500).json({ error: 'Failed to fetch entry' });
  }
});

// Update an entry
app.put('/api/entries/:id', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const updates = req.body;

    const entry = await knowledgeService.updateEntry(id, updates);

    if (!entry) {
      return res.status(404).json({ error: 'Entry not found' });
    }

    res.json(entry);
  } catch (error) {
    console.error('Error updating entry:', error);
    res.status(500).json({ error: 'Failed to update entry' });
  }
});

// Delete an entry
app.delete('/api/entries/:id', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const success = await knowledgeService.deleteEntry(id);

    if (!success) {
      return res.status(404).json({ error: 'Entry not found' });
    }

    res.json({ message: 'Entry deleted successfully' });
  } catch (error) {
    console.error('Error deleting entry:', error);
    res.status(500).json({ error: 'Failed to delete entry' });
  }
});

// Serve frontend for all other routes
app.get('*', (req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════╗
║                                                       ║
║   🧠 DevMind - AI-Powered Developer Second Brain     ║
║                                                       ║
║   Server running on: http://localhost:${PORT}       ║
║   API endpoint: http://localhost:${PORT}/api         ║
║                                                       ║
║   Powered by Agentic Postgres (Tiger Data)          ║
║   - pgvector for semantic search                     ║
║   - pg_textsearch for BM25 keyword search           ║
║   - Hybrid search with RRF ranking                   ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
  `);
});

export default app;
