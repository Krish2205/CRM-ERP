// Calculate BOM cost recursively
export const calculateBOMCost = (bomNode, materialRates = {}) => {
  const calculateNodeCost = (node) => {
    // Leaf node (raw material)
    if (!node.components || node.components.length === 0) {
      return materialRates[node.code] || node.standardCost || 0;
    }

    // Internal node: sum component costs
    let totalCost = 0;
    for (const comp of node.components) {
      const compCost = calculateNodeCost(comp);
      const scrapMultiplier = 1 + (comp.scrapPercent || 0) / 100;
      const extendedCost = compCost * comp.quantity * scrapMultiplier;
      totalCost += extendedCost;
    }

    return totalCost;
  };

  return calculateNodeCost(bomNode);
};

// Calculate required quantity accounting for scrap
export const calculateRequiredQuantity = (baseQty, scrapPercent) => {
  return baseQty / (1 - scrapPercent / 100);
};

// Calculate cost per unit
export const calculateCostPerUnit = (totalCost, outputQty) => {
  return outputQty > 0 ? totalCost / outputQty : 0;
};

// Calculate margin
export const calculateMargin = (sellingPrice, cost) => {
  if (sellingPrice === 0) return 0;
  return ((sellingPrice - cost) / sellingPrice) * 100;
};

// Calculate markup
export const calculateMarkup = (sellingPrice, cost) => {
  if (cost === 0) return 0;
  return ((sellingPrice - cost) / cost) * 100;
};

// Validate layer composition totals 100%
export const validateLayerComposition = (layers) => {
  const total = layers.reduce((sum, layer) => sum + (layer.percentage || 0), 0);
  return Math.abs(total - 100) < 0.01; // Allow 0.01% tolerance
};