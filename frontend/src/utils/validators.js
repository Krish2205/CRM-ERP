// Validate material code format
export const validateMaterialCode = (code) => {
  const regex = /^(RM|SF|FG)-[A-Z0-9]{3,10}$/;
  return regex.test(code);
};

// Validate BOM number format
export const validateBOMNumber = (bomNumber) => {
  const regex = /^BOM-\d{4}-\d{4}$/;
  return regex.test(bomNumber);
};

// Validate email
export const validateEmail = (email) => {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
};

// Validate positive number
export const validatePositiveNumber = (value) => {
  const num = parseFloat(value);
  return !isNaN(num) && num > 0;
};

// Validate percentage (0-100)
export const validatePercentage = (value) => {
  const num = parseFloat(value);
  return !isNaN(num) && num >= 0 && num <= 100;
};

// Validate required field
export const validateRequired = (value) => {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  return value !== null && value !== undefined;
};

// Comprehensive form validator
export const validateForm = (formData, rules) => {
  const errors = {};
  
  for (const [field, validators] of Object.entries(rules)) {
    const value = formData[field];
    
    for (const validator of validators) {
      const error = validator(value);
      if (error) {
        errors[field] = error;
        break; // Stop at first error
      }
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};