/**
 * RIVERRIDGE Demonstration Dataset Configuration
 * Canonical reference data, counts, and domain constants.
 */

export const SEED_CONFIG = {
  CANONICAL_SEED: 424242,
  REFERENCE_DATE: new Date('2026-11-28T00:00:00.000Z'),
  START_DATE: new Date('2024-11-28T00:00:00.000Z'),
  TARGETS: {
    PRODUCTS_TOTAL: 60,
    SHIRTS_COUNT: 20,
    TROUSERS_COUNT: 20,
    TSHIRTS_COUNT: 20,
    SKUS_MIN: 900,
    CUSTOMERS_COUNT: 500,
    RETAIL_ORDERS_COUNT: 2000,
    WHOLESALE_BUYERS_COUNT: 50,
    WHOLESALE_ORDERS_COUNT: 250,
    SUPPLIERS_COUNT: 40,
    RAW_MATERIALS_COUNT: 80,
    MATERIAL_BATCHES_COUNT: 300,
    FABRIC_ROLLS_COUNT: 1200,
    BOM_RECORDS_COUNT: 180,
    PRODUCTION_ORDERS_COUNT: 150,
    ACTIVE_MFG_BATCHES_COUNT: 15,
    WORKERS_COUNT: 50,
    MACHINES_COUNT: 60,
    QUALITY_INSPECTIONS_COUNT: 500,
    PURCHASE_ORDERS_COUNT: 200,
    WAREHOUSES_COUNT: 3,
    COLLECTIONS_COUNT: 10,
    RETURNS_COUNT: 150,
    COUPONS_COUNT: 20,
  },
};

export const INDIAN_CITIES = [
  { city: 'Bengaluru', state: 'Karnataka', pincodes: ['560001', '560025', '560038', '560042', '560068', '560100'] },
  { city: 'Mumbai', state: 'Maharashtra', pincodes: ['400001', '400012', '400050', '400076', '400099'] },
  { city: 'Delhi', state: 'Delhi', pincodes: ['110001', '110016', '110020', '110048', '110075'] },
  { city: 'Hyderabad', state: 'Telangana', pincodes: ['500001', '500034', '500081', '500090'] },
  { city: 'Chennai', state: 'Tamil Nadu', pincodes: ['600001', '600028', '600040', '600096'] },
  { city: 'Kolkata', state: 'West Bengal', pincodes: ['700001', '700020', '700045', '700091'] },
  { city: 'Pune', state: 'Maharashtra', pincodes: ['411001', '411014', '411038', '411057'] },
  { city: 'Ahmedabad', state: 'Gujarat', pincodes: ['380001', '380015', '380054', '380060'] },
  { city: 'Jaipur', state: 'Rajasthan', pincodes: ['302001', '302015', '302020'] },
  { city: 'Surat', state: 'Gujarat', pincodes: ['395001', '395003', '395007'] },
  { city: 'Coimbatore', state: 'Tamil Nadu', pincodes: ['641001', '641006', '641018'] },
  { city: 'Ludhiana', state: 'Punjab', pincodes: ['141001', '141003', '141008'] },
  { city: 'Kochi', state: 'Kerala', pincodes: ['682001', '682016', '682030'] },
  { city: 'Indore', state: 'Madhya Pradesh', pincodes: ['452001', '452010', '452018'] },
  { city: 'Chandigarh', state: 'Chandigarh', pincodes: ['160017', '160022', '160036'] },
];

export const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
  'Shaurya', 'Atharv', 'Kabir', 'Rudra', 'Aryan', 'Dhruv', 'Darsh', 'Shivansh', 'Arav', 'Advik',
  'Devansh', 'Karan', 'Rohan', 'Rahul', 'Nikhil', 'Manish', 'Siddharth', 'Amit', 'Anand', 'Gaurav',
  'Pooja', 'Ananya', 'Diya', 'Aadhya', 'Saanvi', 'Isha', 'Aarohi', 'Myra', 'Kavya', 'Riya',
  'Avani', 'Sara', 'Meera', 'Pari', 'Anika', 'Tara', 'Shreya', 'Sneha', 'Tanvi', 'Ira'
];

