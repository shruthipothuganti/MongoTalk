// Schema Detector Service
// Automatically detects field types and generates schema from data samples

const detectFieldType = (value) => {
  if (value === null || value === undefined) {
    return 'Mixed';
  }

  if (Array.isArray(value)) {
    return 'Array';
  }

  if (value instanceof Date || !isNaN(Date.parse(value))) {
    // Check if it's a valid date string
    const dateRegex = /^\d{4}-\d{2}-\d{2}|^\d{2}\/\d{2}\/\d{4}/;
    if (typeof value === 'string' && dateRegex.test(value)) {
      return 'Date';
    }
  }

  const type = typeof value;
  
  switch (type) {
    case 'string':
      return 'String';
    case 'number':
      return 'Number';
    case 'boolean':
      return 'Boolean';
    case 'object':
      return 'Object';
    default:
      return 'Mixed';
  }
};

const analyzeField = (fieldName, values) => {
  const nonNullValues = values.filter(v => v !== null && v !== undefined);
  
  if (nonNullValues.length === 0) {
    return {
      name: fieldName,
      type: 'Mixed',
      description: '',
      examples: [],
      required: false,
      unique: false
    };
  }

  // Detect type from first non-null value
  const type = detectFieldType(nonNullValues[0]);
  
  // Get unique examples (max 3)
  const uniqueExamples = [...new Set(nonNullValues)]
    .slice(0, 3)
    .filter(v => v !== '');

  // Check if all values are unique
  const isUnique = nonNullValues.length === new Set(nonNullValues.map(v => String(v))).size;

  // Check if field is required (present in most records)
  const isRequired = (nonNullValues.length / values.length) > 0.9;

  return {
    name: fieldName,
    type,
    description: generateFieldDescription(fieldName, type),
    examples: uniqueExamples,
    required: isRequired,
    unique: isUnique
  };
};

const generateFieldDescription = (fieldName, type) => {
  const descriptions = {
    _id: 'Unique identifier',
    id: 'Identifier',
    name: 'Name field',
    email: 'Email address',
    phone: 'Phone number',
    address: 'Address information',
    date: 'Date field',
    createdAt: 'Creation timestamp',
    updatedAt: 'Last update timestamp',
    price: 'Price value',
    amount: 'Amount value',
    quantity: 'Quantity value',
    status: 'Status field',
    description: 'Description field'
  };

  const lowerFieldName = fieldName.toLowerCase();
  
  for (const [key, desc] of Object.entries(descriptions)) {
    if (lowerFieldName.includes(key)) {
      return desc;
    }
  }

  return `${type} field`;
};

const detectSchema = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Data must be a non-empty array');
  }

  // Get all field names from all records
  const allFields = new Set();
  data.forEach(record => {
    Object.keys(record).forEach(key => allFields.add(key));
  });

  // Analyze each field
  const schema = [];
  allFields.forEach(fieldName => {
    const values = data.map(record => record[fieldName]);
    const fieldInfo = analyzeField(fieldName, values);
    schema.push(fieldInfo);
  });

  return schema;
};

const validateData = (data) => {
  if (!Array.isArray(data)) {
    throw new Error('Data must be an array');
  }

  if (data.length === 0) {
    throw new Error('Data array cannot be empty');
  }

  if (data.length > 100000) {
    throw new Error('Data exceeds maximum allowed size (100,000 records)');
  }

  // Check if all items are objects
  const allObjects = data.every(item => typeof item === 'object' && item !== null && !Array.isArray(item));
  if (!allObjects) {
    throw new Error('All data items must be objects');
  }

  return true;
};

module.exports = {
  detectSchema,
  validateData,
  detectFieldType,
  analyzeField
};
