const fs = require('fs');
const path = require('path');

class Storage {
  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.documentsFile = path.join(dataDir, 'documents.json');
    this.ensureDataDir();
    this.documents = this.loadDocuments();
  }

  ensureDataDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  loadDocuments() {
    if (fs.existsSync(this.documentsFile)) {
      try {
        const data = fs.readFileSync(this.documentsFile, 'utf8');
        return JSON.parse(data);
      } catch (error) {
        console.error('Error loading documents:', error);
        return [];
      }
    }
    return [];
  }

  saveDocuments() {
    try {
      fs.writeFileSync(this.documentsFile, JSON.stringify(this.documents, null, 2));
      return true;
    } catch (error) {
      console.error('Error saving documents:', error);
      return false;
    }
  }

  addDocument(document) {
    const id = document.id || this.generateId();
    const doc = {
      id,
      text: document.text,
      title: document.title || '',
      category: document.category || null,
      tags: document.tags || [],
      embedding: document.embedding || null,
      createdAt: document.createdAt || new Date().toISOString(),
      ...document.metadata
    };
    
    this.documents.push(doc);
    this.saveDocuments();
    return doc;
  }

  getDocument(id) {
    return this.documents.find(doc => doc.id === id);
  }

  getAllDocuments() {
    return this.documents;
  }

  deleteDocument(id) {
    const index = this.documents.findIndex(doc => doc.id === id);
    if (index !== -1) {
      this.documents.splice(index, 1);
      this.saveDocuments();
      return true;
    }
    return false;
  }

  updateDocument(id, updates) {
    const index = this.documents.findIndex(doc => doc.id === id);
    if (index !== -1) {
      this.documents[index] = { ...this.documents[index], ...updates };
      this.saveDocuments();
      return this.documents[index];
    }
    return null;
  }

  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

module.exports = Storage;

