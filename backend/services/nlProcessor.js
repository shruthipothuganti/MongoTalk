const { GoogleGenerativeAI } = require('@google/generative-ai');

class NaturalLanguageProcessor {
  constructor() {
    // Lazy initialization — client is created on first use so the
    // server can start even when the API key is not yet configured.
    this._genAI = null;
    this.model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  }

  get genAI() {
    if (!this._genAI) {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error(
          'GEMINI_API_KEY is not configured. Please add it to your .env file.'
        );
      }
      this._genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    }
    return this._genAI;
  }

  buildSystemPrompt(schema) {
    const fieldDescriptions = schema.fields.map(field => {
      const examples = field.examples && field.examples.length > 0
        ? ` Examples: ${field.examples.join(', ')}`
        : '';
      return `  - ${field.name} (${field.type}): ${field.description}${examples}`;
    }).join('\n');

    return `You are an expert MongoDB query generator. Convert natural language queries into MongoDB query objects.

Collection: ${schema.collectionName}
Description: ${schema.description || 'No description'}

Available fields:
${fieldDescriptions}

Instructions:
1. Generate ONLY valid MongoDB query syntax
2. Use only read operations (find, aggregate)
3. Return JSON in this EXACT format with NO markdown, NO code fences, just raw JSON:
{
  "query": <MongoDB query object>,
  "explanation": "<brief explanation of what the query does>",
  "confidence": <number between 0 and 1>
}

4. For simple queries, use find syntax: { "field": "value" }
5. For complex queries with sorting/limiting, use aggregation pipeline array
6. Always consider field types when generating queries
7. For date fields, use proper date comparison operators
8. For string fields, use case-insensitive regex when appropriate
9. Be conservative with confidence scores - only use >0.9 for very clear queries

Examples:
- "show all records" -> { "query": {}, "explanation": "Retrieve all documents", "confidence": 1.0 }
- "find users with age greater than 25" -> { "query": { "age": { "$gt": 25 } }, "explanation": "Find documents where age is greater than 25", "confidence": 0.95 }`;
  }

  async processQuery(naturalLanguage, schema) {
    // --- Request spacing ---
    // Enforce a minimum gap between Gemini calls so we never exceed 12 req/min
    // (safely under the free-tier 15 RPM limit) regardless of how fast users click.
    const MIN_INTERVAL_MS = 5000; // 5 seconds = max 12 req/min
    const now = Date.now();
    if (this._lastCallTime) {
      const elapsed = now - this._lastCallTime;
      if (elapsed < MIN_INTERVAL_MS) {
        const wait = MIN_INTERVAL_MS - elapsed;
        console.log(`Gemini spacing: waiting ${wait}ms before next call`);
        await new Promise(resolve => setTimeout(resolve, wait));
      }
    }
    this._lastCallTime = Date.now();

    const systemPrompt = this.buildSystemPrompt(schema);
    const fullPrompt = `${systemPrompt}\n\nUser query: ${naturalLanguage}`;
    const model = this.genAI.getGenerativeModel({ model: this.model });

    try {
      const result = await model.generateContent(fullPrompt);
      const content = result.response.text().trim();
      return this.parseResponse(content);
    } catch (error) {
      // Log full error to nodemon console for debugging
      console.error('Gemini error:', error.status, error.message);

      if (error.message?.includes('API key')) {
        throw new Error('Invalid or missing Gemini API key. Check GEMINI_API_KEY in .env');
      }

      const isModelNotFound = error.status === 404
        || error.message?.toLowerCase().includes('not found')
        || error.message?.toLowerCase().includes('is not supported');
      if (isModelNotFound) {
        throw new Error(`Gemini model '${this.model}' not found. Check GEMINI_MODEL in .env`);
      }

      const isQuota = error.status === 429
        || error.message?.toLowerCase().includes('quota exceeded')
        || error.message?.toLowerCase().includes('rate limit')
        || error.message?.toLowerCase().includes('resource exhausted');
      if (isQuota) {
        // Reset spacing so next call doesn't inherit a stale timestamp
        this._lastCallTime = Date.now();
        throw new Error('Rate limit hit — please wait ~60 seconds and try again.');
      }

      throw new Error(`NL Processing failed: ${error.message}`);
    }
  }

  parseResponse(content) {
    try {
      // Strip markdown code fences if present (e.g. ```json ... ```)
      const stripped = content
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```\s*$/, '')
        .trim();

      // Extract the first JSON object from the response
      const jsonMatch = stripped.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      if (!parsed.query) {
        throw new Error('Response missing query field');
      }

      return {
        query: parsed.query,
        explanation: parsed.explanation || 'Query generated successfully',
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5
      };
    } catch (error) {
      throw new Error(`Failed to parse Gemini response: ${error.message}`);
    }
  }

  async generateSuggestions(schema) {
    try {
      const prompt = `Generate 5 example natural language queries for this MongoDB collection.

Collection: ${schema.collectionName}
Description: ${schema.description || 'No description'}
Fields: ${schema.fields.map(f => `${f.name} (${f.type})`).join(', ')}

Return ONLY a JSON array of 5 query suggestion strings, with NO markdown or code fences.
Example: ["show all records", "find records where age > 30"]`;

      const model = this.genAI.getGenerativeModel({ model: this.model });
      const result = await model.generateContent(prompt);
      const content = result.response.text().trim();

      // Strip markdown code fences
      const stripped = content
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```\s*$/, '')
        .trim();

      const jsonMatch = stripped.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        return this.getDefaultSuggestions();
      }

      const suggestions = JSON.parse(jsonMatch[0]);
      return Array.isArray(suggestions) ? suggestions.slice(0, 5) : this.getDefaultSuggestions();
    } catch (error) {
      return this.getDefaultSuggestions();
    }
  }

  getDefaultSuggestions() {
    return [
      'Show all records',
      'Show first 10 records',
      'Count total records',
      'Show records sorted by date',
      'Show unique values'
    ];
  }
}

module.exports = NaturalLanguageProcessor;
