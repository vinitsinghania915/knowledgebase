const natural = require('natural');

class BM25Index {
  constructor() {
    this.documents = [];
    this.tokenizer = new natural.WordTokenizer();
    this.tokenizedDocs = [];
    this.documentFrequencies = {};
    this.totalDocuments = 0;
    this.avgDocLength = 0;
    this.k1 = 1.5; // BM25 parameter
    this.b = 0.75; // BM25 parameter
  }

  buildIndex(documents) {
    this.documents = documents;
    this.totalDocuments = documents.length;
    this.tokenizedDocs = [];
    this.documentFrequencies = {};
    
    // Tokenize all documents
    documents.forEach((doc, docIndex) => {
      const text = (doc.title || '') + ' ' + (doc.text || '');
      const tokens = this.tokenizer.tokenize(text.toLowerCase()) || [];
      this.tokenizedDocs.push(tokens);
    });

    // Calculate document frequencies
    this.tokenizedDocs.forEach(tokens => {
      const uniqueTokens = new Set(tokens);
      uniqueTokens.forEach(token => {
        this.documentFrequencies[token] = (this.documentFrequencies[token] || 0) + 1;
      });
    });

    // Calculate average document length
    const totalLength = this.tokenizedDocs.reduce((sum, tokens) => sum + tokens.length, 0);
    this.avgDocLength = totalLength / this.totalDocuments || 1;
  }

  calculateBM25Score(queryTokens, docIndex) {
    if (docIndex >= this.tokenizedDocs.length) return 0;

    const docTokens = this.tokenizedDocs[docIndex];
    const docLength = docTokens.length;
    let score = 0;

    queryTokens.forEach(queryTerm => {
      const termFrequency = docTokens.filter(token => token === queryTerm).length;
      
      if (termFrequency === 0) return;

      const documentFrequency = this.documentFrequencies[queryTerm] || 0;
      if (documentFrequency === 0) return;

      const idf = Math.log(
        (this.totalDocuments - documentFrequency + 0.5) / (documentFrequency + 0.5) + 1
      );

      const numerator = termFrequency * (this.k1 + 1);
      const denominator = termFrequency + this.k1 * (1 - this.b + this.b * (docLength / this.avgDocLength));
      
      score += idf * (numerator / denominator);
    });

    return score;
  }

  search(query, limit = 10) {
    if (this.totalDocuments === 0) return [];

    const queryTokens = this.tokenizer.tokenize(query.toLowerCase()) || [];
    if (queryTokens.length === 0) return [];

    const scores = this.documents.map((doc, index) => ({
      document: doc,
      score: this.calculateBM25Score(queryTokens, index),
      index
    }));

    // Filter out zero scores and sort by score descending
    return scores
      .filter(result => result.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(result => ({
        document: result.document,
        score: result.score
      }));
  }

  getHighlightedSnippet(text, query, maxLength = 200) {
    const queryTokens = this.tokenizer.tokenize(query.toLowerCase()) || [];
    const words = text.split(/\s+/);
    const lowerWords = words.map(w => w.toLowerCase());
    
    // Find the best match position
    let bestStart = 0;
    let bestScore = 0;
    
    for (let i = 0; i < lowerWords.length; i++) {
      let score = 0;
      queryTokens.forEach(token => {
        if (lowerWords[i].includes(token)) {
          score += 1;
        }
      });
      if (score > bestScore) {
        bestScore = score;
        bestStart = i;
      }
    }
    
    // Extract snippet around best match
    const start = Math.max(0, bestStart - 10);
    const end = Math.min(words.length, bestStart + 20);
    let snippet = words.slice(start, end).join(' ');
    
    // Add ellipsis if needed
    if (start > 0) snippet = '...' + snippet;
    if (end < words.length) snippet = snippet + '...';
    
    // Truncate if too long
    if (snippet.length > maxLength) {
      snippet = snippet.substring(0, maxLength) + '...';
    }
    
    return snippet;
  }
}

module.exports = BM25Index;

