import React, { useState, useEffect } from 'react';
import { queryAPI, uploadAPI } from '../services/api';

const History = () => {
  const [history, setHistory] = useState([]);
  const [collections, setCollections] = useState([]);
  const [selectedCollection, setSelectedCollection] = useState('');
  const [expandedQuery, setExpandedQuery] = useState(null);
  const [stats, setStats] = useState({
    totalQueries: 0,
    successfulQueries: 0,
    avgExecutionTime: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCollections();
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCollection]);

  const fetchCollections = async () => {
    try {
      const response = await uploadAPI.getCollections();
      setCollections(response.data.data || []);
    } catch (error) {
      console.error('Failed to fetch collections:', error);
    }
  };

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const params = {};
      if (selectedCollection) {
        params.collectionName = selectedCollection;
      }

      const response = await queryAPI.getHistory(params);
      setHistory(response.data.data || []);
      setStats(response.data.stats || {
        totalQueries: 0,
        successfulQueries: 0,
        avgExecutionTime: 0
      });
    } catch (error) {
      console.error('Failed to get history of this query', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (queryId) => {
    setExpandedQuery(expandedQuery === queryId ? null : queryId);
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const getCollectionDisplayName = (collectionName) => {
    const collection = collections.find(c => c.collectionName === collectionName);
    return collection?.displayName || collectionName;
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Query History</h1>
        <p>View and analyze your past queries</p>
      </div>

      <div className="history-stats">
        <div className="stat-card">
          <h3>{stats.totalQueries}</h3>
          <p>Total Queries</p>
        </div>
        <div className="stat-card">
          <h3>{stats.successfulQueries}</h3>
          <p>Successful</p>
        </div>
        <div className="stat-card">
          <h3>
            {stats.totalQueries > 0 
              ? ((stats.successfulQueries / stats.totalQueries) * 100).toFixed(1) 
              : 0}%
          </h3>
          <p>Success Rate</p>
        </div>
        <div className="stat-card">
          <h3>{stats.avgExecutionTime?.toFixed(0) || 0}ms</h3>
          <p>Avg Execution Time</p>
        </div>
      </div>

      <div className="history-filters">
        <div className="filter-group">
          <label htmlFor="collection-filter">Filter by Collection:</label>
          <select
            id="collection-filter"
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
          >
            <option value="">All Collections</option>
            {collections.map((col) => (
              <option key={col._id} value={col.collectionName}>
                {col.displayName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📜</div>
          <h3>No Query History</h3>
          <p>Your query history will appear here once you start querying</p>
        </div>
      ) : (
        <div className="history-list">
          {history.map((query) => (
            <div key={query._id} className="history-item">
              <div 
                className="history-header"
                onClick={() => toggleExpand(query._id)}
              >
                <div className="history-main">
                  <span className={`status-badge ${query.success ? 'success' : 'failed'}`}>
                    {query.success ? '✓' : '✗'}
                  </span>
                  <div className="history-content">
                    <p className="history-query">{query.naturalLanguage}</p>
                    <div className="history-meta">
                      <span className="collection-name">
                        📁 {getCollectionDisplayName(query.collectionName)}
                      </span>
                      <span className="timestamp">
                        🕒 {formatDate(query.timestamp)}
                      </span>
                      {query.success && (
                        <>
                          <span className="result-count">
                            📊 {query.resultCount} results
                          </span>
                          <span className="execution-time">
                            ⚡ {query.executionTime}ms
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button className="expand-btn">
                  {expandedQuery === query._id ? '▼' : '▶'}
                </button>
              </div>

              {expandedQuery === query._id && (
                <div className="history-details">
                  {query.explanation && (
                    <div className="detail-section">
                      <h4>Explanation</h4>
                      <p>{query.explanation}</p>
                    </div>
                  )}

                  {query.success && query.mongoQuery && (
                    <div className="detail-section">
                      <h4>MongoDB Query</h4>
                      <pre><code>{JSON.stringify(query.mongoQuery, null, 2)}</code></pre>
                    </div>
                  )}

                  {!query.success && query.error && (
                    <div className="detail-section error-section">
                      <h4>Error</h4>
                      <p className="error-message">{query.error}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default History;