export const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Reddy', 'Mehta', 'Nair', 'Singh', 'Deshmukh', 'Joshi', 'Bose',
  'Chatterjee', 'Gupta', 'Iyer', 'Menon', 'Rao', 'Kulkarni', 'Bhat', 'Shetty', 'Pillai', 'Agarwal',
  'Malhotra', 'Kapoor', 'Khanna', 'Chopra', 'Saxena', 'Chauhan', 'Pandey', 'Mishra', 'Trivedi', 'Shah'
];

export const SHIRT_NAMES = [
  'The Sovereign Oxford Shirt', 'Savile Fine Poplin Shirt', 'Imperial Twill Dress Shirt',
  'Belgrave Herringbone Shirt', 'Riviera Washed Linen Shirt', 'Kashmir Cashmere-Blend Overshirt',
  'Mayfair Double-Cuff Shirt', 'Bengal Stripe Cotton Shirt', 'Regent Micro-Houndstooth Shirt',
  'Chesham French-Placket Shirt', 'Alcantara Suede Detail Shirt', 'St. James Crisp Broadcloth Shirt',
  'Deccan Indigo Dobby Shirt', 'Giza 87 Egyptian Cotton Shirt', 'Hampshire Gingham Casual Shirt',
  'The Viceroy Mandarin Shirt', 'Albany Vintage Wash Chambray', 'Somerset Sea Island Cotton Shirt',
  'Chelsea Cutaway Collar Shirt', 'Malabar Brushed Flannel Shirt'
];

export const TROUSER_NAMES = [
  'Carlton Pleated Wool Trouser', 'Belmont Slim Chino Trouser', 'Savoy Tailored Linen Trouser',
  'Kensington Flat-Front Trousers', 'Westminster Flannel Dress Pant', 'Mayfair Stretch Gabardine Trouser',
  'Richmond Structured Cotton Pant', 'Piccadilly Heavy Twill Trouser', 'The Duke Gurkha Waistband Trouser',
  'Windsor Cavalry Twill Pant', 'Pall Mall Drawstring Linen Trouser', 'Somerset Fine Corduroy Trouser',
  'Chiswick Traveler Wool Trouser', 'St. James Double-Pleat Trouser', 'Hampton Tapered Cotton Chino',
  'Burlington Houndstooth Trouser', 'Hampstead Brushed Wool Pant', 'Regal Italian Moleskin Trouser',
  'Knightsbridge Evening Dress Pant', 'Deccan Raw Silk Blend Trouser'
];

export const TSHIRT_NAMES = [
  'The Sovereign Heavyweight Tee', 'Pima Cotton Luxe Crewneck', 'Mercerized Silk-Touch T-Shirt',
  'Sea Island Supima Cotton Tee', 'Riviera Relaxed Linen T-Shirt', 'Belgrave Fine Ribbed Henley',
  'The Minimalist Pocket Tee', 'Mayfair Structured Drop-Shoulder Tee', 'Savile Fine Waffle Long-Sleeve Tee',
  'Regent Vintage Pigment-Dyed Tee', 'Imperial Mercerized V-Neck', 'The Viceroy Contrast Stitch Tee',
  'Chelsea Interlock Cotton T-Shirt', 'St. James Tailored Crewneck', 'Deccan Organic Indigo Tee',
  'Kashmir Supima Blend Lounge Tee', 'Hampshire Slub Cotton Tee', 'Richmond Heavy Jersey T-Shirt',
  'Somerset Garment-Dyed T-Shirt', 'Albany Raw-Edge Hem T-Shirt'
];

export const SHIRT_SIZES = ['38', '39', '40', '42', '44'];
export const TROUSER_SIZES = ['30', '32', '34', '36', '38'];
export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

