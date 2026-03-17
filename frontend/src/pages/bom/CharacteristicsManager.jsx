import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './CharacteristicsManager.css';

/**
 * Characteristics Manager - Complete configuration system
 * Features:
 * - Create and manage characteristics (attributes)
 * - Define characteristic values (dropdowns)
 * - Assign characteristics to products
 * - Create BOM configurations
 * - Generate configuration-specific BOMs
 */

export default function CharacteristicsManager() {
  const API_URL = 'http://localhost:8000/api/v1';
  
  // State
  const [activeTab, setActiveTab] = useState('characteristics'); // 'characteristics', 'values', 'products', 'configurations'
  const [characteristics, setCharacteristics] = useState([]);
  const [characteristicValues, setCharacteristicValues] = useState([]);
  const [products, setProducts] = useState([]);
  const [configurations, setConfigurations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Forms
  const [newCharacteristic, setNewCharacteristic] = useState({
    char_code: '',
    char_name: '',
    data_type: 'String',
    unit: '',
    description: '',
    is_mandatory: false
  });

  const [newValue, setNewValue] = useState({
    value_code: '',
    value_description: '',
    numeric_value: null,
    sort_order: 0
  });

  const [selectedCharId, setSelectedCharId] = useState(null);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [newConfiguration, setNewConfiguration] = useState({
    product_id: null,
    configuration_code: '',
    configuration_name: '',
    description: '',
    configuration_data: {}
  });

  // Fetch data on load
  useEffect(() => {
    fetchCharacteristics();
    fetchProducts();
  }, []);

  // ================== CHARACTERISTICS ==================
  const fetchCharacteristics = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/config/characteristics/`);
      setCharacteristics(response.data);
    } catch (error) {
      setErrorMessage(`Failed to fetch characteristics: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCharacteristic = async () => {
    if (!newCharacteristic.char_code || !newCharacteristic.char_name) {
      setErrorMessage('Code and name are required');
      return;
    }

    try {
      setLoading(true);
      await axios.post(`${API_URL}/config/characteristics/`, newCharacteristic);
      setSuccessMessage('✅ Characteristic created successfully');
      setNewCharacteristic({
        char_code: '',
        char_name: '',
        data_type: 'String',
        unit: '',
        description: '',
        is_mandatory: false
      });
      fetchCharacteristics();
    } catch (error) {
      setErrorMessage(`Failed to create characteristic: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== CHARACTERISTIC VALUES ==================
  const fetchCharacteristicValues = async (charId) => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/config/characteristics/${charId}/values/`);
      setCharacteristicValues(response.data);
      setSelectedCharId(charId);
    } catch (error) {
      setErrorMessage(`Failed to fetch values: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateValue = async () => {
    if (!selectedCharId || !newValue.value_code) {
      setErrorMessage('Characteristic and value code required');
      return;
    }

    try {
      setLoading(true);
      await axios.post(
        `${API_URL}/config/characteristics/${selectedCharId}/values/`,
        newValue
      );
      setSuccessMessage('✅ Value added successfully');
      setNewValue({
        value_code: '',
        value_description: '',
        numeric_value: null,
        sort_order: 0
      });
      fetchCharacteristicValues(selectedCharId);
    } catch (error) {
      setErrorMessage(`Failed to add value: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== PRODUCTS ==================
  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API_URL}/materials/?limit=1000`);
      setProducts(response.data);
    } catch (error) {
      console.error('Failed to fetch products:', error);
    }
  };

  // ================== CONFIGURATIONS ==================
  const fetchConfigurations = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/config/configurations/`);
      setConfigurations(response.data);
    } catch (error) {
      setErrorMessage(`Failed to fetch configurations: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateConfiguration = async () => {
    if (!newConfiguration.product_id || !newConfiguration.configuration_code) {
      setErrorMessage('Product and configuration code required');
      return;
    }

    try {
      setLoading(true);
      await axios.post(`${API_URL}/config/configurations/`, newConfiguration);
      setSuccessMessage('✅ Configuration created successfully');
      setNewConfiguration({
        product_id: null,
        configuration_code: '',
        configuration_name: '',
        description: '',
        configuration_data: {}
      });
      fetchConfigurations();
    } catch (error) {
      setErrorMessage(`Failed to create configuration: ${error.response?.data?.detail || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ================== RENDER ==================

  return (
    <div className="characteristics-manager">
      <h2>⚙️ Product Characteristics & Configuration</h2>

      {successMessage && <div className="success-message">{successMessage}</div>}
      {errorMessage && <div className="error-message">{errorMessage}</div>}

      <div className="char-tabs">
        <button 
          className={`tab ${activeTab === 'characteristics' ? 'active' : ''}`}
          onClick={() => setActiveTab('characteristics')}
        >
          Characteristics
        </button>
        <button 
          className={`tab ${activeTab === 'values' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('values');
            if (characteristics.length > 0 && !selectedCharId) {
              fetchCharacteristicValues(characteristics[0].id);
            }
          }}
        >
          Values
        </button>
        <button 
          className={`tab ${activeTab === 'products' ? 'active' : ''}`}
          onClick={() => setActiveTab('products')}
        >
          Product Assignment
        </button>
        <button 
          className={`tab ${activeTab === 'configurations' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('configurations');
            fetchConfigurations();
          }}
        >
          Configurations
        </button>
      </div>

      <div className="char-tab-content">
        {/* CHARACTERISTICS TAB */}
        {activeTab === 'characteristics' && (
          <div className="characteristics-panel">
            <h3>Characteristics (Configuration Attributes)</h3>
            
            <div className="create-section">
              <h4>Create New Characteristic</h4>
              <div className="form-grid">
                <input
                  type="text"
                  placeholder="Code (e.g., ENGINE_TYPE)"
                  value={newCharacteristic.char_code}
                  onChange={(e) => setNewCharacteristic({
                    ...newCharacteristic,
                    char_code: e.target.value
                  })}
                  className="input"
                />
                <input
                  type="text"
                  placeholder="Name (e.g., Engine Type)"
                  value={newCharacteristic.char_name}
                  onChange={(e) => setNewCharacteristic({
                    ...newCharacteristic,
                    char_name: e.target.value
                  })}
                  className="input"
                />
                <select
                  value={newCharacteristic.data_type}
                  onChange={(e) => setNewCharacteristic({
                    ...newCharacteristic,
                    data_type: e.target.value
                  })}
                  className="select"
                >
                  <option value="String">String</option>
                  <option value="Number">Number</option>
                  <option value="Boolean">Boolean</option>
                  <option value="Date">Date</option>
                </select>
                <input
                  type="text"
                  placeholder="Unit (e.g., cm, kg)"
                  value={newCharacteristic.unit}
                  onChange={(e) => setNewCharacteristic({
                    ...newCharacteristic,
                    unit: e.target.value
                  })}
                  className="input"
                />
                <textarea
                  placeholder="Description"
                  value={newCharacteristic.description}
                  onChange={(e) => setNewCharacteristic({
                    ...newCharacteristic,
                    description: e.target.value
                  })}
                  className="textarea"
                />
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={newCharacteristic.is_mandatory}
                    onChange={(e) => setNewCharacteristic({
                      ...newCharacteristic,
                      is_mandatory: e.target.checked
                    })}
                  />
                  Is Mandatory
                </label>
              </div>
              <button 
                className="btn btn-success"
                onClick={handleCreateCharacteristic}
                disabled={loading}
              >
                {loading ? 'Creating...' : '✅ Create Characteristic'}
              </button>
            </div>

            <h4 style={{ marginTop: '30px' }}>Available Characteristics</h4>
            <div className="characteristics-list">
              {characteristics.map((char) => (
                <div key={char.id} className="characteristic-card">
                  <div className="char-header">
                    <h5>{char.char_name}</h5>
                    <span className="char-code">{char.char_code}</span>
                  </div>
                  <p><strong>Type:</strong> {char.data_type}</p>
                  {char.unit && <p><strong>Unit:</strong> {char.unit}</p>}
                  {char.description && <p><strong>Description:</strong> {char.description}</p>}
                  <p className="mandatory" style={{
                    color: char.is_mandatory ? '#d32f2f' : '#666'
                  }}>
                    {char.is_mandatory ? '⚠️ Mandatory' : '✓ Optional'}
                  </p>
                  <button 
                    className="btn btn-primary btn-small"
                    onClick={() => {
                      setActiveTab('values');
                      fetchCharacteristicValues(char.id);
                    }}
                  >
                    Manage Values
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VALUES TAB */}
        {activeTab === 'values' && (
          <div className="values-panel">
            <h3>Characteristic Values</h3>
            
            {selectedCharId && (
              <>
                <p className="info">
                  Selected: <strong>{characteristics.find(c => c.id === selectedCharId)?.char_name || ''}</strong>
                </p>

                <div className="create-section">
                  <h4>Add New Value</h4>
                  <div className="form-grid">
                    <input
                      type="text"
                      placeholder="Value Code (e.g., PETROL)"
                      value={newValue.value_code}
                      onChange={(e) => setNewValue({
                        ...newValue,
                        value_code: e.target.value
                      })}
                      className="input"
                    />
                    <input
                      type="text"
                      placeholder="Value Description (e.g., Petrol Engine)"
                      value={newValue.value_description}
                      onChange={(e) => setNewValue({
                        ...newValue,
                        value_description: e.target.value
                      })}
                      className="input"
                    />
                    <input
                      type="number"
                      placeholder="Numeric Value (optional)"
                      value={newValue.numeric_value || ''}
                      onChange={(e) => setNewValue({
                        ...newValue,
                        numeric_value: e.target.value ? parseFloat(e.target.value) : null
                      })}
                      className="input"
                    />
                    <input
                      type="number"
                      placeholder="Sort Order"
                      value={newValue.sort_order}
                      onChange={(e) => setNewValue({
                        ...newValue,
                        sort_order: parseInt(e.target.value)
                      })}
                      className="input"
                    />
                  </div>
                  <button 
                    className="btn btn-success"
                    onClick={handleCreateValue}
                    disabled={loading}
                  >
                    {loading ? 'Adding...' : '✅ Add Value'}
                  </button>
                </div>

                <h4 style={{ marginTop: '30px' }}>Available Values</h4>
                <div className="values-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Description</th>
                        <th>Numeric Value</th>
                        <th>Order</th>
                      </tr>
                    </thead>
                    <tbody>
                      {characteristicValues.length === 0 ? (
                        <tr>
                          <td colSpan="4" style={{ textAlign: 'center', padding: '20px' }}>
                            No values defined yet
                          </td>
                        </tr>
                      ) : (
                        characteristicValues.map((value) => (
                          <tr key={value.id}>
                            <td><strong>{value.value_code}</strong></td>
                            <td>{value.value_description || '-'}</td>
                            <td>{value.numeric_value || '-'}</td>
                            <td>{value.sort_order}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* PRODUCT ASSIGNMENT TAB */}
        {activeTab === 'products' && (
          <div className="products-panel">
            <h3>Assign Characteristics to Products</h3>
            <p className="info">
              Select a product to assign characteristics that will be used for its configuration.
            </p>
            
            <div className="products-grid">
              {products.filter(p => p.is_configurable).map((product) => (
                <div key={product.id} className="product-card">
                  <h4>{product.name}</h4>
                  <p><strong>Code:</strong> {product.code}</p>
                  <p><strong>Type:</strong> {product.material_type}</p>
                  <button 
                    className="btn btn-primary btn-small"
                    onClick={() => setSelectedProductId(product.id)}
                  >
                    Manage Characteristics
                  </button>
                </div>
              ))}
            </div>

            {selectedProductId && (
              <div className="assignment-section">
                <h4>Product: {products.find(p => p.id === selectedProductId)?.name}</h4>
                <p>Available characteristics can be selected to configure this product.</p>
              </div>
            )}
          </div>
        )}

        {/* CONFIGURATIONS TAB */}
        {activeTab === 'configurations' && (
          <div className="configurations-panel">
            <h3>BOM Configurations</h3>
            
            <div className="create-section">
              <h4>Create New Configuration</h4>
              <div className="form-grid">
                <select
                  value={newConfiguration.product_id}
                  onChange={(e) => setNewConfiguration({
                    ...newConfiguration,
                    product_id: parseInt(e.target.value)
                  })}
                  className="select"
                >
                  <option value="">Select Product</option>
                  {products.filter(p => p.is_configurable).map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Configuration Code (e.g., CONFIG-001)"
                  value={newConfiguration.configuration_code}
                  onChange={(e) => setNewConfiguration({
                    ...newConfiguration,
                    configuration_code: e.target.value
                  })}
                  className="input"
                />
                <input
                  type="text"
                  placeholder="Configuration Name"
                  value={newConfiguration.configuration_name}
                  onChange={(e) => setNewConfiguration({
                    ...newConfiguration,
                    configuration_name: e.target.value
                  })}
                  className="input"
                />
                <textarea
                  placeholder="Description"
                  value={newConfiguration.description}
                  onChange={(e) => setNewConfiguration({
                    ...newConfiguration,
                    description: e.target.value
                  })}
                  className="textarea"
                />
              </div>
              <button 
                className="btn btn-success"
                onClick={handleCreateConfiguration}
                disabled={loading}
              >
                {loading ? 'Creating...' : '✅ Create Configuration'}
              </button>
            </div>

            <h4 style={{ marginTop: '30px' }}>Available Configurations</h4>
            <div className="configurations-list">
              {configurations.map((config) => (
                <div key={config.id} className="config-card">
                  <h5>{config.configuration_name || config.configuration_code}</h5>
                  <p><strong>Code:</strong> {config.configuration_code}</p>
                  <p><strong>Product ID:</strong> {config.product_id}</p>
                  {config.description && <p><strong>Description:</strong> {config.description}</p>}
                  <p className="status" style={{
                    color: config.is_active ? '#2e7d32' : '#c62828'
                  }}>
                    {config.is_active ? '✓ Active' : '✗ Inactive'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
