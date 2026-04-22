import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadAPI } from '../services/api';

const Upload = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [formData, setFormData] = useState({
    displayName: '',
    description: ''
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const handleFileSelect = (selectedFile) => {
    const validTypes = ['text/csv', 'application/json', 
                       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                       'application/vnd.ms-excel'];
    const validExtensions = ['.csv', '.json', '.xlsx', '.xls'];
    
    const fileExtension = selectedFile.name.substring(selectedFile.name.lastIndexOf('.')).toLowerCase();
    
    if (!validTypes.includes(selectedFile.type) && !validExtensions.includes(fileExtension)) {
      setError('Invalid file type. Please upload CSV, JSON, or Excel files.');
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File size exceeds 10MB limit.');
      return;
    }

    setFile(selectedFile);
    setError('');
    
    // Auto-generate display name from filename
    if (!formData.displayName) {
      const nameWithoutExt = selectedFile.name.substring(0, selectedFile.name.lastIndexOf('.'));
      setFormData(prev => ({
        ...prev,
        displayName: nameWithoutExt.replace(/[_-]/g, ' ')
      }));
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!file) {
      setError('Please select a file');
      return;
    }

    if (!formData.displayName) {
      setError('Please provide a display name');
      return;
    }

    setUploading(true);
    setError('');

    const uploadData = new FormData();
    uploadData.append('file', file);
    uploadData.append('displayName', formData.displayName);
    uploadData.append('description', formData.description);

    try {
      const response = await uploadAPI.uploadFile(uploadData);
      
      if (response.data.success) {
        alert('File uploaded successfully!');
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const removeFile = () => {
    setFile(null);
    setFormData({
      displayName: '',
      description: ''
    });
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Upload Data</h1>
        <p>Upload CSV, JSON, or Excel files to create queryable collections</p>
      </div>

      <div className="upload-container">
        <div className="upload-main">
          <form onSubmit={handleSubmit} className="upload-form">
            {error && <div className="error-message">{error}</div>}

            <div 
              className={`file-drop-zone ${dragActive ? 'drag-active' : ''} ${file ? 'has-file' : ''}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              {!file ? (
                <>
                  <div className="drop-icon">📁</div>
                  <h3>Drag & drop your file here</h3>
                  <p>or</p>
                  <label htmlFor="file-input" className="btn btn-secondary">
                    Browse Files
                  </label>
                  <input
                    id="file-input"
                    type="file"
                    onChange={handleFileInput}
                    accept=".csv,.json,.xlsx,.xls"
                    style={{ display: 'none' }}
                  />
                  <p className="file-hint">Supported: CSV, JSON, Excel (max 10MB)</p>
                </>
              ) : (
                <div className="file-preview">
                  <div className="file-icon">📄</div>
                  <div className="file-info">
                    <h4>{file.name}</h4>
                    <p>{(file.size / 1024).toFixed(2)} KB</p>
                  </div>
                  <button 
                    type="button" 
                    onClick={removeFile}
                    className="btn btn-sm btn-danger"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {file && (
              <>
                <div className="form-group">
                  <label htmlFor="displayName">Display Name *</label>
                  <input
                    type="text"
                    id="displayName"
                    name="displayName"
                    value={formData.displayName}
                    onChange={handleChange}
                    required
                    placeholder="E.g., Sales Data 2024"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="description">Description (Optional)</label>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows="3"
                    placeholder="Brief description of your data..."
                  />
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary btn-block"
                  disabled={uploading}
                >
                  {uploading ? 'Uploading...' : 'Upload & Process'}
                </button>
              </>
            )}
          </form>
        </div>

        <div className="upload-sidebar">
          <div className="info-card">
            <h3>📋 Instructions</h3>
            <ol>
              <li>Select or drag a CSV, JSON, or Excel file</li>
              <li>Provide a display name for your collection</li>
              <li>Add an optional description</li>
              <li>Click upload to process your data</li>
            </ol>
          </div>

          <div className="info-card">
            <h3>💡 Tips</h3>
            <ul>
              <li>Maximum file size: 10MB</li>
              <li>Data schema is automatically detected</li>
              <li>Column headers are required for CSV files</li>
              <li>JSON files should contain an array of objects</li>
              <li>First sheet is used for Excel files</li>
            </ul>
          </div>

          <div className="info-card">
            <h3>✨ What Happens Next?</h3>
            <ul>
              <li>File is parsed and validated</li>
              <li>Schema is automatically detected</li>
              <li>Data is stored in MongoDB</li>
              <li>Collection becomes queryable immediately</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Upload;
