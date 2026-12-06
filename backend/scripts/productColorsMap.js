/**
 * Curated color options for products.
 * Each entry provides 2 to 4 stylish colors with friendly names and hex color codes.
 */
const productColorsMap = {
  // Electronics
  'Auralyn Pulse Wireless Noise-Cancelling Headphones': [
    { name: 'Matte Black', code: '#1a1a1a', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80' },
    { name: 'Silver Frost', code: '#d1d5db', image: 'https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=800&q=80' },
    { name: 'Midnight Blue', code: '#1e3a5f', image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=800&q=80' },
    { name: 'Rose Gold', code: '#b76e79', image: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=800&q=80' },
  ],
  'Voltix 2.1 Channel Soundbar with Wireless Subwoofer': [
    { name: 'Charcoal Black', code: '#18181b', image: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Slate Grey', code: '#475569', image: 'https://images.unsplash.com/photo-1512499617640-c74ae3a79d37?auto=format&fit=crop&w=800&q=80' },
  ],
  'Nimbus Air 15.6" Ultralight Laptop (Core i5, 16GB, 512GB SSD)': [
    { name: 'Space Grey', code: '#4b5563', image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80' },
    { name: 'Platinum Silver', code: '#e2e8f0', image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80' },
    { name: 'Mystic Blue', code: '#1e293b', image: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=800&q=80' },
  ],
  'Pixelon 43" 4K Ultra HD Smart LED TV': [
    { name: 'Carbon Black', code: '#0f172a', image: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80' },
    { name: 'Titanium Grey', code: '#334155', image: 'https://images.unsplash.com/photo-1509281373149-e957c6296406?auto=format&fit=crop&w=800&q=80' },
  ],
  'Lumio Smart Wi-Fi LED Bulb 9W (Pack of 4)': [
    { name: 'Warm White', code: '#fff8e7' },
    { name: 'Cool Daylight', code: '#e0f2fe' },
    { name: 'RGB Ambient', code: '#8b5cf6' },
  ],
  'Auralyn Beat Mini Portable Bluetooth Speaker': [
    { name: 'Forest Green', code: '#166534' },
    { name: 'Sunset Coral', code: '#f97316' },
    { name: 'Midnight Black', code: '#18181b' },
    { name: 'Ocean Teal', code: '#0e7490' },
  ],
  'Voltix 20000mAh Fast-Charging Power Bank': [
    { name: 'Obsidian Black', code: '#111827' },
    { name: 'Arctic White', code: '#f8fafc' },
    { name: 'Navy Blue', code: '#1d4ed8' },
  ],
  'Nimbus K87 Mechanical Gaming Keyboard (Tenkeyless)': [
    { name: 'Stealth Black', code: '#1e1e24' },
    { name: 'Retro White', code: '#f1f5f9' },
    { name: 'Cyber Neon', code: '#6366f1' },
  ],

  // Mobiles & Accessories
  'Orbit X5 5G (8GB RAM, 128GB Storage)': [
    { name: 'Cosmic Black', code: '#0f172a', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80' },
    { name: 'Aurora Emerald', code: '#065f46', image: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=800&q=80' },
    { name: 'Starlight Silver', code: '#e2e8f0', image: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=800&q=80' },
    { name: 'Twilight Purple', code: '#581c87', image: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=800&q=80' },
  ],
  'Orbit X5 Pro 5G (12GB RAM, 256GB Storage)': [
    { name: 'Phantom Black', code: '#18181b', image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80' },
    { name: 'Celestial Blue', code: '#1e40af', image: 'https://images.unsplash.com/photo-1574944985070-8f3ebc6b79d2?auto=format&fit=crop&w=800&q=80' },
    { name: 'Titanium Gold', code: '#d97706', image: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=800&q=80' },
  ],
  'Kite Lite 4G (4GB RAM, 64GB Storage)': [
    { name: 'Deep Sea Blue', code: '#0369a1', image: 'https://images.unsplash.com/photo-1533228876829-65c94e7b5025?auto=format&fit=crop&w=800&q=80' },
    { name: 'Mint Green', code: '#10b981', image: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=800&q=80' },
    { name: 'Onyx Black', code: '#1f2937', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80' },
  ],
  'Voltix 65W GaN Fast Charger (USB-C, 2 Ports)': [
    { name: 'Arctic White', code: '#f8fafc', image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80' },
    { name: 'Matte Black', code: '#18181b', image: 'https://images.unsplash.com/photo-1622445262464-84b1456045b6?auto=format&fit=crop&w=800&q=80' },
  ],
  'ShieldGuard Tempered Glass Screen Protector (Pack of 2)': [
    { name: 'Ultra Clear', code: '#ffffff', image: 'https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?auto=format&fit=crop&w=800&q=80' },
    { name: 'Privacy Tint', code: '#374151', image: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=800&q=80' },
  ],
  'Auralyn Buds Air True Wireless Earbuds': [
    { name: 'Pearl White', code: '#f9fafb', image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80' },
    { name: 'Carbon Black', code: '#111827', image: 'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?auto=format&fit=crop&w=800&q=80' },
    { name: 'Midnight Navy', code: '#1e3a8a', image: 'https://images.unsplash.com/photo-1572569511254-d8f925fe2cbb?auto=format&fit=crop&w=800&q=80' },
  ],
  'Orbit Watch S2 Smartwatch with AMOLED Display': [
    { name: 'Obsidian Black', code: '#18181b', image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=800&q=80' },
    { name: 'Silver Frost', code: '#cbd5e1', image: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=800&q=80' },
    { name: 'Rose Gold', code: '#e0a96d', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80' },
  ],
  'ShieldGuard Rugged Shockproof Back Case': [
    { name: 'Smoke Black', code: '#27272a', image: 'https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=800&q=80' },
    { name: 'Navy Blue', code: '#1e3a8a', image: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=800&q=80' },
    { name: 'Crimson Red', code: '#991b1b', image: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=800&q=80' },
    { name: 'Forest Olive', code: '#3f6212', image: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=800&q=80' },
  ],

  // Fashion
  "Urbane Men's Slim Fit Cotton Casual Shirt": [
    { name: 'Sky Blue', code: '#7dd3fc', image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80' },
    { name: 'Crisp White', code: '#ffffff', image: 'https://images.unsplash.com/photo-1620012253295-c15c429f66bf?auto=format&fit=crop&w=800&q=80' },
    { name: 'Classic Navy', code: '#1e3a5f', image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80' },
    { name: 'Olive Green', code: '#3f6212', image: 'https://images.unsplash.com/photo-1589310243389-96a5483213a8?auto=format&fit=crop&w=800&q=80' },
  ],
  "Urbane Men's Straight Fit Stretch Jeans": [
    { name: 'Vintage Indigo', code: '#1e3a8a', image: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&w=800&q=80' },
    { name: 'Washed Black', code: '#27272a', image: 'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=800&q=80' },
    { name: 'Light Blue', code: '#60a5fa', image: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80' },
  ],
  'Kanchana Handloom Cotton Saree with Blouse Piece': [
    { name: 'Crimson & Gold', code: '#991b1b', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80' },
    { name: 'Peacock Blue', code: '#0284c7', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80' },
    { name: 'Rani Pink', code: '#db2777', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80' },
    { name: 'Mustard Yellow', code: '#d97706', image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&w=800&q=80' },
  ],
  "Kanchana Women's Anarkali Kurta Set with Dupatta": [
    { name: 'Royal Emerald', code: '#047857', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80' },
    { name: 'Ruby Wine', code: '#881337', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80' },
    { name: 'Indigo Blue', code: '#1e3a8a', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80' },
    { name: 'Pastel Peach', code: '#fdba74', image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&w=800&q=80' },
  ],
  "Strider Men's Cushioned Running Shoes": [
    { name: 'Carbon Red', code: '#dc2626', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80' },
    { name: 'Electric Blue', code: '#2563eb', image: 'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?auto=format&fit=crop&w=800&q=80' },
    { name: 'Triple Black', code: '#111827', image: 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Frost Grey', code: '#94a3b8', image: 'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=800&q=80' },
  ],
  "Strider Women's Casual Canvas Sneakers": [
    { name: 'Off-White', code: '#f8fafc', image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=800&q=80' },
    { name: 'Pastel Pink', code: '#f472b6', image: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=800&q=80' },
    { name: 'Classic Beige', code: '#d6d3d1', image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80' },
    { name: 'Lavender', code: '#c084fc', image: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=800&q=80' },
  ],
  'Tempo Classic Analog Wrist Watch for Men': [
    { name: 'Silver & Black', code: '#1f2937', image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=800&q=80' },
    { name: 'Rose Gold & Brown', code: '#78350f', image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80' },
    { name: 'Gold & Champagne', code: '#b45309', image: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=800&q=80' },
  ],
  'Carryall 25L Water-Resistant Laptop Backpack': [
    { name: 'Heather Grey', code: '#64748b', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80' },
    { name: 'Midnight Navy', code: '#1e3a8a', image: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=800&q=80' },
    { name: 'Tactical Olive', code: '#365314', image: 'https://images.unsplash.com/photo-1577733966973-d680bffd2e80?auto=format&fit=crop&w=800&q=80' },
    { name: 'Jet Black', code: '#09090b', image: 'https://images.unsplash.com/photo-1546938576-6e6a64f317cc?auto=format&fit=crop&w=800&q=80' },
  ],

  // Home & Kitchen
  'Hearth 5L Stainless Steel Induction Pressure Cooker': [
    { name: 'Polished Silver', code: '#e2e8f0' },
    { name: 'Matte Charcoal', code: '#374151' },
  ],
  'Hearth 5-Piece Non-Stick Cookware Set': [
    { name: 'Onyx Black', code: '#18181b' },
    { name: 'Ruby Red', code: '#b91c1c' },
    { name: 'Copper Bronze', code: '#7c2d12' },
  ],
  'Brewmate 1.7L Stainless Steel Electric Kettle': [
    { name: 'Brushed Steel', code: '#cbd5e1' },
    { name: 'Matte Black', code: '#1f2937' },
    { name: 'Cherry Red', code: '#be123c' },
  ],
  'Brewmate 750W Mixer Grinder with 3 Jars': [
    { name: 'Teal & White', code: '#0f766e' },
    { name: 'Modern Grey', code: '#475569' },
    { name: 'Classic White', code: '#f1f5f9' },
  ],
  'Softnest 100% Cotton King Bedsheet with 2 Pillow Covers': [
    { name: 'Indigo Paisley', code: '#1e3a8a' },
    { name: 'Sage Floral', code: '#4d7c0f' },
    { name: 'Dusty Rose', code: '#be185d' },
    { name: 'Pearl Beige', code: '#d4d4d8' },
  ],
  'Softnest Memory Foam Cervical Pillow (Set of 2)': [
    { name: 'Cloud White', code: '#ffffff' },
    { name: 'Cool Grey', code: '#cbd5e1' },
  ],
  'Airwell 4.2L Digital Air Fryer': [
    { name: 'Matte Black', code: '#18181b' },
    { name: 'Gloss White', code: '#f8fafc' },
  ],
  'Hearth Borosilicate Glass Container Set (6 Pieces)': [
    { name: 'Ocean Blue Lids', code: '#0284c7' },
    { name: 'Sage Green Lids', code: '#16a34a' },
    { name: 'Amber Lids', code: '#d97706' },
  ],

  // Beauty & Personal Care
  'Dewlight 10% Vitamin C Brightening Face Serum (30 ml)': [
    { name: 'Original Glow', code: '#fef08a' },
    { name: 'Hyaluronic Plus', code: '#bfdbfe' },
  ],
  'Dewlight Invisible Matte Sunscreen SPF 50 PA++++ (50 g)': [
    { name: 'Matte Clear', code: '#fef9c3' },
    { name: 'Dewy Finish', code: '#fbcfe8' },
  ],
  'Kesha Onion & Bhringraj Hair Oil (200 ml)': [
    { name: 'Original Blend', code: '#78350f' },
    { name: 'Light Non-Sticky', code: '#b45309' },
  ],
  'Groomwell Pro Cordless Beard Trimmer': [
    { name: 'Matte Black', code: '#18181b' },
    { name: 'Gunmetal Grey', code: '#4b5563' },
    { name: 'Champagne Gold', code: '#d97706' },
  ],
  'Dewlight Hydrating Gel Face Wash (150 ml)': [
    { name: 'Aloe Fresh', code: '#86efac' },
    { name: 'Aqua Hydrate', code: '#7dd3fc' },
  ],
  'Aroma Studio Woody Citrus Eau de Parfum for Men (100 ml)': [
    { name: 'Amber Wood', code: '#92400e' },
    { name: 'Citrus Breeze', code: '#f59e0b' },
  ],
  'Glowra Creamy Matte Lipstick Set (Pack of 5)': [
    { name: 'Nude & Berry Collection', code: '#9f1239' },
    { name: 'Coral & Pink Collection', code: '#f43f5e' },
  ],
  'Groomwell Ionic Hair Dryer 1800W': [
    { name: 'Velvet Black & Rose Gold', code: '#18181b' },
    { name: 'Pearl White & Gold', code: '#f8fafc' },
    { name: 'Blush Pink', code: '#f472b6' },
  ],

  // Sports & Fitness
  'Fitora 6mm Anti-Slip Yoga Mat with Carry Strap': [
    { name: 'Ocean Blue', code: '#0284c7' },
    { name: 'Lavender Dream', code: '#a855f7' },
    { name: 'Sage Green', code: '#16a34a' },
    { name: 'Coral Pink', code: '#fb7185' },
  ],
  'Fitora Adjustable Dumbbell Set (20 kg)': [
    { name: 'Stealth Black', code: '#18181b' },
    { name: 'Cast Iron Grey', code: '#4b5563' },
  ],
  'Strider Kashmir Willow Cricket Bat (Size 6)': [
    { name: 'Natural Wood & Red Grip', code: '#dc2626' },
    { name: 'Natural Wood & Blue Grip', code: '#2563eb' },
    { name: 'Natural Wood & Black Grip', code: '#18181b' },
  ],
  'Smash Pro Graphite Badminton Racquet (Pair)': [
    { name: 'Cyber Blue & Black', code: '#2563eb' },
    { name: 'Flame Red & Black', code: '#dc2626' },
    { name: 'Neon Lime & Grey', code: '#84cc16' },
  ],
  'Fitora Resistance Bands Set (5 Levels)': [
    { name: 'Vibrant Rainbow (5 Bands)', code: '#e11d48' },
    { name: 'Monochrome Gradient (5 Bands)', code: '#334155' },
  ],
  'Hydra 1L Insulated Stainless Steel Bottle': [
    { name: 'Matte Black', code: '#18181b' },
    { name: 'Ocean Teal', code: '#0d9488' },
    { name: 'Sunset Orange', code: '#ea580c' },
    { name: 'Brushed Silver', code: '#cbd5e1' },
  ],
  'Fitora Speed Skipping Rope with Ball Bearings': [
    { name: 'Stealth Black', code: '#18181b' },
    { name: 'Cobalt Blue', code: '#1d4ed8' },
    { name: 'Volt Green', code: '#22c55e' },
  ],
  'Kickoff Size-5 Training Football': [
    { name: 'Classic White & Black', code: '#f8fafc' },
    { name: 'Hyper Yellow', code: '#facc15' },
    { name: 'Radiant Orange', code: '#f97316' },
  ],
};

const categoryDefaultColors = {
  electronics: [
    { name: 'Matte Black', code: '#18181b' },
    { name: 'Silver Frost', code: '#cbd5e1' },
    { name: 'Midnight Navy', code: '#1e3a8a' },
  ],
  'mobiles & accessories': [
    { name: 'Cosmic Black', code: '#0f172a' },
    { name: 'Starlight Silver', code: '#e2e8f0' },
    { name: 'Deep Blue', code: '#1e40af' },
  ],
  fashion: [
    { name: 'Classic Black', code: '#18181b' },
    { name: 'Pure White', code: '#ffffff' },
    { name: 'Navy Blue', code: '#1e3a8a' },
    { name: 'Wine Red', code: '#881337' },
  ],
  'home & kitchen': [
    { name: 'Stainless Silver', code: '#e2e8f0' },
    { name: 'Matte Black', code: '#18181b' },
    { name: 'Classic White', code: '#f8fafc' },
  ],
  'beauty & personal care': [
    { name: 'Natural Rose', code: '#f43f5e' },
    { name: 'Velvet Noir', code: '#18181b' },
  ],
  'sports & fitness': [
    { name: 'Stealth Black', code: '#18181b' },
    { name: 'Electric Blue', code: '#2563eb' },
    { name: 'Fire Red', code: '#dc2626' },
  ],
};

module.exports = { productColorsMap, categoryDefaultColors };
