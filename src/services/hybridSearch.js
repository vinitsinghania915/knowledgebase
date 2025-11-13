const BM25Index = require('./bm25');
const VectorSearch = require('./vectorSearch');

class HybridSearch {
  constructor() {
    this.bm25Index = new BM25Index();
    this.vectorSearch = new VectorSearch();
    this.semanticWeight = 0.6; // Weight for semantic search
    this.keywordWeight = 0.4; // Weight for keyword search
  }

  buildIndexes(documents) {
    this.bm25Index.buildIndex(documents);
    this.vectorSearch.buildIndex(documents);
  }

  normalizeScores(results, minScore = 0, maxScore = 1) {
    if (results.length === 0) return results;

    const scores = results.map(r => r.score);
    const actualMin = Math.min(...scores);
    const actualMax = Math.max(...scores);
    const range = actualMax - actualMin;

    if (range === 0) {
      // All scores are the same, set to middle value
      return results.map(r => ({ ...r, score: (minScore + maxScore) / 2 }));
    }

    return results.map(r => ({
      ...r,
      score: minScore + ((r.score - actualMin) / range) * (maxScore - minScore)
    }));
  }

  combineResults(bm25Results, vectorResults, query, limit = 10) {
    // Normalize scores to [0, 1] range
    const normalizedBM25 = this.normalizeScores(bm25Results);
    const normalizedVector = this.normalizeScores(vectorResults);

    // Create a map of document IDs to combined scores
    const combinedScores = new Map();

    // Add BM25 scores
    normalizedBM25.forEach(result => {
      const docId = result.document.id;
      combinedScores.set(docId, {
        document: result.document,
        bm25Score: result.score * this.keywordWeight,
        vectorScore: 0,
        snippet: this.bm25Index.getHighlightedSnippet(
          result.document.text,
          query
        )
      });
    });

    // Add vector scores
    normalizedVector.forEach(result => {
      const docId = result.document.id;
      if (combinedScores.has(docId)) {
        const existing = combinedScores.get(docId);
        existing.vectorScore = result.score * this.semanticWeight;
        existing.finalScore = existing.bm25Score + existing.vectorScore;
      } else {
        combinedScores.set(docId, {
          document: result.document,
          bm25Score: 0,
          vectorScore: result.score * this.semanticWeight,
          finalScore: result.score * this.semanticWeight,
          snippet: this.bm25Index.getHighlightedSnippet(
            result.document.text,
            query
          )
        });
      }
    });

    // Calculate final scores for documents that only appear in one result set
    combinedScores.forEach((value, key) => {
      if (value.finalScore === undefined) {
        value.finalScore = value.bm25Score + value.vectorScore;
      }
    });

    // Convert to array and sort by final score
    const results = Array.from(combinedScores.values())
      .sort((a, b) => b.finalScore - a.finalScore)
      .slice(0, limit)
      .map(result => ({
        id: result.document.id,
        title: result.document.title,
        text: result.document.text,
        category: result.document.category,
        tags: result.document.tags,
        score: result.finalScore,
        bm25Score: result.bm25Score,
        vectorScore: result.vectorScore,
        snippet: result.snippet,
        createdAt: result.document.createdAt
      }));

    return results;
  }

  search(query, queryEmbedding, limit = 10, category = null, tags = null) {
    // Perform BM25 search
    const bm25Results = this.bm25Index.search(query, limit * 2);

    // Perform vector search
    const vectorResults = this.vectorSearch.search(
      queryEmbedding,
      limit * 2,
      category,
      tags
    );

    // Combine results
    const combinedResults = this.combineResults(
      bm25Results,
      vectorResults,
      query,
      limit
    );

    return combinedResults;
  }

  setWeights(semanticWeight, keywordWeight) {
    if (semanticWeight + keywordWeight !== 1.0) {
      console.warn('Weights do not sum to 1.0, normalizing...');
      const total = semanticWeight + keywordWeight;
      semanticWeight = semanticWeight / total;
      keywordWeight = keywordWeight / total;
    }
    this.semanticWeight = semanticWeight;
    this.keywordWeight = keywordWeight;
  }
}

module.exports = HybridSearch;

