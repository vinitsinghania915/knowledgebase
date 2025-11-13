# Knowledge Base Search with Hybrid Retrieval

A backend system for knowledge base search using hybrid retrieval (semantic + full-text search). This system implements the retrieval layer of a RAG (Retrieval-Augmented Generation) system, focusing on search quality through combined BM25 and vector similarity search.

## Features

- **Document Ingestion**: Store documents with automatic embedding generation
- **Hybrid Search**: Combines BM25 (keyword-based) and semantic (vector-based) search
- **Full-Text Search**: BM25 algorithm for keyword matching
- **Semantic Search**: Vector similarity search using cosine similarity
- **Highlighted Snippets**: Returns relevant text snippets from matching documents
- **Category & Tag Filtering**: Optional filters for search results
- **Document Management**: Add, delete, and retrieve documents

## Tech Stack

- **Node.js** with Express.js
- **@xenova/transformers**: For generating embeddings using `all-MiniLM-L6-v2` model
- **natural**: For BM25 full-text search and tokenization
- **JSON File Storage**: Persistent storage for documents
- **In-Memory Indexes**: BM25 and vector search indexes

## Setup Instructions

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd knowledgebase
```

2. Install dependencies:
```bash
npm install
```

3. (Optional) Create a `.env` file:
```bash
PORT=3000
DATA_DIR=./data
MAX_RESULTS=10
```

4. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

The server will start on `http://localhost:3000` (or the port specified in `.env`).

### First Run

On first run, the embedding model will be downloaded automatically. This may take a few minutes depending on your internet connection. The model is cached locally for subsequent runs.

## API Endpoints

### POST /knowledgebase

Ingest a document into the knowledge base.

**Request Body:**
```json
{
  "text": "The main content of the document",
  "title": "Document Title (optional)",
  "category": "Category name (optional)",
  "tags": ["tag1", "tag2"],
  "metadata": {}
}
```

