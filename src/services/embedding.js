const { pipeline } = require('@xenova/transformers');

class EmbeddingService {
  constructor() {
    this.model = null;
    this.modelName = 'Xenova/all-MiniLM-L6-v2'; // Using Xenova prefix for @xenova/transformers
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;
    
    try {
      console.log('Loading embedding model...');
      this.model = await pipeline(
        'feature-extraction',
        this.modelName,
        { quantized: false }
      );
      this.initialized = true;
      console.log('Embedding model loaded successfully');
    } catch (error) {
      console.error('Error loading embedding model:', error);
      throw error;
    }
  }

  async generateEmbedding(text) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const output = await this.model(text, {
        pooling: 'mean',
        normalize: true,
      });
      
      // @xenova/transformers returns a tensor-like object
      // The output shape depends on the pooling mode
      // With pooling='mean', we get a 1D vector
      let embedding;
      
      // Try to extract data from tensor
      if (output && output.data) {
        // Access tensor.data property (could be TypedArray)
        const data = output.data;
        embedding = Array.isArray(data) ? data : Array.from(data);
      } else if (output && typeof output.tolist === 'function') {
        // If tensor has tolist method
        embedding = output.tolist();
      } else if (Array.isArray(output)) {
        // If output is already an array
        embedding = output;
      } else if (output && output.shape && output.shape.length > 0) {
        // If it's a tensor, try to access underlying data
        // This is a fallback for different tensor implementations
        try {
          embedding = Array.from(output);
        } catch (e) {
          // If Array.from fails, try accessing data property
          if (output.data) {
            embedding = Array.from(output.data);
          } else {
            throw new Error('Unable to extract embedding from tensor');
          }
        }
      } else {
        // Last resort: try to convert directly
        embedding = Array.from(output);
      }
      
      // Flatten if nested and ensure it's a 1D array
      while (Array.isArray(embedding) && embedding.length > 0 && Array.isArray(embedding[0])) {
        embedding = embedding.flat();
      }
      
      // Ensure we have a valid embedding vector
      if (!Array.isArray(embedding) || embedding.length === 0) {
        throw new Error('Invalid embedding format');
      }
      
      return embedding;
    } catch (error) {
      console.error('Error generating embedding:', error);
      throw error;
    }
  }

  async generateEmbeddings(texts) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const embeddings = [];
      for (const text of texts) {
        const embedding = await this.generateEmbedding(text);
        embeddings.push(embedding);
      }
      return embeddings;
    } catch (error) {
      console.error('Error generating embeddings:', error);
      throw error;
    }
  }
}

module.exports = EmbeddingService;

