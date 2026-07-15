<p align="center">
  <img src="../../apps/web/public/logo.svg" alt="Vora Logo" width="96" height="96" />
</p>

<h1 align="center">Vora — Database Package</h1>

<p align="center">
  <strong>The central data layer powering Vora, featuring PostgreSQL, Prisma ORM, and pgvector for semantic search and RAG capabilities.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/prisma-5.0.0-2D3748?style=flat-square&logo=prisma" />
  <img src="https://img.shields.io/badge/postgresql-15+-4169E1?style=flat-square&logo=postgresql" />
  <img src="https://img.shields.io/badge/pgvector-0.1.7-blueviolet?style=flat-square" />
  <img src="https://img.shields.io/badge/typescript-5-3178c6?style=flat-square&logo=typescript" />
</p>

---

## ✨ Overview

The `@ai-chatbot/database` package provides a shared Prisma ORM client and database schema across the Vora monorepo. It leverages **PostgreSQL** combined with the **pgvector** extension to natively store and query vector embeddings alongside relational data.

### Key Features
- **Centralized Schema**: A single source of truth for all database models (Users, Conversations, Messages, Files).
- **Native Vector Storage**: Uses `pgvector` (`vector(3072)`) to store embeddings for messages, document chunks, and memory summaries directly in the database.
- **RAG Ready**: Designed specifically to support Retrieval-Augmented Generation through semantic similarity search on the database level.
- **Monorepo Shared Client**: Easily importable into the Next.js frontend or Node/FastAPI backend services.

---

## 🗄️ Database Schema

The schema is built around relational integrity and advanced AI capabilities:

### Core Models

| Model | Purpose | Key Features |
|---|---|---|
| **User** | Authentication & preferences | OAuth support, JSON settings, cascade deletes |
| **Conversation** | Chat session management | Folders, pinned/archived states |
| **Message** | Individual chat turns | Role-based (User/AI/System), token tracking, **Vector Embeddings** |
| **File** | User uploads & documents | Status tracking (Pending/Processed), MIME types |
| **DocumentChunk** | RAG knowledge base | Granular text chunks, **Vector Embeddings** |
| **MemorySummary** | Cross-session intelligence | Persistent context summarization, **Vector Embeddings** |
| **UsageLog** | Analytics & billing | Token tracking by model, indexed for fast aggregation |

### AI & Vector Embeddings (`pgvector`)

Embeddings are stored natively using `Unsupported("vector(3072)")`. This allows for highly efficient similarity search queries (Cosine, L2 distance, Inner Product) directly via Prisma raw queries.

Vectors are attached to:
- `Message.embedding`: For semantic chat history search.
- `DocumentChunk.embedding`: For grounded document retrieval (RAG).
- `MemorySummary.embedding`: For injecting relevant long-term memory into current context.

---

## 🚀 Setup & Installation

### Prerequisites
- Node.js 18+
- PostgreSQL 15+ with the `pgvector` extension installed.

### 1. Environment Variables

Create a `.env` file in this package (or use the monorepo root `.env`):

```env
# Connection string to your PostgreSQL instance
DATABASE_URL="postgresql://user:password@localhost:5432/aether_ai?schema=public"

# Direct URL for Prisma migrations if using connection pooling (e.g., Supabase)
DIRECT_URL="postgresql://user:password@localhost:5432/aether_ai?schema=public"
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Database Migration & Generation

To push the schema to your database and generate the TypeScript client:

```bash
# Push schema changes to the database (creates tables & pgvector extension)
npx prisma db push

# Generate the Prisma Client
npx prisma generate
```

*(Note: The schema automatically enables the `postgresqlExtensions` preview feature and the `vector` extension).*

---

## 🛠️ Usage in other packages

Import the database client in any application within the monorepo:

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Example: Standard relational query
const user = await prisma.user.findUnique({
  where: { email: 'hello@example.com' },
  include: { conversations: true }
});

// Example: Vector similarity search (using raw SQL)
const embedding = [0.1, 0.2, ...]; // 3072 dimensions
const matches = await prisma.$queryRaw`
  SELECT "id", "content", 1 - ("embedding" <=> ${embedding}::vector) as similarity
  FROM "DocumentChunk"
  WHERE "fileId" = ${fileId}
  ORDER BY "embedding" <=> ${embedding}::vector
  LIMIT 5;
`;
```

---

<p align="center">
  <strong>Built with 🧠 for the future of local AI</strong><br/>
  <em>Your conversations. Your hardware. Your data.</em>
</p>
