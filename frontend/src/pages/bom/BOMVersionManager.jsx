import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './BOMVersionManager.css';

/**
 * BOM Version Manager - Complete version control system
 * Features:
 * - Create new versions
 * - Modify components in current draft
 * - View revision history
 * - Compare versions
 * - Rollback to previous versions
 */

export default function BOMVersionManager() {
  const API_URL = 'http://localhost:8000/api/v1';
  
  // State
  const [boms, setBOMs] = useState([]);
  const [selectedBOM, setSelectedBOM] = useState(null);
  const [selectedBOMVersions, setSelectedBOMVersions] = useState([]);
  const [revisionHistory, setRevisionHistory] = useState([]);
  const [components, setComponents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('versions'); // 'versions', 'modify', 'history', 'compare'
  const [changeDescription, setChangeDescription] = useState('');
  const [reasonForChange, setReasonForChange] = useState('');
  const [compareRev1, setCompareRev1] = useState('');
  const [compareRev2, setCompareRev2] = useState('');
  const [comparisonResult, setComparisonResult] = useState(null);
  const [modificationChanges, setModificationChanges] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch BOMs on load
  useEffect(() => {
    fetchBOMs();
  }, []);

  const fetchBOMs = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/bom/`);
      // Group by BOM number to show versions
      const grouped = {};
      response.data.forEach(bom => {
        if (!grouped[bom.bom_number]) {
          grouped[bom.bom_number] = [];
        }
        grouped[bom.bom_number].push(bom);
      });
      setBOMs(Object.entries(grouped).map(([number, versions]) => ({
        bom_number: number,
        versions: versions.sort((a, b) => b.revision.localeCompare(a.revision, undefined, { numeric: true }))
      })));
    } catch (error) {
      setErrorMessage(`Failed to fetch BOMs: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectBOM = (bomGroup) => {
    setSelectedBOM(bomGroup);
    setSelectedBOMVersions(bomGroup.versions);
    setActiveTab('versions');
    setSuccessMessage('');
    setErrorMessage('');
  };

  const fetchRevisionHistory = async (bomId) => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/bom/${bomId}/revision-history`);
      setRevisionHistory(response.data);
    } catch (error) {
      setErrorMessage(`Failed to fetch revision history: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== CREATE NEW VERSION ==================
  const handleCreateVersion = async (bomId) => {
    if (!changeDescription.trim()) {
      setErrorMessage('Please enter a change description');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/bom/${bomId}/create-version`, {
        change_description: changeDescription,
        reason_for_change: reasonForChange
      });

      setSuccessMessage(`✅ ${response.data.message}`);
      setChangeDescription('');
      setReasonForChange('');
      
      // Refresh BOM list
      await fetchBOMs();
    } catch (error) {
      setErrorMessage(`Failed to create version: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== MODIFY COMPONENTS ==================
  const handleAddComponentChange = () => {
    setModificationChanges([...modificationChanges, {
      action: 'add',
      component_id: null,
      quantity: 1,
      uom: 'PC'
    }]);
  };

  const handleRemoveChange = (index) => {
    const newChanges = [...modificationChanges];
    newChanges.splice(index, 1);
    setModificationChanges(newChanges);
  };

  const handleChangeUpdate = (index, field, value) => {
    const newChanges = [...modificationChanges];
    newChanges[index] = { ...newChanges[index], [field]: value };
    setModificationChanges(newChanges);
  };

  const handleModifyComponents = async (bomId) => {
    if (modificationChanges.length === 0) {
      setErrorMessage('Please make at least one change');
      return;
    }

    if (!changeDescription.trim()) {
      setErrorMessage('Please enter a change description');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/bom/${bomId}/modify-components`, {
        changes: modificationChanges,
        change_description: changeDescription,
        reason_for_change: reasonForChange
      });

      setSuccessMessage(`✅ ${response.data.summary}`);
      setModificationChanges([]);
      setChangeDescription('');
      setReasonForChange('');
      
      await fetchBOMs();
    } catch (error) {
      setErrorMessage(`Failed to modify components: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== COMPARE VERSIONS ==================
  const handleCompareVersions = async () => {
    if (!compareRev1 || !compareRev2) {
      setErrorMessage('Please select both revisions to compare');
      return;
    }

    try {
      setLoading(true);
      const bom1 = selectedBOMVersions.find(b => b.revision === compareRev1);
      const bom2 = selectedBOMVersions.find(b => b.revision === compareRev2);

      if (!bom1 || !bom2) {
        setErrorMessage('One or both revisions not found');
        return;
      }

      const response = await axios.post(`${API_URL}/bom/${bom1.id}/compare-revisions`, {
        revision_1: compareRev1,
        revision_2: compareRev2
      });

      setComparisonResult(response.data);
    } catch (error) {
      setErrorMessage(`Failed to compare versions: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== ROLLBACK ==================
  const handleRollback = async (bomId, sourceRevision) => {
    if (!window.confirm(`Are you sure you want to rollback to revision ${sourceRevision}?`)) {
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/bom/${bomId}/rollback-to-revision`, {
        source_revision: sourceRevision,
        reason: reasonForChange || 'Rollback requested'
      });

      setSuccessMessage(`✅ ${response.data.message}`);
      setReasonForChange('');
      await fetchBOMs();
    } catch (error) {
      setErrorMessage(`Failed to rollback: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== RENDER ==================

  if (!selectedBOM) {
    return (
      <div className="bom-version-manager">
        <h2>📋 BOM Version Manager</h2>
        <div className="bom-list">
          {loading ? (
            <div className="loading">Loading BOMs...</div>
          ) : (
            boms.map((bomGroup) => (
              <div key={bomGroup.bom_number} className="bom-group-card">
                <h3>{bomGroup.bom_number}</h3>
                <p>{bomGroup.versions.length} versions available</p>
                <button 
                  className="btn btn-primary"
                  onClick={() => handleSelectBOM(bomGroup)}
                >
                  Manage Versions
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bom-version-manager">
      <div className="header">
        <button 
          className="btn btn-secondary"
          onClick={() => setSelectedBOM(null)}
        >
          ← Back to List
        </button>
        <h2>📋 Versions of {selectedBOM.bom_number}</h2>
      </div>

      {successMessage && <div className="success-message">{successMessage}</div>}
      {errorMessage && <div className="error-message">{errorMessage}</div>}

      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'versions' ? 'active' : ''}`}
          onClick={() => setActiveTab('versions')}
        >
          Versions
        </button>
        <button 
          className={`tab ${activeTab === 'modify' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('modify');
            if (selectedBOMVersions.length > 0) {
              setComponents(selectedBOMVersions[0].components || []);
            }
          }}
        >
          Modify Draft
        </button>
        <button 
          className={`tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('history');
            if (selectedBOMVersions.length > 0) {
              fetchRevisionHistory(selectedBOMVersions[0].id);
            }
          }}
        >
          History
        </button>
        <button 
          className={`tab ${activeTab === 'compare' ? 'active' : ''}`}
          onClick={() => setActiveTab('compare')}
        >
          Compare
        </button>
      </div>

      <div className="tab-content">
        {/* VERSIONS TAB */}
        {activeTab === 'versions' && (
          <div className="versions-panel">
            <h3>Available Versions</h3>
            <div className="version-grid">
              {selectedBOMVersions.map((version) => (
                <div key={version.id} className="version-card">
                  <div className="revision-badge">{version.revision}</div>
                  <div className="status-badge" style={{
                    background: version.status === 'Active' ? '#4CAF50' : '#FFC107'
                  }}>
                    {version.status}
                  </div>
                  <p><strong>Created:</strong> {new Date(version.created_at).toLocaleDateString()}</p>
                  <p><strong>Components:</strong> {version.components?.length || 0}</p>
                  <p><strong>Total Cost:</strong> ${version.standard_cost || 0}</p>
                  
                  <div className="actions">
                    <button 
                      className="btn btn-small btn-info"
                      onClick={() => handleRollback(version.id, version.revision)}
                    >
                      ↩️ Rollback
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="create-version-section">
              <h3>Create New Version</h3>
              <textarea
                placeholder="Change description (e.g., Updated component quantities)"
                value={changeDescription}
                onChange={(e) => setChangeDescription(e.target.value)}
                className="textarea"
              />
              <textarea
                placeholder="Reason for change (optional)"
                value={reasonForChange}
                onChange={(e) => setReasonForChange(e.target.value)}
                className="textarea"
              />
              <button 
                className="btn btn-success"
                onClick={() => handleCreateVersion(selectedBOMVersions[0].id)}
                disabled={loading}
              >
                {loading ? 'Creating...' : '✅ Create New Version'}
              </button>
            </div>
          </div>
        )}

        {/* MODIFY TAB */}
        {activeTab === 'modify' && (
          <div className="modify-panel">
            <h3>Modify Components</h3>
            <p className="info">Only Draft BOMs can be modified. Changes will be recorded in revision history.</p>
            
            <div className="changes-section">
              {modificationChanges.map((change, index) => (
                <div key={index} className="change-row">
                  <select 
                    value={change.action}
                    onChange={(e) => handleChangeUpdate(index, 'action', e.target.value)}
                    className="select"
                  >
                    <option value="add">Add</option>
                    <option value="update">Update</option>
                    <option value="delete">Delete</option>
                  </select>
                  
                  <input 
                    type="number"
                    placeholder="Component ID"
                    value={change.component_id}
                    onChange={(e) => handleChangeUpdate(index, 'component_id', e.target.value)}
                    className="input"
                  />
                  
                  {change.action === 'add' && (
                    <>
                      <input 
                        type="number"
                        placeholder="Qty"
                        value={change.quantity}
                        onChange={(e) => handleChangeUpdate(index, 'quantity', e.target.value)}
                        className="input"
                      />
                      <input 
                        type="text"
                        placeholder="UOM"
                        value={change.uom}
                        onChange={(e) => handleChangeUpdate(index, 'uom', e.target.value)}
                        className="input"
                      />
                    </>
                  )}
                  
                  <button 
                    className="btn btn-danger btn-small"
                    onClick={() => handleRemoveChange(index)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <button 
              className="btn btn-secondary"
              onClick={handleAddComponentChange}
            >
              + Add Change
            </button>

            <textarea
              placeholder="Change description"
              value={changeDescription}
              onChange={(e) => setChangeDescription(e.target.value)}
              className="textarea"
            />

            <button 
              className="btn btn-success"
              onClick={() => handleModifyComponents(selectedBOMVersions[0].id)}
              disabled={loading}
            >
              {loading ? 'Saving...' : '💾 Save Modifications'}
            </button>
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="history-panel">
            <h3>Revision History</h3>
            {revisionHistory.length === 0 ? (
              <p>No revision history available</p>
            ) : (
              <div className="timeline">
                {revisionHistory.map((entry, index) => (
                  <div key={entry.id} className="timeline-entry">
                    <div className="timeline-marker">{index + 1}</div>
                    <div className="timeline-content">
                      <h4>Revision {entry.revision}</h4>
                      <p><strong>Change:</strong> {entry.change_description}</p>
                      {entry.reason && <p><strong>Reason:</strong> {entry.reason}</p>}
                      {entry.changes_summary && <p><strong>Summary:</strong> {entry.changes_summary}</p>}
                      <p className="meta">{new Date(entry.date).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* COMPARE TAB */}
        {activeTab === 'compare' && (
          <div className="compare-panel">
            <h3>Compare Versions</h3>
            <div className="compare-controls">
              <select 
                value={compareRev1}
                onChange={(e) => setCompareRev1(e.target.value)}
                className="select"
              >
                <option value="">Select Revision 1</option>
                {selectedBOMVersions.map(v => (
                  <option key={v.id} value={v.revision}>{v.revision}</option>
                ))}
              </select>

              <select 
                value={compareRev2}
                onChange={(e) => setCompareRev2(e.target.value)}
                className="select"
              >
                <option value="">Select Revision 2</option>
                {selectedBOMVersions.map(v => (
                  <option key={v.id} value={v.revision}>{v.revision}</option>
                ))}
              </select>

              <button 
                className="btn btn-primary"
                onClick={handleCompareVersions}
                disabled={loading}
              >
                {loading ? 'Comparing...' : '⚖️ Compare'}
              </button>
            </div>

            {comparisonResult && (
              <div className="comparison-results">
                <h4>Comparison: {comparisonResult.bom1_revision} vs {comparisonResult.bom2_revision}</h4>
                
                <div className="comparison-summary">
                  <div className="summary-item added">
                    <strong>Added:</strong> {comparisonResult.added_count}
                  </div>
                  <div className="summary-item removed">
                    <strong>Removed:</strong> {comparisonResult.removed_count}
                  </div>
                  <div className="summary-item modified">
                    <strong>Modified:</strong> {comparisonResult.modified_count}
                  </div>
                  <div className="summary-item unchanged">
                    <strong>Unchanged:</strong> {comparisonResult.unchanged_count}
                  </div>
                </div>

                {comparisonResult.added.length > 0 && (
                  <div className="comparison-section">
                    <h5>✅ Added Components ({comparisonResult.added.length})</h5>
                    {comparisonResult.added.map((item, i) => (
                      <div key={i} className="detail-item">
                        {item.material_name} - {item.quantity} {item.uom}
                      </div>
                    ))}
                  </div>
                )}

                {comparisonResult.removed.length > 0 && (
                  <div className="comparison-section">
                    <h5>❌ Removed Components ({comparisonResult.removed.length})</h5>
                    {comparisonResult.removed.map((item, i) => (
                      <div key={i} className="detail-item">
                        {item.material_name} - {item.quantity} {item.uom}
                      </div>
                    ))}
                  </div>
                )}

                {comparisonResult.modified.length > 0 && (
                  <div className="comparison-section">
                    <h5>🔄 Modified Components ({comparisonResult.modified.length})</h5>
                    {comparisonResult.modified.map((item, i) => (
                      <div key={i} className="detail-item">
                        <strong>{item.material_name}</strong><br/>
                        Qty: {item.quantity_change} | Scrap: {item.scrap_change}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