export const COLOR_PALETTE = [
  { name: 'Ecru', hex: '#F7F4EE', code: 'ECR' },
  { name: 'Charcoal', hex: '#1A1918', code: 'CHR' },
  { name: 'Raw Silk', hex: '#EFE9DF', code: 'SLK' },
  { name: 'Ochre', hex: '#C28B38', code: 'OCH' },
  { name: 'Paper Border', hex: '#E4DEC8', code: 'PPR' },
  { name: 'Midnight Navy', hex: '#1E293B', code: 'NAV' },
  { name: 'Sage Green', hex: '#5B6E59', code: 'SGE' },
  { name: 'Deep Burgundy', hex: '#4A1521', code: 'BUR' },
];

export const RAW_MATERIAL_DEFINITIONS = [
  // Fabrics (40 types)
  { name: 'Egyptian Giza 87 Poplin White', cat: 'FABRIC', uom: 'METERS', cost: 45000 },
  { name: 'Italian Super 120s Wool Flannel Charcoal', cat: 'FABRIC', uom: 'METERS', cost: 125000 },
  { name: 'French Normandy Washed Linen Natural', cat: 'FABRIC', uom: 'METERS', cost: 78000 },
  { name: 'Supima Cotton 60s Twill Sky Blue', cat: 'FABRIC', uom: 'METERS', cost: 52000 },
  { name: 'Indian Organic Heavy Canvas Ecru', cat: 'FABRIC', uom: 'METERS', cost: 38000 },
  { name: 'Sea Island Cotton 80s Dobby Navy', cat: 'FABRIC', uom: 'METERS', cost: 95000 },
  { name: 'Pure Mulberry Silk Habotai Ivory', cat: 'FABRIC', uom: 'METERS', cost: 180000 },
  { name: 'Loro Piana Cashmere-Wool Blend Navy', cat: 'FABRIC', uom: 'METERS', cost: 240000 },
  { name: 'Japanese Selvedge Oxford Chambray', cat: 'FABRIC', uom: 'METERS', cost: 65000 },
  { name: 'Yorkshire Worsted Wool Houndstooth', cat: 'FABRIC', uom: 'METERS', cost: 140000 },
  { name: 'Belgian Linen Heavy Weave Olive', cat: 'FABRIC', uom: 'METERS', cost: 82000 },
  { name: 'High-Density Mercerized Jersey White', cat: 'FABRIC', uom: 'METERS', cost: 42000 },
  { name: 'Egyptian Cotton Royal Oxford Stripe', cat: 'FABRIC', uom: 'METERS', cost: 58000 },
  { name: 'Scottish Tweed Herringbone Russet', cat: 'FABRIC', uom: 'METERS', cost: 165000 },
  { name: 'Double-Woven Cotton Gabardine Khaki', cat: 'FABRIC', uom: 'METERS', cost: 62000 },
  { name: 'Pima Cotton 50s Single Jersey Black', cat: 'FABRIC', uom: 'METERS', cost: 39000 },
  { name: 'Silk-Linen Slub Suiting Dark Grey', cat: 'FABRIC', uom: 'METERS', cost: 110000 },
  { name: 'Supima Cotton Interlock 280 GSM Sage', cat: 'FABRIC', uom: 'METERS', cost: 48000 },
  { name: 'Brushed Cotton Melange Flannel Wine', cat: 'FABRIC', uom: 'METERS', cost: 55000 },
  { name: 'Fine Wale Cotton Corduroy Mocha', cat: 'FABRIC', uom: 'METERS', cost: 72000 },
  { name: 'Mercerized Cotton Waffle Thermal Natural', cat: 'FABRIC', uom: 'METERS', cost: 49000 },
  { name: 'Indian Suvin Cotton Fine Shirting White', cat: 'FABRIC', uom: 'METERS', cost: 88000 },
  { name: 'Irish Linen Heavy Suiting Black', cat: 'FABRIC', uom: 'METERS', cost: 92000 },
  { name: 'Super 140s Merino Tropical Wool Grey', cat: 'FABRIC', uom: 'METERS', cost: 175000 },
  { name: 'Organic Indigo Dyed Cotton Denim 10oz', cat: 'FABRIC', uom: 'METERS', cost: 58000 },
  { name: 'Portuguese Flannel Plaid Deep Green', cat: 'FABRIC', uom: 'METERS', cost: 68000 },
  { name: 'Supima Cotton Sateen Finish French Blue', cat: 'FABRIC', uom: 'METERS', cost: 60000 },
  { name: 'English Cavalry Twill Dark Tan', cat: 'FABRIC', uom: 'METERS', cost: 130000 },
  { name: 'Heavy French Terry Organic Cotton 400 GSM', cat: 'FABRIC', uom: 'METERS', cost: 54000 },
  { name: 'Silk Cotton Satin Lining Pearl', cat: 'FABRIC', uom: 'METERS', cost: 65000 },
  { name: 'Micro-Modal Supima Blend Jersey Navy', cat: 'FABRIC', uom: 'METERS', cost: 51000 },
  { name: 'Tasmanian Fine Merino Rib Knit Charcoal', cat: 'FABRIC', uom: 'METERS', cost: 145000 },
  { name: 'Pure Cotton Seersucker Stripe Blue', cat: 'FABRIC', uom: 'METERS', cost: 53000 },
  { name: 'Mercerized Cotton Rib 1x1 Collar Trim', cat: 'FABRIC', uom: 'METERS', cost: 32000 },
  { name: 'Bespoke Cotton Twill Shacket Weight Khaki', cat: 'FABRIC', uom: 'METERS', cost: 74000 },
  { name: 'Indian Tussar Raw Silk Muted Gold', cat: 'FABRIC', uom: 'METERS', cost: 155000 },
  { name: 'Japanese Slub Yarns Organic Cotton Ecru', cat: 'FABRIC', uom: 'METERS', cost: 67000 },
  { name: 'Fine Bamboo Cotton Stretch Jersey Grey', cat: 'FABRIC', uom: 'METERS', cost: 44000 },
  { name: 'Worsted Wool Stretch Tropical Suiting Black', cat: 'FABRIC', uom: 'METERS', cost: 135000 },
  { name: 'Linen Cotton Herringbone Coating Sand', cat: 'FABRIC', uom: 'METERS', cost: 89000 },

  // Threads (10 types)
  { name: 'Gutermann Mara 120 Polyester Thread White', cat: 'THREAD', uom: 'CONES', cost: 18000 },
  { name: 'Gutermann Mara 120 Polyester Thread Black', cat: 'THREAD', uom: 'CONES', cost: 18000 },
  { name: 'Gutermann Mara 120 Polyester Thread Navy', cat: 'THREAD', uom: 'CONES', cost: 18000 },
  { name: 'Coats Epic 80 Heavy Seam Thread Charcoal', cat: 'THREAD', uom: 'CONES', cost: 24000 },
  { name: 'Coats Gramax Overlock Thread Ecru', cat: 'THREAD', uom: 'CONES', cost: 15000 },
  { name: 'Amann Saba 150 Fine Shirting Thread Sky', cat: 'THREAD', uom: 'CONES', cost: 22000 },
  { name: 'Pure Silk Buttonhole Gimp Thread Black', cat: 'THREAD', uom: 'CONES', cost: 45000 },
  { name: 'Bonded Nylon Topstitch Thread Ochre', cat: 'THREAD', uom: 'CONES', cost: 28000 },
  { name: 'Mercerized Cotton Hand-Basting Thread', cat: 'THREAD', uom: 'CONES', cost: 12000 },
  { name: 'High-Tenacity Polyester Hemming Thread Grey', cat: 'THREAD', uom: 'CONES', cost: 19000 },

  // Buttons (10 types)
  { name: 'Australian Mother-of-Pearl Shirt Button 16L', cat: 'BUTTON', uom: 'UNITS', cost: 1500 },
  { name: 'Australian Mother-of-Pearl Shirt Button 18L', cat: 'BUTTON', uom: 'UNITS', cost: 1800 },
  { name: 'Smoked MOP Button Iridescent Charcoal 16L', cat: 'BUTTON', uom: 'UNITS', cost: 2200 },
  { name: 'Natural Buffalo Horn Button Dark Brown 24L', cat: 'BUTTON', uom: 'UNITS', cost: 4500 },
  { name: 'Natural Buffalo Horn Button Blonde 32L', cat: 'BUTTON', uom: 'UNITS', cost: 6500 },
  { name: 'Corozo Nut Vegetable Ivory Button Navy 20L', cat: 'BUTTON', uom: 'UNITS', cost: 2800 },
  { name: 'Corozo Nut Vintage Finish Tan 24L', cat: 'BUTTON', uom: 'UNITS', cost: 3200 },
  { name: 'Matte Black Anodized Metal Trouser Hook', cat: 'BUTTON', uom: 'UNITS', cost: 1200 },
  { name: 'Solid Brass Engraved Blazer Button 30L', cat: 'BUTTON', uom: 'UNITS', cost: 8500 },
  { name: 'Dyed Recycled Resin Casual Button Bone 18L', cat: 'BUTTON', uom: 'UNITS', cost: 800 },

  // Zippers & Fasteners (6 types)
  { name: 'YKK Excella Brass Trouser Zipper 6 inch', cat: 'ZIPPER', uom: 'UNITS', cost: 8500 },
  { name: 'YKK Excella Antique Silver Zipper 7 inch', cat: 'ZIPPER', uom: 'UNITS', cost: 9200 },
  { name: 'Raccagni Luxury Metal Zipper Matte Gunmetal', cat: 'ZIPPER', uom: 'UNITS', cost: 18000 },
  { name: 'YKK Concealed Invisible Nylon Zipper Navy', cat: 'ZIPPER', uom: 'UNITS', cost: 3500 },
  { name: 'Prym Stainless Steel Hook & Bar Set 4-Piece', cat: 'ACCESSORY', uom: 'UNITS', cost: 2400 },
  { name: 'Hand-Finished Interior Waistband Stay Gripper', cat: 'ACCESSORY', uom: 'METERS', cost: 4200 },

  // Labels & Branding (6 types)
  { name: 'Woven Jacquard Brand Collar Label Ecru', cat: 'LABEL', uom: 'UNITS', cost: 850 },
  { name: '100% Cotton Printed Wash Care Label', cat: 'LABEL', uom: 'UNITS', cost: 350 },
  { name: 'Embroidered Size Tab Label Woven', cat: 'LABEL', uom: 'UNITS', cost: 250 },
  { name: 'Bespoke Serialized Tailor Monogram Patch', cat: 'LABEL', uom: 'UNITS', cost: 1500 },
  { name: 'Handmade Letterpress Hangtag Recycled Card', cat: 'LABEL', uom: 'UNITS', cost: 1800 },
  { name: 'Pure Brass Engraved Safety Pin for Tags', cat: 'ACCESSORY', uom: 'UNITS', cost: 650 },

  // Interlining (4 types)
  { name: 'Wendler Premium Woven Fusible Collar Interlining', cat: 'INTERLINING', uom: 'METERS', cost: 14500 },
  { name: 'Freudenberg Non-Woven Lightweight Interlining', cat: 'INTERLINING', uom: 'METERS', cost: 8500 },
  { name: 'Natural Horsehair Floating Chest Canvas', cat: 'INTERLINING', uom: 'METERS', cost: 65000 },
  { name: 'Structured Bleached Cotton Cuff Canvas', cat: 'INTERLINING', uom: 'METERS', cost: 12000 },

  // Packaging & Logistics (4 types)
  { name: 'FSC-Certified Luxury Rigid Gift Box Matte Ecru', cat: 'PACKAGING', uom: 'BOXES', cost: 35000 },
  { name: 'Custom Debossed Tissue Paper Acid-Free', cat: 'PACKAGING', uom: 'BOXES', cost: 4500 },
  { name: 'Biodegradable Garment Polybag Self-Sealing', cat: 'PACKAGING', uom: 'BOXES', cost: 2200 },
  { name: 'Heavy Corrugated Dispatch Shipper Box 3-Ply', cat: 'PACKAGING', uom: 'BOXES', cost: 12500 },
];