**Response:**
```json
{
  "message": "Document added successfully",
  "id": "document-id",
  "document": {
    "id": "document-id",
    "title": "Document Title",
    "category": "Category name",
    "tags": ["tag1", "tag2"],
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### POST /query

Search for documents using hybrid search.

**Request Body:**
```json
{
  "query": "search query",
  "limit": 10,
  "category": "Category name (optional)",
  "tags": ["tag1", "tag2"],
  "semanticWeight": 0.6,
  "keywordWeight": 0.4
}
```

**Response:**
```json
{
  "query": "search query",
  "results": [
    {
      "id": "document-id",
      "title": "Document Title",
      "text": "Full text of the document",
      "category": "Category name",
      "tags": ["tag1", "tag2"],
      "score": 0.85,
      "bm25Score": 0.32,
      "vectorScore": 0.53,
      "snippet": "...relevant text snippet...",
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "count": 1,
  "limit": 10
}
```

### DELETE /knowledgebase/:id

Delete a document from the knowledge base.

**Response:**
```json
{
  "message": "Document deleted successfully",
  "id": "document-id"
}
```

### GET /knowledgebase/:id

Get a single document by ID.

### GET /knowledgebase

List all documents (without embeddings).

### GET /health

Health check endpoint.

## Scoring and Ranking Strategy

### Hybrid Search Algorithm

The system uses a hybrid approach that combines two search methods:

1. **BM25 (Keyword Search)**: Traditional information retrieval algorithm that scores documents based on term frequency and inverse document frequency.
2. **Vector Similarity (Semantic Search)**: Cosine similarity between query and document embeddings.

### Score Normalization

Both BM25 and vector similarity scores are normalized to the range [0, 1] to ensure fair combination:

```
normalized_score = (score - min_score) / (max_score - min_score)
```

If all scores are the same, they are set to the middle value (0.5).

### Score Combination

The final score is a weighted combination of normalized scores:

```
final_score = (semantic_weight × vector_score) + (keyword_weight × bm25_score)
```

**Default Weights:**
- Semantic Weight: 0.6 (60%)
- Keyword Weight: 0.4 (40%)

These weights can be customized per query by providing `semanticWeight` and `keywordWeight` in the request body.

### BM25 Scoring

BM25 score calculation:

```
score = Σ IDF(qi) × (f(qi, D) × (k1 + 1)) / (f(qi, D) + k1 × (1 - b + b × |D| / avgdl))
```

Where:
- `IDF(qi) = log((N - n(qi) + 0.5) / (n(qi) + 0.5) + 1)`
- `f(qi, D)`: Term frequency of query term `qi` in document `D`
- `|D|`: Document length
- `avgdl`: Average document length
- `k1 = 1.5`: Term frequency saturation parameter
- `b = 0.75`: Length normalization parameter
- `N`: Total number of documents
- `n(qi)`: Number of documents containing term `qi`

### Vector Similarity

Cosine similarity between query and document embeddings:

```
similarity = (A · B) / (||A|| × ||B||)
```

Where:
- `A`: Query embedding vector
- `B`: Document embedding vector
- `·`: Dot product
- `||A||`: Euclidean norm of vector A

### Ranking

Documents are ranked by final score in descending order. Only documents with a positive final score are returned.

### Snippet Generation

Snippets are generated by finding the best matching position in the document text based on query term matches, then extracting a window of text around that position (approximately 20 words before and after).

## Assumptions

1. **Document Storage**: Documents are stored in JSON files. For production use, consider migrating to a database.

2. **Embedding Model**: Uses `all-MiniLM-L6-v2` model, which provides a good balance between quality and performance. The model is loaded once and reused for all requests.

3. **Index Rebuilding**: Indexes are rebuilt after each document addition or deletion. For large-scale systems, consider incremental indexing.

4. **Memory Usage**: All documents and embeddings are loaded into memory. For very large knowledge bases, consider using a database with vector search capabilities.

5. **Tokenization**: Uses simple word tokenization. For better results with non-English text, consider language-specific tokenizers.

6. **Score Normalization**: Scores are normalized per-query batch. This ensures fair comparison within each query but may vary between queries.

7. **Default Weights**: Default weights (0.6 semantic, 0.4 keyword) are tuned for general use. Optimal weights may vary based on domain and query patterns.

8. **Query Processing**: Query text is tokenized and lowercased for BM25 search. For semantic search, the original query text is used.

9. **Error Handling**: Basic error handling is implemented. For production, consider more comprehensive error handling and logging.

10. **Concurrency**: The system handles concurrent requests but rebuilds indexes synchronously. For high-concurrency scenarios, consider asynchronous index updates.

## Project Structure

```
knowledgebase/
├── src/
│   ├── server.js              # Main Express server
│   └── services/
│       ├── storage.js         # Document storage service
│       ├── embedding.js       # Embedding generation service
│       ├── bm25.js           # BM25 search index
│       ├── vectorSearch.js   # Vector similarity search
│       └── hybridSearch.js   # Hybrid search orchestrator
├── data/                      # Data directory (created automatically)
│   └── documents.json        # Stored documents
├── package.json
├── README.md
└── postman-collection.json   # Postman collection for API testing
```

## Testing

Use the provided Postman collection to test the API endpoints. Import `postman-collection.json` into Postman and test the following:

1. Add documents using POST /knowledgebase
2. Search documents using POST /query
3. Delete documents using DELETE /knowledgebase/:id
4. Get documents using GET /knowledgebase/:id

## Performance Considerations

- **First Request**: The first request may be slower as the embedding model is loaded.
- **Index Rebuilding**: Adding or deleting documents triggers index rebuilding, which may take time for large knowledge bases.
- **Embedding Generation**: Generating embeddings for documents and queries takes time. Consider batching for bulk operations.

## Future Improvements

- [ ] Add pagination for search results
- [ ] Implement incremental index updates
- [ ] Add support for multiple languages
- [ ] Implement document update functionality
- [ ] Add database persistence (PostgreSQL with pgvector)
- [ ] Add caching for frequently searched queries
- [ ] Implement batch document ingestion
- [ ] Add more sophisticated snippet highlighting
- [ ] Add search analytics and metrics

## License

MIT

