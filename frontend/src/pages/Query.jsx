import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { uploadAPI, queryAPI } from '../services/api';

const Query = () => {
  const location = useLocation();
  const [collections, setCollections] = useState([]);
  const [selectedCollection, setSelectedCollection] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const suggestionsCache = useRef({});

  useEffect(() => {
    fetchCollections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Set selected collection from navigation state
    if (location.state?.selectedCollection) {
      setSelectedCollection(location.state.selectedCollection);
    }
  }, [location]);

  const fetchCollections = async () => {
    try {
      const response = await uploadAPI.getCollections();
      const collectionsData = response.data.data || [];
      setCollections(collectionsData);

      if (collectionsData.length > 0 && !selectedCollection) {
        setSelectedCollection(collectionsData[0].collectionName);
      }
    } catch (error) {
      console.error('Failed to fetch collections:', error);
    }
  };

  // Only called on button click — not auto-fetched — to save Gemini API quota
  const fetchSuggestions = async () => {
    if (suggestionsCache.current[selectedCollection]) {
      setSuggestions(suggestionsCache.current[selectedCollection]);
      return;
    }
    setSuggestionsLoading(true);
    try {
      const response = await queryAPI.getSuggestions(selectedCollection);
      const data = response.data.data || [];
      suggestionsCache.current[selectedCollection] = data;
      setSuggestions(data);
    } catch (error) {
      console.error('Failed to fetch suggestions:', error);
      setSuggestions([]);
    } finally {
      setSuggestionsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!query.trim()) {
      setError('Please enter a query');
      return;
    }

    if (!selectedCollection) {
      setError('Please select a collection');
      return;
    }

    setLoading(true);
    setError('');
    setResults(null);

    try {
      const response = await queryAPI.execute({
        collectionName: selectedCollection,
        naturalLanguage: query,
        limit: 100
      });

      if (response.data.success) {
        setResults(response.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Query execution failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setQuery(suggestion);
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'success';
    if (confidence >= 0.5) return 'warning';
    return 'danger';
  };

  if (collections.length === 0) {
    return (
      <div className="page-container">
        <div className="empty-state">
          <div className="empty-icon">📂</div>
          <h2>No Collections Available</h2>
          <p>Upload a data file to start querying</p>
          <button
            onClick={() => window.location.href = '/upload'}
            className="btn btn-primary"
          >
            Upload File
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container query-page">
      <div className="page-header">
        <h1>Natural Language Query</h1>
        <p>Ask questions about your data in plain English</p>
      </div>

      <div className="query-container">
        <div className="query-sidebar">
          <div className="collection-selector">
            <h3>Select Collection</h3>
            {collections.map((col) => (
              <div
                key={col._id}
                className={`collection-item ${selectedCollection === col.collectionName ? 'active' : ''}`}
                onClick={() => setSelectedCollection(col.collectionName)}
              >
                <div className="collection-name">{col.displayName}</div>
                <div className="collection-meta">
                  {col.recordCount} records
                </div>
              </div>
            ))}
          </div>

          <div className="suggestions-box">
            <h3>💡 Suggestions</h3>
            {suggestions.length === 0 ? (
              <button
                className="btn btn-sm btn-secondary"
                onClick={fetchSuggestions}
                disabled={suggestionsLoading || !selectedCollection}
              >
                {suggestionsLoading ? 'Loading...' : 'Get Suggestions'}
              </button>
            ) : (
              <div className="suggestions-list">
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    className="suggestion-item"
                    onClick={() => handleSuggestionClick(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="query-main">
          <form onSubmit={handleSubmit} className="query-form">
            {error && <div className="error-message">{error}</div>}

            <div className="form-group">
              <label htmlFor="query">Your Question</label>
              <textarea
                id="query"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="E.g., Show all records where age is greater than 30"
                rows="3"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={loading}
            >
              {loading ? 'Processing...' : '🔍 Execute Query'}
            </button>
          </form>

          {results && (
            <div className="results-container">
              <div className="results-header">
                <h3>Results ({results.count})</h3>
                <div className="results-meta">
                  <span className={`badge badge-${getConfidenceColor(results.confidence)}`}>
                    {(results.confidence * 100).toFixed(0)}% Confidence
                  </span>
                  <span className="execution-time">
                    ⚡ {results.executionTime}ms
                  </span>
                  {results.results.length > 0 && (
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => {
                        const headers = Object.keys(results.results[0]);
                        const rows = results.results.map(row =>
                          headers.map(h => JSON.stringify(row[h] ?? '')).join(',')
                        );
                        const csv = [headers.join(','), ...rows].join('\n');
                        const blob = new Blob([csv], { type: 'text/csv' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${selectedCollection}_results.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      ⬇️ Export CSV
                    </button>
                  )}
                </div>
              </div>

              {results.explanation && (
                <div className="query-explanation">
                  <strong>Explanation:</strong> {results.explanation}
                </div>
              )}

              <div className="mongo-query">
                <h4>MongoDB Query</h4>
                <pre><code>{JSON.stringify(results.query, null, 2)}</code></pre>
              </div>

              {results.results.length === 0 ? (
                <div className="empty-results">
                  <p>No results found</p>
                </div>
              ) : (
                <div className="results-table-container">
                  <table className="results-table">
                    <thead>
                      <tr>
                        {Object.keys(results.results[0]).map((key) => (
                          <th key={key}>{key}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {results.results.map((row, index) => (
                        <tr key={index}>
                          {Object.values(row).map((value, i) => (
                            <td key={i}>
                              {typeof value === 'object'
                                ? JSON.stringify(value)
                                : String(value)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Query;
