import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadAPI, queryAPI } from '../services/api';

const Dashboard = () => {
  const navigate = useNavigate();
  const [collections, setCollections] = useState([]);
  const [recentQueries, setRecentQueries] = useState([]);
  const [stats, setStats] = useState({
    collectionsCount: 0,
    queriesCount: 0,
    successRate: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      const [collectionsRes, historyRes] = await Promise.all([
        uploadAPI.getCollections(),
        queryAPI.getHistory({ limit: 5 })
      ]);

      const collectionsData = collectionsRes.data.data || [];
      const historyData = historyRes.data.data || [];
      const historyStats = historyRes.data.stats || {};

      setCollections(collectionsData);
      setRecentQueries(historyData);
      setStats({
        collectionsCount: collectionsData.length,
        queriesCount: historyStats.totalQueries || 0,
        successRate: historyStats.totalQueries > 0 
          ? ((historyStats.successfulQueries / historyStats.totalQueries) * 100).toFixed(1)
          : 0
      });
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCollection = async (collectionName) => {
    if (!window.confirm('Are you sure you want to delete this collection? This action cannot be undone.')) {
      return;
    }

    try {
      await uploadAPI.deleteCollection(collectionName);
      fetchDashboardData();
    } catch (error) {
      alert('Failed to delete collection: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleQueryCollection = (collectionName) => {
    navigate('/query', { state: { selectedCollection: collectionName } });
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Overview of your collections and queries</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">📁</div>
          <div className="stat-content">
            <h3>{stats.collectionsCount}</h3>
            <p>Collections</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🔍</div>
          <div className="stat-content">
            <h3>{stats.queriesCount}</h3>
            <p>Total Queries</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-content">
            <h3>{stats.successRate}%</h3>
            <p>Success Rate</p>
          </div>
        </div>
      </div>

      <div className="dashboard-content">
        <div className="section">
          <div className="section-header">
            <h2>Your Collections</h2>
            <button 
              onClick={() => navigate('/upload')} 
              className="btn btn-primary"
            >
              + Upload New
            </button>
          </div>

          {collections.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📂</div>
              <h3>No Collections Yet</h3>
              <p>Upload your first CSV, JSON, or Excel file to get started</p>
              <button 
                onClick={() => navigate('/upload')} 
                className="btn btn-primary"
              >
                Upload File
              </button>
            </div>
          ) : (
            <div className="collections-grid">
              {collections.map((collection) => (
                <div key={collection._id} className="collection-card">
                  <div className="collection-header">
                    <h3>{collection.displayName}</h3>
                    <span className="badge badge-secondary">
                      {collection.fileType.toUpperCase()}
                    </span>
                  </div>
                  
                  <p className="collection-description">
                    {collection.description || 'No description'}
                  </p>
                  
                  <div className="collection-stats">
                    <span>📊 {collection.recordCount} records</span>
                    <span>🔢 {collection.fields?.length || 0} fields</span>
                  </div>
                  
                  <div className="collection-actions">
                    <button 
                      onClick={() => handleQueryCollection(collection.collectionName)}
                      className="btn btn-sm btn-primary"
                    >
                      Query
                    </button>
                    <button 
                      onClick={() => handleDeleteCollection(collection.collectionName)}
                      className="btn btn-sm btn-danger"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="section">
          <div className="section-header">
            <h2>Recent Queries</h2>
            <button 
              onClick={() => navigate('/history')} 
              className="btn btn-secondary"
            >
              View All
            </button>
          </div>

          {recentQueries.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🔍</div>
              <h3>No Queries Yet</h3>
              <p>Start querying your data with natural language</p>
            </div>
          ) : (
            <div className="queries-list">
              {recentQueries.map((query) => (
                <div key={query._id} className="query-item">
                  <div className="query-header">
                    <span className={`badge ${query.success ? 'badge-success' : 'badge-danger'}`}>
                      {query.success ? '✓ Success' : '✗ Failed'}
                    </span>
                    <span className="query-time">
                      {new Date(query.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="query-text">{query.naturalLanguage}</p>
                  <div className="query-meta">
                    <span>📁 {query.collectionName}</span>
                    {query.success && <span>📊 {query.resultCount} results</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
