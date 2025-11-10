# 🧠 DevMind - AI-Powered Developer Second Brain

**Never lose a solution again.** DevMind is your intelligent knowledge companion that captures, organizes, and retrieves your technical learnings using natural language and AI-powered hybrid search.

## 🎯 The Problem

As developers, we constantly encounter and solve problems, but knowledge gets scattered across:
- Browser bookmarks that pile up
- Slack messages that disappear
- Stack Overflow tabs we close
- Solutions we implement but forget

**DevMind solves this** by providing a single, intelligent repository for all your technical knowledge that you can query naturally.

## ✨ Features

### 🔍 Hybrid Search
Combines two powerful search methods using **Agentic Postgres**:
- **Semantic Search** (pgvector): Understands meaning and context
- **Keyword Search** (pg_textsearch BM25): Finds exact matches
- **Reciprocal Rank Fusion**: Intelligently combines results for optimal relevance

### 🤖 AI-Powered Intelligence
- **Auto-tagging**: AI generates relevant tags from your content
- **Smart Summaries**: Automatic summarization of long entries
- **Embeddings**: Supports OpenAI or **Gaia nodes** (decentralized AI)
- **Flexible**: Works with any OpenAI-compatible API

### 🔱 Database Forks for Project Contexts
Use Tiger Data's **zero-copy forks** to create isolated knowledge bases:
- Separate fork per project/client
- Development vs. Production knowledge
- Team vs. Personal notes
- Fast, economical, and independent

### 🛠️ Multiple Interfaces
- **Web UI**: Beautiful, modern interface
- **CLI**: Quick capture from terminal
- **REST API**: Integrate with your tools
- **Tiger MCP**: Natural language via Claude

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────┐
│           Your Developer Brain                  │
│  (Notes, Snippets, Bug Fixes, Learnings)       │
└─────────────────┬───────────────────────────────┘
                  │
         ┌────────▼────────┐
         │   DevMind CLI    │
         │   DevMind Web    │
         │   Tiger MCP      │
         └────────┬─────────┘
                  │
         ┌────────▼─────────┐
         │  Express API      │
         │  + OpenAI         │
         └────────┬──────────┘
                  │
         ┌────────▼──────────────────────┐
         │   Agentic Postgres            │
         │   (Tiger Cloud)               │
         │                               │
         │  ┌──────────┐  ┌───────────┐ │
         │  │ pgvector │  │pg_textsearch│
         │  │(semantic)│  │  (BM25)   │ │
         │  └──────────┘  └───────────┘ │
         │                               │
         │  🔱 Fast Forks (Zero-Copy)   │
         └───────────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites

1. **Tiger Cloud Account** (Free tier available)
   - Sign up at https://cloud.tigerdata.com
   - Create a new service with AI addons enabled

2. **AI API** (Choose one):
   - **Gaia Node** (Recommended - Decentralized AI)
     - Get access at https://www.gaianet.ai
   - **OpenAI API Key**
     - Get from https://platform.openai.com

3. **Node.js** 18+ and npm

### Installation

```bash
# Clone the repository
git clone https://github.com/harishkotra/devmind.git
cd devmind

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your Tiger Cloud and Gaia node (or OpenAI) credentials
# See GAIA_SETUP.md for Gaia node configuration

# Setup database
npm run db:setup

# Start the server
npm run dev
```

The app will be running at http://localhost:3000

## 📖 Usage

### Web Interface

1. Open http://localhost:3000
2. **Search**: Ask natural language questions
3. **Add Entry**: Create new notes/snippets
4. **Browse**: Filter by type and language
5. **Stats**: View your knowledge metrics

### CLI

```bash
# Add a new entry
npm run cli add -- \
  --title "Fix Docker Build Cache" \
  --content "Use BuildKit and layer caching..." \
  --type "tip" \
  --tags "docker,performance"

# Search your knowledge
npm run cli search "postgresql connection pool"

# List recent entries
npm run cli list --limit 10

# Show entry details
npm run cli show 5

# View statistics
npm run cli stats
```

### Using Database Forks

