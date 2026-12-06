/**
 * Curated size options with size-varying pricing for products across categories.
 * Each size entry can define:
 *   - name: string (e.g. 'S', 'M', '128 GB', 'UK 8', '1 kg')
 *   - mrp: number
 *   - salePrice: number
 *   - discountPercent: number
 *   - stock: number
 */

const fashionSizes = (baseMrp, baseSale) => {
  const step = Math.round(baseSale * 0.12);
  const mrpStep = Math.round(baseMrp * 0.12);
  return [
    { name: 'S', mrp: baseMrp, salePrice: baseSale, discountPercent: Math.round(((baseMrp - baseSale) / baseMrp) * 100), stock: 15 },
    { name: 'M', mrp: baseMrp + mrpStep, salePrice: baseSale + step, discountPercent: Math.round(((baseMrp + mrpStep - (baseSale + step)) / (baseMrp + mrpStep)) * 100), stock: 25 },
    { name: 'L', mrp: baseMrp + mrpStep * 2, salePrice: baseSale + step * 2, discountPercent: Math.round(((baseMrp + mrpStep * 2 - (baseSale + step * 2)) / (baseMrp + mrpStep * 2)) * 100), stock: 20 },
    { name: 'XL', mrp: baseMrp + mrpStep * 3, salePrice: baseSale + step * 3, discountPercent: Math.round(((baseMrp + mrpStep * 3 - (baseSale + step * 3)) / (baseMrp + mrpStep * 3)) * 100), stock: 12 },
    { name: 'XXL', mrp: baseMrp + mrpStep * 4, salePrice: baseSale + step * 4, discountPercent: Math.round(((baseMrp + mrpStep * 4 - (baseSale + step * 4)) / (baseMrp + mrpStep * 4)) * 100), stock: 8 },
  ];
};

const footwearSizes = (baseMrp, baseSale) => {
  const step = Math.round(baseSale * 0.08);
  const mrpStep = Math.round(baseMrp * 0.08);
  return [
    { name: 'UK 6', mrp: baseMrp, salePrice: baseSale, discountPercent: Math.round(((baseMrp - baseSale) / baseMrp) * 100), stock: 10 },
    { name: 'UK 7', mrp: baseMrp + mrpStep, salePrice: baseSale + step, discountPercent: Math.round(((baseMrp + mrpStep - (baseSale + step)) / (baseMrp + mrpStep)) * 100), stock: 18 },
    { name: 'UK 8', mrp: baseMrp + mrpStep * 2, salePrice: baseSale + step * 2, discountPercent: Math.round(((baseMrp + mrpStep * 2 - (baseSale + step * 2)) / (baseMrp + mrpStep * 2)) * 100), stock: 22 },
    { name: 'UK 9', mrp: baseMrp + mrpStep * 3, salePrice: baseSale + step * 3, discountPercent: Math.round(((baseMrp + mrpStep * 3 - (baseSale + step * 3)) / (baseMrp + mrpStep * 3)) * 100), stock: 16 },
    { name: 'UK 10', mrp: baseMrp + mrpStep * 4, salePrice: baseSale + step * 4, discountPercent: Math.round(((baseMrp + mrpStep * 4 - (baseSale + step * 4)) / (baseMrp + mrpStep * 4)) * 100), stock: 9 },
  ];
};

const storageSizes = (baseMrp, baseSale) => {
  return [
    { name: '128 GB', mrp: baseMrp, salePrice: baseSale, discountPercent: Math.round(((baseMrp - baseSale) / baseMrp) * 100), stock: 20 },
    { name: '256 GB', mrp: Math.round(baseMrp * 1.18), salePrice: Math.round(baseSale * 1.18), discountPercent: Math.round(((baseMrp * 1.18 - baseSale * 1.18) / (baseMrp * 1.18)) * 100), stock: 15 },
    { name: '512 GB', mrp: Math.round(baseMrp * 1.38), salePrice: Math.round(baseSale * 1.38), discountPercent: Math.round(((baseMrp * 1.38 - baseSale * 1.38) / (baseMrp * 1.38)) * 100), stock: 8 },
  ];
};

const grocerySizes = (baseMrp, baseSale) => {
  return [
    { name: '500 g', mrp: baseMrp, salePrice: baseSale, discountPercent: Math.round(((baseMrp - baseSale) / baseMrp) * 100), stock: 30 },
    { name: '1 kg', mrp: Math.round(baseMrp * 1.85), salePrice: Math.round(baseSale * 1.85), discountPercent: Math.round(((baseMrp * 1.85 - baseSale * 1.85) / (baseMrp * 1.85)) * 100), stock: 25 },
    { name: '2 kg', mrp: Math.round(baseMrp * 3.5), salePrice: Math.round(baseSale * 3.5), discountPercent: Math.round(((baseMrp * 3.5 - baseSale * 3.5) / (baseMrp * 3.5)) * 100), stock: 15 },
  ];
};

const homeSizes = (baseMrp, baseSale) => {
  return [
    { name: 'Standard', mrp: baseMrp, salePrice: baseSale, discountPercent: Math.round(((baseMrp - baseSale) / baseMrp) * 100), stock: 20 },
    { name: 'Large', mrp: Math.round(baseMrp * 1.3), salePrice: Math.round(baseSale * 1.3), discountPercent: Math.round(((baseMrp * 1.3 - baseSale * 1.3) / (baseMrp * 1.3)) * 100), stock: 15 },
    { name: 'Extra Large', mrp: Math.round(baseMrp * 1.6), salePrice: Math.round(baseSale * 1.6), discountPercent: Math.round(((baseMrp * 1.6 - baseSale * 1.6) / (baseMrp * 1.6)) * 100), stock: 10 },
  ];
};

const categoryDefaultSizes = {
  fashion: fashionSizes,
  footwear: footwearSizes,
  'mobiles & accessories': storageSizes,
  groceries: grocerySizes,
  'home & kitchen': homeSizes,
};

module.exports = {
  fashionSizes,
  footwearSizes,
  storageSizes,
  grocerySizes,
  homeSizes,
  categoryDefaultSizes,
};
