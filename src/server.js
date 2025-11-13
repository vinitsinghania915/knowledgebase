require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Storage = require('./services/storage');
const EmbeddingService = require('./services/embedding');
const HybridSearch = require('./services/hybridSearch');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || './data';
const MAX_RESULTS = parseInt(process.env.MAX_RESULTS || '10');

// Middleware
app.use(cors());
app.use(express.json());

// Initialize services
const storage = new Storage(DATA_DIR);
const embeddingService = new EmbeddingService();
const hybridSearch = new HybridSearch();

// Initialize embedding model and rebuild indexes on startup
let isInitialized = false;

async function initializeServices() {
  if (isInitialized) return;
  
  try {
    console.log('Initializing services...');
    await embeddingService.initialize();
    
    // Rebuild indexes with existing documents
    const documents = storage.getAllDocuments();
    if (documents.length > 0) {
      console.log(`Rebuilding indexes for ${documents.length} documents...`);
      hybridSearch.buildIndexes(documents);
    }
    
    isInitialized = true;
    console.log('Services initialized successfully');
  } catch (error) {
    console.error('Error initializing services:', error);
  }
}

// Initialize on startup
initializeServices();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', initialized: isInitialized });
});

// POST /knowledgebase - Ingest documents
app.post('/knowledgebase', async (req, res) => {
  try {
    const { text, title, category, tags, metadata } = req.body;

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'Text field is required and must be a non-empty string'
      });
    }

    // Ensure services are initialized
    if (!isInitialized) {
      await initializeServices();
    }

    // Generate embedding
    console.log('Generating embedding for document...');
    const embedding = await embeddingService.generateEmbedding(text);

    // Create document
    const document = {
      text: text.trim(),
      title: title || '',
      category: category || null,
      tags: Array.isArray(tags) ? tags : [],
      embedding: embedding,
      metadata: metadata || {}
    };

    // Store document
    const savedDocument = storage.addDocument(document);

    // Rebuild indexes
    const allDocuments = storage.getAllDocuments();
    hybridSearch.buildIndexes(allDocuments);

    console.log(`Document added with ID: ${savedDocument.id}`);

    res.status(201).json({
      message: 'Document added successfully',
      id: savedDocument.id,
      document: {
        id: savedDocument.id,
        title: savedDocument.title,
        category: savedDocument.category,
        tags: savedDocument.tags,
        createdAt: savedDocument.createdAt
      }
    });
  } catch (error) {
    console.error('Error adding document:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

// POST /query - Search documents
app.post('/query', async (req, res) => {
  try {
    const { query, limit, category, tags, semanticWeight, keywordWeight } = req.body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'Query field is required and must be a non-empty string'
      });
    }

    // Ensure services are initialized
    if (!isInitialized) {
      await initializeServices();
    }

    const searchLimit = limit && limit > 0 ? Math.min(limit, 100) : MAX_RESULTS;

    // Update weights if provided
    if (semanticWeight !== undefined && keywordWeight !== undefined) {
      hybridSearch.setWeights(semanticWeight, keywordWeight);
    }

    // Generate query embedding
    console.log('Generating embedding for query...');
    const queryEmbedding = await embeddingService.generateEmbedding(query.trim());

    // Perform hybrid search
    const results = hybridSearch.search(
      query.trim(),
      queryEmbedding,
      searchLimit,
      category || null,
      tags || null
    );

    console.log(`Found ${results.length} results for query: "${query}"`);

    res.json({
      query: query.trim(),
      results: results,
      count: results.length,
      limit: searchLimit
    });
  } catch (error) {
    console.error('Error searching documents:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

// DELETE /knowledgebase/:id - Delete a document
app.delete('/knowledgebase/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = storage.deleteDocument(id);

    if (!deleted) {
      return res.status(404).json({
        error: 'Not found',
        message: `Document with ID ${id} not found`
      });
    }

    // Rebuild indexes
    const allDocuments = storage.getAllDocuments();
    hybridSearch.buildIndexes(allDocuments);

    console.log(`Document deleted with ID: ${id}`);

    res.json({
      message: 'Document deleted successfully',
      id: id
    });
  } catch (error) {
    console.error('Error deleting document:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

// GET /knowledgebase/:id - Get a single document
app.get('/knowledgebase/:id', (req, res) => {
  try {
    const { id } = req.params;
    const document = storage.getDocument(id);

    if (!document) {
      return res.status(404).json({
        error: 'Not found',
        message: `Document with ID ${id} not found`
      });
    }

    // Don't return embedding in response (too large)
    const { embedding, ...docWithoutEmbedding } = document;

    res.json({
      document: docWithoutEmbedding
    });
  } catch (error) {
    console.error('Error getting document:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

// GET /knowledgebase - List all documents (without embeddings)
app.get('/knowledgebase', (req, res) => {
  try {
    const documents = storage.getAllDocuments().map(doc => {
      const { embedding, ...docWithoutEmbedding } = doc;
      return docWithoutEmbedding;
    });

    res.json({
      documents: documents,
      count: documents.length
    });
  } catch (error) {
    console.error('Error listing documents:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Knowledge Base Search API running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