```bash
# Install Tiger CLI
curl -fsSL https://install.tigerdata.cloud | sh

# List your services
tiger service list

# Create a fork for a specific project
tiger service fork <service-id> --name devmind-backend-project

# Get connection string
tiger service get <new-fork-id> --with-password

# Update .env with new DATABASE_URL
# Now run DevMind with project-specific knowledge!
```

See full fork guide:
```bash
npm run cli -- tsx src/scripts/fork-helper.ts guide
```

## 🎨 Use Cases

### 1. Bug Fix Repository
Store every bug you've fixed with the solution:
```bash
npm run cli add -- \
  --title "Fix React useEffect Infinite Loop" \
  --content "Add dependency array to prevent..." \
  --type "bug-fix" \
  --language "javascript"
```

### 2. Code Snippet Library
Build your personal snippet collection:
```bash
npm run cli add -- \
  --title "PostgreSQL Index Creation" \
  --content "CREATE INDEX CONCURRENTLY..." \
  --type "snippet" \
  --language "sql"
```

### 3. Learning Journal
Document what you learn daily:
```bash
npm run cli add -- \
  --title "Understanding Database Indexes" \
  --content "Learned how B-tree indexes work..." \
  --type "learning"
```

### 4. Multi-Project Context Switching
Use forks to maintain separate knowledge bases:
- `devmind-main`: Personal general knowledge
- `devmind-project-a`: Client A specific notes
- `devmind-project-b`: Client B specific notes
- `devmind-experiments`: Testing and POCs

## 🔧 API Reference

### Search
```bash
POST /api/search
{
  "query": "how to optimize postgresql queries",
  "limit": 10
}
```

### Create Entry
```bash
POST /api/entries
{
  "title": "Entry Title",
  "content": "Content here...",
  "entry_type": "note",
  "language": "javascript",
  "tags": ["tag1", "tag2"]
}
```

### Get Entries
```bash
GET /api/entries?entry_type=snippet&language=python&limit=20
```

See full API docs in `/docs/api.md`

## 🧪 How It Works

### Hybrid Search Implementation

1. **User Query**: "How do I fix PostgreSQL connection issues?"

2. **Embedding Generation**: OpenAI converts query to 1536-dim vector

3. **Dual Search**:
   - **Semantic**: pgvector finds conceptually similar entries
   - **Keyword**: pg_textsearch BM25 finds exact/fuzzy matches

4. **Reciprocal Rank Fusion**: Combines both rankings:
   ```sql
   score = 1/(k + semantic_rank) + 1/(k + keyword_rank)
   ```

5. **Results**: Top-ranked entries from combined score

### Why This Matters

- **Semantic** catches: "database connection pool exhausted" even if you search "too many postgres clients"
- **Keyword** catches: exact error messages and specific terms
- **Together**: Best of both worlds!

### 1. pg_textsearch (BM25)
Modern full-text search directly in Postgres:
```sql
CREATE INDEX idx_knowledge_bm25
ON knowledge_entries
USING bm25(id, search_vector);
```

### 2. pgvector (Semantic Search)
Vector similarity search for AI:
```sql
CREATE INDEX idx_knowledge_embedding
ON knowledge_entries
USING ivfflat (embedding vector_cosine_ops);
```

### 3. Hybrid Search Function
Custom Postgres function combining both:
```sql
CREATE FUNCTION hybrid_search(
    query_text TEXT,
    query_embedding vector(1536),
    ...
)
```

### 4. Fast Database Forks
Zero-copy forks for project isolation:
```bash
tiger service fork <id> --name devmind-project --last-snapshot
```

### 5. Tiger MCP Integration
Natural language interface via Claude:
- Install: `tiger mcp install`
- Use Claude to manage your knowledge base
- Query, add, and organize entries conversationally

## 📊 Performance

- **Search Speed**: <100ms for hybrid search on 10K entries
- **Fork Creation**: <30 seconds (zero-copy technology)
- **Embedding Generation**: ~200ms per entry (OpenAI API)
- **Storage**: Efficient with pgvector compression

## 🛣️ Roadmap

- [ ] Browser extension for quick capture
- [ ] Slack/Discord bot integration
- [ ] Shared team knowledge bases
- [ ] Export to markdown/notion
- [ ] Advanced analytics and insights
- [ ] Mobile app