import React, { useState, useEffect } from 'react';
import { MessageCircle, Settings, User, Save, Loader, CheckCircle, AlertCircle } from 'lucide-react';

const WhatsappConfig = () => {
  const [config, setConfig] = useState({
    tenantId: '',
    accessToken: '',
    phoneNumberId: '',
    whatsappBusinessId: ''
  });
  const [isConfigured, setIsConfigured] = useState(false);
  const [messages, setMessages] = useState([]);
  const [saveLoading, setSaveLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState('');
  const [verificationResult, setVerificationResult] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});

  // Validation functions
  const validatePhoneNumberId = (value) => {
    if (!value) return 'Phone Number ID is required';
    if (!/^\d{15}$/.test(value)) return 'Phone Number ID must be exactly 15 digits';
    return '';
  };

  const validateBusinessId = (value) => {
    if (!value) return 'Business Account ID is required';
    if (!/^\d{16}$/.test(value)) return 'Business Account ID must be exactly 16 digits';
    return '';
  };

  const validateTenantId = (value) => {
    if (!value) return 'Tenant ID is required';
    if (value.length < 3) return 'Tenant ID must be at least 3 characters';
    return '';
  };

  const validateAccessToken = (value) => {
    if (!value) return 'Access Token is required';
    if (value.length < 10) return 'Access Token appears to be too short';
    return '';
  };

  // Validate a specific field
  const validateField = (field, value) => {
    let error = '';
    switch (field) {
      case 'tenantId':
        error = validateTenantId(value);
        break;
      case 'phoneNumberId':
        error = validatePhoneNumberId(value);
        break;
      case 'whatsappBusinessId':
        error = validateBusinessId(value);
        break;
      case 'accessToken':
        error = validateAccessToken(value);
        break;
      default:
        break;
    }
    
    setValidationErrors(prev => ({
      ...prev,
      [field]: error
    }));
    
    return error === '';
  };

  // Validate all fields
  const validateAllFields = () => {
    const errors = {
      tenantId: validateTenantId(config.tenantId),
      accessToken: validateAccessToken(config.accessToken),
      phoneNumberId: validatePhoneNumberId(config.phoneNumberId),
      whatsappBusinessId: validateBusinessId(config.whatsappBusinessId)
    };
    
    setValidationErrors(errors);
    return Object.values(errors).every(error => error === '');
  };

  // Check if configuration is complete and valid
  useEffect(() => {
    const { tenantId, accessToken, phoneNumberId, whatsappBusinessId } = config;
    const hasAllFields = tenantId && accessToken && phoneNumberId && whatsappBusinessId;
    const hasNoErrors = Object.values(validationErrors).every(error => error === '');
    setIsConfigured(hasAllFields && hasNoErrors);
  }, [config, validationErrors]);

  // Load existing configuration on component mount
  useEffect(() => {
    const loadConfig = async () => {
      if (config.tenantId) {
        try {
          const response = await fetch(`http://localhost:5000/api/config/${config.tenantId}`);
          if (response.ok) {
            const savedConfig = await response.json();
            setConfig(prev => ({
              ...prev,
              accessToken: savedConfig.accessToken,
              phoneNumberId: savedConfig.phoneNumberId,
              whatsappBusinessId: savedConfig.businessId
            }));
          }
        } catch (error) {
          console.log('No existing config found');
        }
      }
    };
    loadConfig();
  }, [config.tenantId]);

  const handleConfigChange = (field, value) => {
    // For numeric fields, only allow digits
    if ((field === 'phoneNumberId' || field === 'whatsappBusinessId') && value && !/^\d*$/.test(value)) {
      return; // Don't update if non-numeric
    }
    
    setConfig(prev => ({ ...prev, [field]: value }));
    
    // Validate field on change (with debounce for better UX)
    setTimeout(() => validateField(field, value), 300);
  };

  const saveConfig = async () => {
    // Validate all fields before saving
    if (!validateAllFields()) {
      setResponse('❌ Please fix validation errors before saving');
      return;
    }

    setSaveLoading(true);
    setResponse('');
    
    try {
      const response = await fetch('http://localhost:5000/api/save-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tenantId: config.tenantId,
          accessToken: config.accessToken,
          phoneNumberId: config.phoneNumberId,
          businessId: config.whatsappBusinessId
        })
      });

      const result = await response.json();
      
      if (response.ok) {
        setResponse(`✅ Configuration ${result.action} successfully!`);
        setTimeout(() => setResponse(''), 5000);
      } else {
        setResponse(`❌ Error: ${result.error}`);
      }
    } catch (error) {
      setResponse(`❌ Network error: ${error.message}`);
    } finally {
      setSaveLoading(false);
    }
  };

  const verifyConfig = async () => {
    if (!config.tenantId) {
      setResponse('Please enter a tenant ID first');
      return;
    }

    setVerifyLoading(true);
    setResponse('');
    
    try {
      const response = await fetch(`http://localhost:5000/api/debug/verify-save/${config.tenantId}`);
      const result = await response.json();
      
      if (response.ok) {
        setVerificationResult(result);
        if (result.mongooseResult || result.directMongoResult) {
          setResponse('✅ Configuration verified in database!');
        } else {
          setResponse('❌ Configuration not found in database');
        }
      } else {
        setResponse(`❌ Verification error: ${result.error}`);
      }
    } catch (error) {
      setResponse(`❌ Verification network error: ${error.message}`);
    } finally {
      setVerifyLoading(false);
    }
  };



  const getBusinessProfile = async () => {
    if (!isConfigured) {
      setResponse('Please complete and validate configuration first');
      return;
    }

    setLoading(true);
    setResponse('');
    try {
      const response = await fetch('http://localhost:5000/api/business-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          accessToken: config.accessToken,
          businessId: config.whatsappBusinessId
        })
      });

      const result = await response.json();
      setResponse(response.ok ? JSON.stringify(result, null, 2) : `❌ Error: ${JSON.stringify(result.error)}`);
    } catch (error) {
      setResponse(`❌ Network error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Styles
  const containerStyle = {
    minHeight: '100vh',
    backgroundColor: '#e5f3f0',
    padding: '40px 20px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  };

  const mainCardStyle = {
    maxWidth: '800px',
    margin: '0 auto',
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    padding: '32px',
    border: '1px solid #e5e7eb'
  };

  const headerStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '32px'
  };

  const titleStyle = {
    fontSize: '28px',
    fontWeight: '600',
    color: '#1f2937',
    margin: 0
  };

  const sectionHeaderStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '24px'
  };

  const sectionTitleStyle = {
    fontSize: '20px',
    fontWeight: '600',
    color: '#374151',
    margin: 0
  };

  const inputGroupStyle = {
    marginBottom: '20px'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '14px',
    fontWeight: '500',
    color: '#374151',
    marginBottom: '8px'
  };

  const getInputStyle = (hasError) => ({
    width: '100%',
    padding: '12px 16px',
    border: `2px solid ${hasError ? '#ef4444' : '#e5e7eb'}`,
    borderRadius: '8px',
    fontSize: '14px',
    outline: 'none',
    transition: 'border-color 0.2s',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff'
  });

  const errorStyle = {
    color: '#ef4444',
    fontSize: '12px',
    marginTop: '4px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  };

  const buttonStyle = {
    backgroundColor: '#10b981',
    color: '#ffffff',
    padding: '12px 20px',
    borderRadius: '8px',
    border: 'none',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    transition: 'background-color 0.2s',
    marginRight: '12px',
    marginBottom: '12px'
  };

  const secondaryButtonStyle = {
    ...buttonStyle,
    backgroundColor: '#3b82f6'
  };

  const statusStyle = (isConfigured) => ({
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    backgroundColor: isConfigured ? '#d1fae5' : '#fef3c7',
    color: isConfigured ? '#065f46' : '#92400e',
    border: `1px solid ${isConfigured ? '#a7f3d0' : '#fde68a'}`,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px'
  });

  const responseStyle = {
    backgroundColor: '#1f2937',
    color: '#10b981',
    padding: '16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontFamily: '"Courier New", Courier, monospace',
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    margin: '16px 0 0 0',
    border: '1px solid #374151'
  };

  return (
    <div style={containerStyle}>
      <div style={mainCardStyle}>
        <div style={headerStyle}>
          <MessageCircle style={{ width: '32px', height: '32px', color: '#10b981' }} />
          <h1 style={titleStyle}>WhatsApp Business API Manager</h1>
        </div>

        {/* Configuration Section */}
        <div>
          <div style={sectionHeaderStyle}>
            <Settings style={{ width: '20px', height: '20px', color: '#6b7280' }} />
            <h2 style={sectionTitleStyle}>API Configuration</h2>
          </div>
          
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Tenant ID</label>
            <input
              type="text"
              value={config.tenantId}
              onChange={(e) => handleConfigChange('tenantId', e.target.value)}
              placeholder="Enter your tenant ID (min 3 characters)"
              style={getInputStyle(validationErrors.tenantId)}
              onFocus={(e) => !validationErrors.tenantId && (e.target.style.borderColor = '#10b981')}
              onBlur={(e) => !validationErrors.tenantId && (e.target.style.borderColor = '#e5e7eb')}
            />
            {validationErrors.tenantId && (
              <div style={errorStyle}>
                <AlertCircle style={{ width: '14px', height: '14px' }} />
                {validationErrors.tenantId}
              </div>
            )}
          </div>
          
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Access Token</label>
            <input
              type="password"
              value={config.accessToken}
              onChange={(e) => handleConfigChange('accessToken', e.target.value)}
              placeholder="Enter your access token"
              style={getInputStyle(validationErrors.accessToken)}
              onFocus={(e) => !validationErrors.accessToken && (e.target.style.borderColor = '#10b981')}
              onBlur={(e) => !validationErrors.accessToken && (e.target.style.borderColor = '#e5e7eb')}
            />
            {validationErrors.accessToken && (
              <div style={errorStyle}>
                <AlertCircle style={{ width: '14px', height: '14px' }} />
                {validationErrors.accessToken}
              </div>
            )}
          </div>
          
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Phone Number ID (15 digits)</label>
            <input
              type="text"
              value={config.phoneNumberId}
              onChange={(e) => handleConfigChange('phoneNumberId', e.target.value)}
              placeholder="Enter 15-digit phone number ID"
              maxLength="15"
              style={getInputStyle(validationErrors.phoneNumberId)}
              onFocus={(e) => !validationErrors.phoneNumberId && (e.target.style.borderColor = '#10b981')}
              onBlur={(e) => !validationErrors.phoneNumberId && (e.target.style.borderColor = '#e5e7eb')}
            />
            {validationErrors.phoneNumberId && (
              <div style={errorStyle}>
                <AlertCircle style={{ width: '14px', height: '14px' }} />
                {validationErrors.phoneNumberId}
              </div>
            )}
            {config.phoneNumberId && !validationErrors.phoneNumberId && (
              <div style={{ ...errorStyle, color: '#10b981' }}>
                <CheckCircle style={{ width: '14px', height: '14px' }} />
                Valid phone number ID ({config.phoneNumberId.length}/15 digits)
              </div>
            )}
          </div>
          
          <div style={inputGroupStyle}>
            <label style={labelStyle}>WhatsApp Business Account ID (16 digits)</label>
            <input
              type="text"
              value={config.whatsappBusinessId}
              onChange={(e) => handleConfigChange('whatsappBusinessId', e.target.value)}
              placeholder="Enter 16-digit business account ID"
              maxLength="16"
              style={getInputStyle(validationErrors.whatsappBusinessId)}
              onFocus={(e) => !validationErrors.whatsappBusinessId && (e.target.style.borderColor = '#10b981')}
              onBlur={(e) => !validationErrors.whatsappBusinessId && (e.target.style.borderColor = '#e5e7eb')}
            />
            {validationErrors.whatsappBusinessId && (
              <div style={errorStyle}>
                <AlertCircle style={{ width: '14px', height: '14px' }} />
                {validationErrors.whatsappBusinessId}
              </div>
            )}
            {config.whatsappBusinessId && !validationErrors.whatsappBusinessId && (
              <div style={{ ...errorStyle, color: '#10b981' }}>
                <CheckCircle style={{ width: '14px', height: '14px' }} />
                Valid business account ID ({config.whatsappBusinessId.length}/16 digits)
              </div>
            )}
          </div>

          {/* Status Display */}
          <div style={statusStyle(isConfigured)}>
            <span>{isConfigured ? '✓' : '⚠'}</span>
            {isConfigured ? 'Configuration complete and valid' : 'Please complete and validate all fields'}
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <button
              onClick={saveConfig}
              disabled={saveLoading || !isConfigured}
              style={{
                ...buttonStyle,
                backgroundColor: (saveLoading || !isConfigured) ? '#9ca3af' : '#10b981',
                cursor: (saveLoading || !isConfigured) ? 'not-allowed' : 'pointer'
              }}
              onMouseOver={(e) => !saveLoading && isConfigured && (e.target.style.backgroundColor = '#059669')}
              onMouseOut={(e) => !saveLoading && isConfigured && (e.target.style.backgroundColor = '#10b981')}
            >
              {saveLoading ? (
                <Loader style={{ width: '16px', height: '16px' }} className="animate-spin" />
              ) : (
                <Save style={{ width: '16px', height: '16px' }} />
              )}
              {saveLoading ? 'Saving...' : 'Save Config'}
            </button>

            <button
              onClick={verifyConfig}
              disabled={verifyLoading || !config.tenantId}
              style={{
                ...secondaryButtonStyle,
                backgroundColor: (verifyLoading || !config.tenantId) ? '#9ca3af' : '#3b82f6',
                cursor: (verifyLoading || !config.tenantId) ? 'not-allowed' : 'pointer'
              }}
              onMouseOver={(e) => !verifyLoading && config.tenantId && (e.target.style.backgroundColor = '#2563eb')}
              onMouseOut={(e) => !verifyLoading && config.tenantId && (e.target.style.backgroundColor = '#3b82f6')}
            >
              {verifyLoading ? (
                <Loader style={{ width: '16px', height: '16px' }} className="animate-spin" />
              ) : (
                <CheckCircle style={{ width: '16px', height: '16px' }} />
              )}
              {verifyLoading ? 'Verifying...' : 'Verify Saved'}
            </button>

            {/* <button
              onClick={getBusinessProfile}
              disabled={loading || !isConfigured}
              style={{
                ...secondaryButtonStyle,
                backgroundColor: (loading || !isConfigured) ? '#9ca3af' : '#8b5cf6',
                cursor: (loading || !isConfigured) ? 'not-allowed' : 'pointer'
              }}
            >
              {loading ? (
                <Loader style={{ width: '16px', height: '16px' }} className="animate-spin" />
              ) : (
                <User style={{ width: '16px', height: '16px' }} />
              )}
              {loading ? 'Loading...' : 'Get Business Profile'}
            </button> */}
          </div>
        </div>



        {/* Response Display */}
        {response && (
          <div style={responseStyle}>
            {response}
          </div>
        )}
      </div>
    </div>
  );
};

export default WhatsappConfig;