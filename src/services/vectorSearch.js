class VectorSearch {
  constructor() {
    this.documents = [];
    this.embeddings = [];
  }

  buildIndex(documents) {
    this.documents = documents;
    this.embeddings = documents
      .map(doc => doc.embedding)
      .filter(emb => emb !== null && emb !== undefined);
  }

  cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) {
      return 0;
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  search(queryEmbedding, limit = 10, category = null, tags = null) {
    if (!queryEmbedding || this.documents.length === 0) {
      return [];
    }

    const results = this.documents
      .map((doc, index) => {
        if (!doc.embedding) {
          return null;
        }

        // Apply filters
        if (category && doc.category !== category) {
          return null;
        }

        if (tags && Array.isArray(tags) && tags.length > 0) {
          const docTags = doc.tags || [];
          const hasTag = tags.some(tag => docTags.includes(tag));
          if (!hasTag) {
            return null;
          }
        }

        const similarity = this.cosineSimilarity(queryEmbedding, doc.embedding);
        return {
          document: doc,
          score: similarity,
          index
        };
      })
      .filter(result => result !== null && result.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(result => ({
        document: result.document,
        score: result.score
      }));

    return results;
  }
}

module.exports = VectorSearch;

