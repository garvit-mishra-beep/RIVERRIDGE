/**
 * RIVERRIDGE Demonstration Dataset Seed Engine
 * Complete, deterministic 24-month operational dataset satisfying all Phase 02 targets,
 * ledger reconciliations (DB-002, DB-006), fabric rolls (DB-007), financial models (DB-003),
 * and return/exchange lifecycles (DB-008).
 */

import dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });

import { prisma } from '../../src/lib/prisma';
import { DeterministicRNG } from './random';
import {
  SEED_CONFIG,
  INDIAN_CITIES,
  FIRST_NAMES,
  LAST_NAMES,
  SHIRT_NAMES,
  TROUSER_NAMES,
  TSHIRT_NAMES,
  SHIRT_SIZES,
  TROUSER_SIZES,
  TSHIRT_SIZES,
  COLOR_PALETTE,
  RAW_MATERIAL_DEFINITIONS,
} from './config';

import {
  getPersonaPasswordHash,
  generateLockedAccountHash,
} from '../../src/lib/credentials';

async function main() {
  console.log('=================================================================');
  console.log('  RIVERRIDGE — Deterministic Seed Generation Engine');
  console.log('=================================================================');
  const startTime = Date.now();
  const rng = new DeterministicRNG(SEED_CONFIG.CANONICAL_SEED);

  // Compute distinct Argon2id hashes for designated personas (AUTH-001)
  console.log('Generating distinct credential hashes for designated demo accounts...');
  const ownerHash = await getPersonaPasswordHash('OWNER');
  const managerHash = await getPersonaPasswordHash('MANAGER');
  const inventoryHash = await getPersonaPasswordHash('INVENTORY');
  const qaHash = await getPersonaPasswordHash('QA');
  const demoCustomerHash = await getPersonaPasswordHash('CUSTOMER');
  const lockedHash = await generateLockedAccountHash('NON_DEMO_SYNTHETIC');

  // 1. Clean existing records in reverse dependency order
  console.log('[1/20] Purging existing database tables...');
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE 
      audit_logs, operational_alerts, financial_transactions,
      refund_records, exchange_requests, return_inspections, return_receipts, return_items, return_requests,
      tracking_events, shipment_items, shipments, fulfilment_orders,
      finished_goods_receipts, rework_orders, defect_records, quality_inspections, inspection_criteria, inspection_templates,
      manufacturing_costs, material_consumptions, machine_downtime, machines, workforce_assignments, work_orders, manufacturing_batches, route_stages, manufacturing_routes,
      capacity_plans, material_requirements, production_orders, production_recommendations, planning_runs, shift_calendars,
      cost_estimates, technical_packs, engineering_change_requests, material_substitutions, bom_variant_overrides, bom_components, bom_versions, boms,
      waste_records, material_movements, material_reservations, material_stock_positions, dye_lots, fabric_rolls, material_batches, raw_materials,
      supplier_returns, material_counts, material_adjustments, material_transfers, supplier_quotations, requests_for_quotation,
      supplier_payments, supplier_invoices, goods_receipts, purchase_order_items, purchase_orders, purchase_requirements, supplier_materials, suppliers,
      wholesale_order_items, wholesale_orders, wholesale_pricing, wholesale_buyers,
      payment_simulations, order_items, retail_orders, coupon_redemptions, coupons,
      wishlist_items, wishlists, cart_items, carts, product_reviews, size_guides, collection_products, collections, product_media, product_variants, products, categories,
      product_color_attributes, product_size_attributes, merchandising_configs,
      stock_reconciliations, stock_movements, stock_reservations, stock_positions, finished_goods_batches, storage_zones, warehouses,
      sessions, role_permissions, worker_roles, permissions, roles, workers, customer_addresses, customers
    CASCADE;
  `);

  // 2. Warehouses
  console.log('[2/20] Seeding Warehouses & Storage Zones (3)...');
  const warehouseData = [
    { code: 'WH-BLR-01', name: 'Bengaluru Central Fulfilment Center', address: 'Plot 42, Peenya Industrial Area, Bengaluru, Karnataka 560058', warehouseType: 'CENTRAL' as const },
    { code: 'WH-MUM-02', name: 'Mumbai Western Distribution Hub', address: 'Bhiwandi Logistics Park, Thane, Maharashtra 421302', warehouseType: 'REGIONAL' as const },
    { code: 'WH-DEL-03', name: 'Delhi NCR Northern Transit Hub', address: 'Sector 37, Pace City II, Gurugram, Haryana 122001', warehouseType: 'REGIONAL' as const },
  ];
  await prisma.warehouse.createMany({ data: warehouseData });
  const warehouses = await prisma.warehouse.findMany();

  const zoneData: any[] = [];
  for (const wh of warehouses) {
    zoneData.push(
      { warehouseId: wh.id, code: 'ZONE-A', name: 'Finished Garment Bulk Storage', zoneType: 'FINISHED_GOODS' as const, rack: 'R-01', shelf: 'S-1', bin: 'B-1' },
      { warehouseId: wh.id, code: 'ZONE-B', name: 'Raw Material & Fabric Rolls', zoneType: 'FABRIC_STORE' as const, rack: 'R-02', shelf: 'S-2', bin: 'B-2' },
      { warehouseId: wh.id, code: 'ZONE-C', name: 'Quarantine & Inspection Area', zoneType: 'QUARANTINE' as const, rack: 'R-03', shelf: 'S-3', bin: 'B-3' }
    );
  }
  await prisma.storageZone.createMany({ data: zoneData });

  // 3. Roles, Permissions & Workers (50 Workers)
  console.log('[3/20] Seeding Roles, Permissions & Workers (50)...');
  const roleNames = ['OWNER', 'MANAGER', 'PRODUCTION_MANAGER', 'INVENTORY_MANAGER', 'QC_INSPECTOR', 'OPERATOR'];
  await prisma.role.createMany({
    data: roleNames.map((name) => ({ name, description: `Internal operational role for ${name}`, isSystemRole: true })),
  });
  const roles = await prisma.role.findMany();
  const roleMap = new Map(roles.map((r) => [r.name, r.id]));

  const permCodes = [
    'CATALOG_READ', 'CATALOG_WRITE', 'CATALOG_PUBLISH', 'CATALOG_ARCHIVE',
    'PRICING_RETAIL_WRITE', 'PRICING_WHOLESALE_READ', 'PRICING_WHOLESALE_WRITE',
    'COUPON_MANAGE', 'MERCHANDISING_WRITE', 'CATALOG_AUDIT_READ',
    'INVENTORY_READ', 'INVENTORY_TRANSFER', 'INVENTORY_ADJUST_REQUEST', 'INVENTORY_ADJUST_APPROVE',
    'INVENTORY_COUNT_EXECUTE', 'INVENTORY_COUNT_APPROVE', 'INVENTORY_QUARANTINE_MANAGE',
    'WAREHOUSE_MANAGE', 'INVENTORY_REPORTS_READ',
    'ORDERS_READ', 'ORDERS_WRITE',
    'FULFILMENT_READ', 'FULFILMENT_PICK_PACK', 'FULFILMENT_DISPATCH', 'COD_COLLECT',
    'RETURNS_READ', 'RETURNS_MANAGE', 'REFUNDS_EXECUTE',
    'WHOLESALE_READ', 'WHOLESALE_WRITE', 'WHOLESALE_APPROVE',
    'PROCUREMENT_READ', 'PROCUREMENT_WRITE', 'PROCUREMENT_APPROVE',
    'SUPPLIERS_WRITE', 'RAW_MATERIALS_WRITE',
    'SUPPLIER_INVOICE_APPROVE', 'SUPPLIER_PAYMENT_EXECUTE', 'ACQUISITION_COST_READ',
    'ENGINEERING_READ', 'ENGINEERING_WRITE', 'ENGINEERING_APPROVE', 'ENGINEERING_COST_READ',
    'PLANNING_READ', 'PLANNING_WRITE', 'PLANNING_APPROVE', 'PLANNING_RELEASE',
    'MANUFACTURING_READ', 'MANUFACTURING_WRITE',
    'MANUFACTURING_START', 'MANUFACTURING_ISSUE', 'MANUFACTURING_CUTTING',
    'MANUFACTURING_REWORK', 'MANUFACTURING_RECEIPT', 'MANUFACTURING_CLOSE',
    'MANUFACTURING_COST_READ', 'MACHINE_MANAGE', 'WORKFORCE_MANAGE',
    'QUALITY_READ', 'QUALITY_APPROVE', 'FINANCE_READ',
    'FINANCE_WRITE', 'FINANCE_POST', 'FINANCE_APPROVE', 'FINANCE_PERIOD_CLOSE', 'FINANCE_EXPORT', 'ANALYTICS_READ',
    'AUDIT_READ', 'SYSTEM_ADMIN',
    'WORKERS_MANAGE', 'ROLES_MANAGE', 'DASHBOARD_VIEW', 'DEMO_RESET'
  ];
  await prisma.permission.createMany({
    data: permCodes.map((code) => ({ code, name: code.replace(/_/g, ' '), module: code.split('_')[0] })),
  });
  const permissions = await prisma.permission.findMany();
  const permByCode = new Map(permissions.map((p) => [p.code, p.id]));

  const ownerRoleId = roleMap.get('OWNER')!;
  await prisma.rolePermission.createMany({
    data: permissions.map((p) => ({ roleId: ownerRoleId, permissionId: p.id })),
  });

  const rolePermGrants: Array<[string, string[]]> = [
    [
      'PRODUCTION_MANAGER',
      [
        'DASHBOARD_VIEW', 'CATALOG_READ', 'INVENTORY_READ',
        'ENGINEERING_READ', 'ENGINEERING_WRITE', 'ENGINEERING_APPROVE', 'ENGINEERING_COST_READ',
        'PLANNING_READ', 'PLANNING_WRITE', 'PLANNING_APPROVE', 'PLANNING_RELEASE',
        'MANUFACTURING_READ', 'MANUFACTURING_WRITE', 'MANUFACTURING_START', 'MANUFACTURING_ISSUE',
        'MANUFACTURING_CUTTING', 'MANUFACTURING_REWORK', 'MANUFACTURING_RECEIPT', 'MANUFACTURING_CLOSE',
        'MANUFACTURING_COST_READ', 'MACHINE_MANAGE', 'WORKFORCE_MANAGE', 'QUALITY_READ',
      ],
    ],
    [
      'INVENTORY_MANAGER',
      [
        'DASHBOARD_VIEW', 'CATALOG_READ', 'INVENTORY_READ', 'INVENTORY_TRANSFER',
        'INVENTORY_ADJUST_REQUEST', 'INVENTORY_ADJUST_APPROVE', 'INVENTORY_COUNT_EXECUTE',
        'INVENTORY_COUNT_APPROVE', 'INVENTORY_QUARANTINE_MANAGE', 'WAREHOUSE_MANAGE',
        'INVENTORY_REPORTS_READ', 'AUDIT_READ',
      ],
    ],
    [
      'MANAGER',
      [
        'DASHBOARD_VIEW', 'CATALOG_READ', 'INVENTORY_READ', 'INVENTORY_TRANSFER',
        'INVENTORY_ADJUST_APPROVE', 'INVENTORY_COUNT_APPROVE', 'INVENTORY_REPORTS_READ',
        'ORDERS_READ', 'WHOLESALE_READ', 'MANUFACTURING_READ', 'QUALITY_READ', 'AUDIT_READ',
      ],
    ],
    [
      'QC_INSPECTOR',
      ['DASHBOARD_VIEW', 'INVENTORY_READ', 'QUALITY_READ', 'QUALITY_APPROVE', 'MANUFACTURING_READ'],
    ],
    [
      'OPERATOR',
      ['DASHBOARD_VIEW', 'INVENTORY_READ', 'INVENTORY_COUNT_EXECUTE', 'MANUFACTURING_READ'],
    ],
  ];

  const extraRolePermData: Array<{ roleId: string; permissionId: string }> = [];
  for (const [roleName, codes] of rolePermGrants) {
    const rId = roleMap.get(roleName);
    if (!rId) continue;
    for (const c of codes) {
      const pId = permByCode.get(c);
      if (pId) extraRolePermData.push({ roleId: rId, permissionId: pId });
    }
  }
  if (extraRolePermData.length > 0) {
    await prisma.rolePermission.createMany({ data: extraRolePermData, skipDuplicates: true });
  }

  const workerData: any[] = [];
  workerData.push({
    employeeCode: 'EMP-001',
    email: 'meera.patel@riverridge.internal',
    passwordHash: ownerHash,
    fullName: 'Meera Patel',
    department: 'Executive / Owner',
    status: 'ACTIVE' as const,
  });
  workerData.push({
    employeeCode: 'EMP-002',
    email: 'rajesh.varma@riverridge.internal',
    passwordHash: managerHash,
    fullName: 'Rajesh Varma',
    department: 'Manufacturing',
    status: 'ACTIVE' as const,
  });
  workerData.push({
    employeeCode: 'EMP-003',
    email: 'anita.desai@riverridge.internal',
    passwordHash: inventoryHash,
    fullName: 'Anita Desai',
    department: 'Inventory & Warehouse',
    status: 'ACTIVE' as const,
  });
  workerData.push({
    employeeCode: 'EMP-004',
    email: 'vikram.singh@riverridge.internal',
    passwordHash: qaHash,
    fullName: 'Vikram Singh',
    department: 'Quality Assurance',
    status: 'ACTIVE' as const,
  });

  const departments = ['Manufacturing', 'Cutting', 'Stitching', 'Finishing', 'Quality Assurance', 'Warehouse', 'Procurement', 'Finance'];
  for (let i = 5; i <= 50; i++) {
    const fn = rng.pickOne(FIRST_NAMES);
    const ln = rng.pickOne(LAST_NAMES);
    const dept = rng.pickOne(departments);
    workerData.push({
      employeeCode: `EMP-${String(i).padStart(3, '0')}`,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@riverridge.internal`,
      passwordHash: lockedHash,
      fullName: `${fn} ${ln}`,
      department: dept,
      status: 'ACTIVE' as const,
    });
  }
  await prisma.worker.createMany({ data: workerData });
  const workers = await prisma.worker.findMany();

  const workerRoleData: any[] = [];
  for (let idx = 0; idx < workers.length; idx++) {
    const w = workers[idx];
    let assignedRole = 'OPERATOR';
    if (idx === 0) assignedRole = 'OWNER';
    else if (idx === 1) assignedRole = 'PRODUCTION_MANAGER';
    else if (idx === 2) assignedRole = 'INVENTORY_MANAGER';
    else if (idx === 3) assignedRole = 'QC_INSPECTOR';
    else if (idx < 10) assignedRole = 'MANAGER';
    else if (idx < 20) assignedRole = 'QC_INSPECTOR';

    workerRoleData.push({
      workerId: w.id,
      roleId: roleMap.get(assignedRole) || roleMap.get('OPERATOR')!,
    });
  }
  await prisma.workerRole.createMany({ data: workerRoleData });

  // 4. Customers & Addresses (500 Customers)
  console.log('[4/20] Seeding Customers (500) & Addresses...');
  const customerData: any[] = [];

  // Customer 1: Designated demonstration persona (Arjun Sharma)
  customerData.push({
    email: 'arjun.sharma@example.com',
    passwordHash: demoCustomerHash,
    firstName: 'Arjun',
    lastName: 'Sharma',
    phone: '9820012345',
    status: 'ACTIVE' as const,
    isVerified: true,
    createdAt: SEED_CONFIG.START_DATE,
  });

  // Customers 2 through 500: Synthetic accounts assigned unguessable locked hashes (AUTH-001)
  for (let i = 2; i <= 500; i++) {
    const fn = rng.pickOne(FIRST_NAMES);
    const ln = rng.pickOne(LAST_NAMES);
    customerData.push({
      email: `customer${i}.${fn.toLowerCase()}.${ln.toLowerCase()}@example.in`,
      passwordHash: lockedHash,
      firstName: fn,
      lastName: ln,
      phone: `98${String(rng.nextInt(10000000, 99999999))}`,
      status: 'ACTIVE' as const,
      isVerified: true,
      createdAt: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
    });
  }
  await prisma.customer.createMany({ data: customerData });
  const customers = await prisma.customer.findMany({ select: { id: true, firstName: true, lastName: true, phone: true } });

  const addressData: any[] = [];
  for (const c of customers) {
    const loc = rng.pickOne(INDIAN_CITIES);
    addressData.push({
      customerId: c.id,
      recipientName: `${c.firstName} ${c.lastName}`,
      phone: c.phone || '9876543210',
      addressLine1: `Flat ${rng.nextInt(101, 909)}, Prestige Residency`,
      addressLine2: `Road No. ${rng.nextInt(1, 14)}, Sector ${rng.nextInt(1, 25)}`,
      city: loc.city,
      state: loc.state,
      postalCode: loc.pincodes[0],
      country: 'IN',
      isDefaultShipping: true,
      isDefaultBilling: true,
    });
  }
  await prisma.customerAddress.createMany({ data: addressData });

  // 5. Categories & Collections (10)
  console.log('[5/20] Seeding Categories & Collections (10)...');
  await prisma.category.createMany({
    data: [
      { name: 'Shirts', slug: 'shirts', description: 'Impeccable bespoke and formal shirting' },
      { name: 'Trousers', slug: 'trousers', description: 'Tailored trousers, pleats, and luxury chinos' },
      { name: 'T-Shirts', slug: 't-shirts', description: 'Mercerized Pima and Supima cotton luxury tees' },
    ],
  });
  const categories = await prisma.category.findMany();
  const catMap = new Map(categories.map((c) => [c.slug, c.id]));

  const collectionNames = [
    { name: 'The Sovereign Collection', slug: 'sovereign', desc: 'Regal structured silhouettes in Egyptian cotton.' },
    { name: 'Savile Row Formals', slug: 'savile-formals', desc: 'Precision British tailoring made with Super 120s wool.' },
    { name: 'Riviera Linen Capsule', slug: 'riviera-linen', desc: 'Effortless Normandy linen for coastal afternoons.' },
    { name: 'Deccan Heritage Silks', slug: 'deccan-silks', desc: 'Hand-loomed raw silk and mulberry blends.' },
    { name: 'Mayfair Autumn Tailoring', slug: 'mayfair-autumn', desc: 'Warm twills, brushed flannels, and rich corduroys.' },
    { name: 'Kashmir Cashmere & Flannels', slug: 'kashmir-luxe', desc: 'Sublime ultra-soft luxury overshirts.' },
    { name: 'Belgrave Monochromes', slug: 'belgrave-monochrome', desc: 'Architectural black, charcoal, and optic white.' },
    { name: 'St. James Core Classics', slug: 'st-james-classics', desc: 'The non-negotiable wardrobe cornerstones.' },
    { name: 'Imperial Ceremonial', slug: 'imperial-ceremonial', desc: 'Cutaway collar evening dress and mother-of-pearl.' },
    { name: 'Regent Minimalist Leisure', slug: 'regent-leisure', desc: 'Heavyweight organic jersey and elevated crewnecks.' },
  ];
  await prisma.collection.createMany({
    data: collectionNames.map((c, idx) => ({
      name: c.name,
      slug: c.slug,
      description: c.desc,
      isPublished: true,
      sortOrder: idx + 1,
    })),
  });

  // 6. Products (60) & Product Variants (960 SKUs)
  console.log('[6/20] Seeding Products (60) & SKUs (960)...');
  const productData: any[] = [];
  // 20 Shirts
  for (let i = 0; i < 20; i++) {
    const slug = `shirt-${String(i + 1).padStart(2, '0')}-${SHIRT_NAMES[i].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    productData.push({
      productCode: `RR-PRD-${String(i + 1).padStart(3, '0')}`,
      categoryId: catMap.get('shirts')!,
      slug,
      name: SHIRT_NAMES[i],
      description: `Exquisitely crafted luxury menswear shirt tailored from fine Egyptian Giza 87 cotton. Features 18 stitches per inch and genuine Australian mother-of-pearl buttons.`,
      fabricInfo: '100% Extra Long Staple Egyptian Giza 87 Cotton',
      careInstructions: 'Dry clean recommended or gentle machine wash cold. Hang dry. Hot iron with steam.',
      status: 'PUBLISHED' as const,
      isFeatured: slug.includes('-01-') || slug.includes('-03-'),
      isNewArrival: slug.includes('-01-') || slug.includes('-02-'),
      publishedAt: SEED_CONFIG.START_DATE,
    });
  }
  // 20 Trousers
  for (let i = 0; i < 20; i++) {
    const slug = `trouser-${String(i + 1).padStart(2, '0')}-${TROUSER_NAMES[i].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    productData.push({
      productCode: `RR-PRD-${String(20 + i + 1).padStart(3, '0')}`,
      categoryId: catMap.get('trousers')!,
      slug,
      name: TROUSER_NAMES[i],
      description: `Bespoke tailored trousers crafted with an interior curtain waistband, horn buttons, and hand-finished pick-stitched seams. Available in classic pleats and flat-front styles.`,
      fabricInfo: 'Super 120s Italian Virgin Wool & Mulberry Silk Blend',
      careInstructions: 'Specialist dry clean only. Press under damp pressing cloth.',
      status: 'PUBLISHED' as const,
      isFeatured: slug.includes('-01-') || slug.includes('-03-'),
      isNewArrival: slug.includes('-01-') || slug.includes('-02-'),
      publishedAt: SEED_CONFIG.START_DATE,
    });
  }
  // 20 T-Shirts
  for (let i = 0; i < 20; i++) {
    const slug = `tshirt-${String(i + 1).padStart(2, '0')}-${TSHIRT_NAMES[i].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    productData.push({
      productCode: `RR-PRD-${String(40 + i + 1).padStart(3, '0')}`,
      categoryId: catMap.get('t-shirts')!,
      slug,
      name: TSHIRT_NAMES[i],
      description: `Elevated 280 GSM heavyweight crewneck T-shirt woven from California Supima cotton. Features double-needle coverstitching and custom rib collar that retains structure.`,
      fabricInfo: '100% California Supima Long Staple Cotton Interlock 280 GSM',
      careInstructions: 'Machine wash warm inside out with like colors. Do not tumble dry.',
      status: 'PUBLISHED' as const,
      isFeatured: slug.includes('-01-') || slug.includes('-03-'),
      isNewArrival: slug.includes('-01-') || slug.includes('-02-'),
      publishedAt: SEED_CONFIG.START_DATE,
    });
  }
  await prisma.product.createMany({ data: productData });
  const products = await prisma.product.findMany();

  // Generate exactly 16 SKUs per product: 60 products × 16 = 960 SKUs
  const variantData: any[] = [];
  for (let pIdx = 0; pIdx < products.length; pIdx++) {
    const prod = products[pIdx];
    let sizes = SHIRT_SIZES;
    let baseMrp = 499000;
    let baseRetail = 399000;
    let baseWholesale = 249000;
    let prefix = 'SHIRT';

    if (pIdx >= 20 && pIdx < 40) {
      sizes = TROUSER_SIZES;
      baseMrp = 599000;
      baseRetail = 499000;
      baseWholesale = 319000;
      prefix = 'TRSR';
    } else if (pIdx >= 40) {
      sizes = TSHIRT_SIZES;
      baseMrp = 249000;
      baseRetail = 199000;
      baseWholesale = 119000;
      prefix = 'TEE';
    }

    const productColors = [0, 1, 2, 3].map((offset) => COLOR_PALETTE[(pIdx * 2 + offset) % COLOR_PALETTE.length]);
    const productSizes = pIdx % 2 === 0 ? sizes.slice(0, 4) : sizes.slice(1, 5);

    for (const col of productColors) {
      for (const sz of productSizes) {
        const skuIndex = variantData.length + 1;
        const sku = `RR-${prefix}-${String(pIdx + 1).padStart(2, '0')}-${col.code}-${sz}`;
        variantData.push({
          productId: prod.id,
          sku,
          color: col.name,
          colorHex: col.hex,
          size: sz,
          mrpPaise: baseMrp,
          retailPricePaise: baseRetail,
          wholesalePricePaise: baseWholesale,
          barcode: `8901234${String(skuIndex).padStart(5, '0')}`,
          weightGrams: prefix === 'SHIRT' ? 280 : prefix === 'TRSR' ? 450 : 210,
          status: 'PUBLISHED' as const,
        });
      }
    }
  }

  for (let i = 0; i < variantData.length; i += 200) {
    await prisma.productVariant.createMany({ data: variantData.slice(i, i + 200) });
  }
  const variants = await prisma.productVariant.findMany({
    select: {
      id: true,
      sku: true,
      productId: true,
      color: true,
      size: true,
      retailPricePaise: true,
      wholesalePricePaise: true,
    },
  });
  console.log(`      Created ${variants.length} valid unique SKUs.`);

  // 7. Suppliers (40) & Raw Materials (80)
  console.log('[7/20] Seeding Suppliers (40) & Raw Materials (80)...');
  const supplierData: any[] = [];
  const textileHubs = ['Surat', 'Ahmedabad', 'Ludhiana', 'Coimbatore', 'Mumbai', 'Bhilwara', 'Tirupur', 'Salem'];
  for (let i = 1; i <= 40; i++) {
    const hub = textileHubs[i % textileHubs.length];
    supplierData.push({
      supplierCode: `SUP-${String(i).padStart(3, '0')}`,
      name: `${hub} Heritage Mills ${i > 20 ? 'Export Ltd' : 'Textiles Pvt Ltd'}`,
      contactName: `${rng.pickOne(FIRST_NAMES)} ${rng.pickOne(LAST_NAMES)}`,
      email: `contact.supplier${i}@textilehub-${hub.toLowerCase()}.in`,
      phone: `91${String(rng.nextInt(10000000, 99999999))}`,
      address: `Mill Compound ${rng.nextInt(1, 50)}, GIDC Industrial Estate, ${hub}, India`,
      categoriesSupplied: i % 2 === 0 ? 'FABRIC' : 'TRIMS_AND_ACCESSORIES',
      rating: rng.nextInt(4, 5),
      leadTimeDays: rng.nextInt(7, 21),
      paymentTerms: 'NET_30',
      status: 'ACTIVE' as const,
    });
  }
  await prisma.supplier.createMany({ data: supplierData });
  const suppliers = await prisma.supplier.findMany();

  const materialData: any[] = RAW_MATERIAL_DEFINITIONS.map((def, idx) => ({
    materialCode: `MAT-${String(idx + 1).padStart(3, '0')}`,
    name: def.name,
    category: def.cat as any,
    uom: def.uom as any,
    standardCostPaise: def.cost,
    reorderLevel: def.cat === 'FABRIC' ? 200 : 500,
    isActive: true,
  }));
  await prisma.rawMaterial.createMany({ data: materialData });
  const materials = await prisma.rawMaterial.findMany();

  // 8. Raw Material Batches (300) & Fabric Rolls (1,200) with Mathematical Reconciliation (DB-007)
  console.log('[8/20] Seeding Material Batches (300) & Fabric Rolls (1,200) with Reconciliation...');
  const fabricMaterials = materials.filter((m) => m.category === 'FABRIC');
  const nonFabricMaterials = materials.filter((m) => m.category !== 'FABRIC');

  const batchData: any[] = [];
  const rollData: any[] = [];

  // First 150 batches: FABRIC materials (each with 8 rolls = exactly 1,200 rolls)
  for (let i = 1; i <= 150; i++) {
    const mat = fabricMaterials[(i - 1) % fabricMaterials.length];
    const sup = suppliers[(i - 1) % suppliers.length];
    const wh = warehouses[(i - 1) % warehouses.length];
    
    // Total meters between 480 and 800 (divisible by 8 for clean initial lengths)
    const baseRollLen = rng.nextInt(60, 100);
    const totalInitial = baseRollLen * 8; // e.g. 480 - 800 meters
    const remainingRollLen = Math.floor(baseRollLen * (0.3 + rng.nextFloat() * 0.4)); // e.g. 30-70% remaining
    const totalRemaining = remainingRollLen * 8;

    const batchCode = `MBATCH-${String(i).padStart(4, '0')}`;
    const batchId = `mbatch-${String(i).padStart(4, '0')}`;
    const dyeLotCode = `DYE-${String(100 + (i % 50))}`;

    batchData.push({
      id: batchId,
      batchCode,
      materialId: mat.id,
      supplierId: sup.id,
      supplierLotNumber: `LOT-${sup.supplierCode}-${rng.nextInt(1000, 9999)}`,
      receivedDate: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
      initialQuantity: totalInitial,
      remainingQuantity: totalRemaining,
      uom: mat.uom,
      unitCostPaise: mat.standardCostPaise,
      inspectionStatus: 'ACCEPTED' as const,
      warehouseId: wh.id,
    });

    // Generate exactly 8 rolls for this fabric batch (150 * 8 = 1,200 rolls)
    for (let r = 1; r <= 8; r++) {
      const rollIndex = (i - 1) * 8 + r;
      rollData.push({
        id: `roll-${String(rollIndex).padStart(5, '0')}`,
        rollCode: `ROLL-${String(rollIndex).padStart(5, '0')}`,
        materialBatchId: batchId,
        fabricType: mat.name,
        color: rng.pickOne(COLOR_PALETTE).name,
        dyeLot: dyeLotCode,
        widthInches: 58.0,
        gsm: rng.nextInt(140, 260),
        initialLengthMeters: baseRollLen,
        remainingLengthMeters: remainingRollLen,
        storageLocation: `RACK-${String((i % 12) + 1).padStart(2, '0')}-BIN-${String(r).padStart(2, '0')}`,
        qualityStatus: 'AVAILABLE' as const,
        warehouseId: wh.id,
      });
    }
  }

  // Next 150 batches: Non-fabric materials (buttons, threads, packaging, etc. -> ZERO fabric rolls)
  for (let i = 151; i <= 300; i++) {
    const mat = nonFabricMaterials[(i - 151) % nonFabricMaterials.length];
    const sup = suppliers[(i - 1) % suppliers.length];
    const wh = warehouses[(i - 1) % warehouses.length];
    const qty = rng.nextInt(1000, 5000);
    const rem = Math.floor(qty * (0.4 + rng.nextFloat() * 0.4));

    batchData.push({
      id: `mbatch-${String(i).padStart(4, '0')}`,
      batchCode: `MBATCH-${String(i).padStart(4, '0')}`,
      materialId: mat.id,
      supplierId: sup.id,
      supplierLotNumber: `LOT-${sup.supplierCode}-${rng.nextInt(1000, 9999)}`,
      receivedDate: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
      initialQuantity: qty,
      remainingQuantity: rem,
      uom: mat.uom,
      unitCostPaise: mat.standardCostPaise,
      inspectionStatus: 'ACCEPTED' as const,
      warehouseId: wh.id,
    });
  }

  await prisma.materialBatch.createMany({ data: batchData });
  for (let i = 0; i < rollData.length; i += 200) {
    await prisma.fabricRoll.createMany({ data: rollData.slice(i, i + 200) });
  }
  const materialBatches = await prisma.materialBatch.findMany();
  console.log(`      Created ${materialBatches.length} Material Batches and ${rollData.length} Fabric Rolls.`);

  // 9. Material Stock Positions & Movements (DB-006)
  console.log('[9/20] Seeding Raw Material Stock Positions & Ledger Movements...');
  const matStockPosData: any[] = [];
  const matMovementData: any[] = [];

  for (const mat of materials) {
    for (const wh of warehouses) {
      const batchesForMatWh = batchData.filter((b) => b.materialId === mat.id && b.warehouseId === wh.id);
      const physicalQty = batchesForMatWh.reduce((sum, b) => sum + b.remainingQuantity, 0);
      const reservedQty = 0;

      matStockPosData.push({
        materialId: mat.id,
        warehouseId: wh.id,
        physicalQuantity: physicalQty,
        reservedQuantity: reservedQty,
        availableQuantity: physicalQty - reservedQty,
        quarantinedQuantity: 0,
        uom: mat.uom,
      });
    }
  }
  await prisma.materialStockPosition.createMany({ data: matStockPosData });

  // Material movements for the 300 batches (Purchase Receipts + Production Issues)
  for (let i = 0; i < batchData.length; i++) {
    const b = batchData[i];
    matMovementData.push({
      movementNumber: `MMOV-REC-${String(i + 1).padStart(5, '0')}`,
      movementType: 'PURCHASE_RECEIPT',
      materialId: b.materialId,
      materialBatchId: b.id,
      destWarehouseId: b.warehouseId,
      quantity: b.initialQuantity,
      uom: b.uom,
      referenceType: 'PURCHASE_ORDER',
      referenceId: `PO-RM-${String((i % 200) + 1).padStart(5, '0')}`,
      actorWorkerId: workers[2].id,
      reason: 'Standard mill delivery receipt',
      createdAt: b.receivedDate,
    });

    const consumed = b.initialQuantity - b.remainingQuantity;
    if (consumed > 0) {
      matMovementData.push({
        movementNumber: `MMOV-ISS-${String(i + 1).padStart(5, '0')}`,
        movementType: 'PRODUCTION_ISSUE',
        materialId: b.materialId,
        materialBatchId: b.id,
        sourceWarehouseId: b.warehouseId,
        quantity: consumed,
        uom: b.uom,
        referenceType: 'PRODUCTION_ORDER',
        referenceId: `PO-${String((i % 150) + 1).padStart(4, '0')}`,
        actorWorkerId: workers[1].id,
        reason: 'Raw material dispatch for manufacturing batch cut',
        createdAt: new Date(b.receivedDate.getTime() + 7 * 86400000),
      });
    }
  }
  for (let i = 0; i < matMovementData.length; i += 200) {
    await prisma.materialMovement.createMany({ data: matMovementData.slice(i, i + 200) });
  }

  // 10. BOM Records (180 BOM records: 60 products × 3 versions)
  console.log('[10/20] Seeding BOM Records (180) & Components...');
  const bomData: any[] = [];
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    bomData.push({
      bomCode: `BOM-${String(i + 1).padStart(3, '0')}`,
      productId: p.id,
      name: `Standard BOM for ${p.name}`,
      status: 'ACTIVE' as const,
    });
  }
  await prisma.bOM.createMany({ data: bomData });
  const boms = await prisma.bOM.findMany();

  const bomVersionData: any[] = [];
  for (const b of boms) {
    for (let v = 1; v <= 3; v++) {
      bomVersionData.push({
        bomId: b.id,
        versionNumber: v,
        status: v === 3 ? ('APPROVED' as const) : ('SUPERSEDED' as const),
        approvedByWorkerId: workers[1].id,
        approvedAt: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
        revisionReason: v === 1 ? 'Initial Engineering Release' : `Pattern optimization v${v}`,
      });
    }
  }
  await prisma.bOMVersion.createMany({ data: bomVersionData });
  const bomVersions = await prisma.bOMVersion.findMany();

  const bomComponentData: any[] = [];
  const trimMaterials = materials.filter((m) => m.category !== 'FABRIC');

  for (const bv of bomVersions.filter((v) => v.versionNumber === 3)) {
    const fMat = rng.pickOne(fabricMaterials);
    bomComponentData.push({
      bomVersionId: bv.id,
      materialId: fMat.id,
      componentDescription: 'Primary Body Fabric',
      requiredQuantity: 1.85,
      uom: fMat.uom,
      wastageAllowancePercent: 5.0,
      manufacturingStage: 'CUTTING' as const,
      estimatedUnitCostPaise: fMat.standardCostPaise,
    });

    const tMat1 = trimMaterials[0];
    const tMat2 = trimMaterials[10];
    bomComponentData.push({
      bomVersionId: bv.id,
      materialId: tMat1.id,
      componentDescription: 'Structural Seaming Thread',
      requiredQuantity: 0.05,
      uom: tMat1.uom,
      wastageAllowancePercent: 2.0,
      manufacturingStage: 'STITCHING' as const,
      estimatedUnitCostPaise: tMat1.standardCostPaise,
    });
    bomComponentData.push({
      bomVersionId: bv.id,
      materialId: tMat2.id,
      componentDescription: 'Front Closure Buttons',
      requiredQuantity: 8.0,
      uom: tMat2.uom,
      wastageAllowancePercent: 0.0,
      manufacturingStage: 'FINISHING' as const,
      estimatedUnitCostPaise: tMat2.standardCostPaise,
    });
  }
  for (let i = 0; i < bomComponentData.length; i += 200) {
    await prisma.bOMComponent.createMany({ data: bomComponentData.slice(i, i + 200) });
  }

  // 11. Machines (60) & Manufacturing Routes
  console.log('[11/20] Seeding Machines (60) & Manufacturing Routes...');
  const machineTypes = ['CUTTING', 'SEWING', 'OVERLOCK', 'BUTTONING', 'IRONING', 'PACKING'] as const;
  const machineData: any[] = [];
  for (let i = 1; i <= 60; i++) {
    const mType = machineTypes[(i - 1) % machineTypes.length];
    machineData.push({
      machineCode: `MCH-${String(i).padStart(3, '0')}`,
      name: `Juki Industrial ${mType} Station ${i}`,
      machineType: mType,
      department: 'Garment Manufacturing Floor',
      status: 'OPERATIONAL' as const,
      capacityUnitsPerHour: rng.nextInt(15, 30),
    });
  }
  await prisma.machine.createMany({ data: machineData });
  const machines = await prisma.machine.findMany();

  await prisma.manufacturingRoute.create({
    data: {
      routeCode: 'ROUTE-MENSWEAR-STD',
      name: 'Standard 6-Stage Menswear Production Route',
      category: 'MENSWEAR',
      description: 'Standard flow from precision cutting to final packaging.',
      isActive: true,
      stages: {
        create: [
          { stageNumber: 1, stageName: 'CUTTING', standardHours: 0.5 },
          { stageNumber: 2, stageName: 'PREPARATION', standardHours: 0.3 },
          { stageNumber: 3, stageName: 'STITCHING', standardHours: 1.2 },
          { stageNumber: 4, stageName: 'FINISHING', standardHours: 0.4 },
          { stageNumber: 5, stageName: 'INSPECTION', standardHours: 0.3 },
          { stageNumber: 6, stageName: 'PACKAGING', standardHours: 0.2 },
        ],
      },
    },
  });
  const mfgRoute = await prisma.manufacturingRoute.findFirst({ where: { routeCode: 'ROUTE-MENSWEAR-STD' } });

  // 12. Production Orders (150) & Manufacturing Batches (15 Active)
  console.log('[12/20] Seeding Production Orders (150), Batches (15 Active) & Work Orders...');
  const prodOrderData: any[] = [];
  for (let i = 1; i <= 150; i++) {
    const v = variants[i % variants.length];
    const bv = bomVersions[i % bomVersions.length];
    const qty = rng.nextInt(50, 200);
    const isCompleted = i > 15;
    prodOrderData.push({
      orderNumber: `PO-${String(i).padStart(4, '0')}`,
      variantId: v.id,
      bomVersionId: bv.id,
      requestedQuantity: qty,
      plannedQuantity: qty,
      completedQuantity: isCompleted ? qty : Math.floor(qty * 0.4),
      rejectedQuantity: isCompleted ? rng.nextInt(0, 3) : 0,
      priority: isCompleted ? 'NORMAL' : 'HIGH',
      scheduledStartDate: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
      scheduledCompletionDate: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
      status: isCompleted ? ('COMPLETED' as const) : ('IN_PROGRESS' as const),
      approvedByWorkerId: workers[1].id,
      approvedAt: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
    });
  }
  await prisma.productionOrder.createMany({ data: prodOrderData });
  const productionOrders = await prisma.productionOrder.findMany();

  const mfgBatchData: any[] = [];
  for (let i = 0; i < productionOrders.length; i++) {
    const po = productionOrders[i];
    const isActive = i < 15;
    mfgBatchData.push({
      batchNumber: `BATCH-${String(i + 1).padStart(4, '0')}`,
      productionOrderId: po.id,
      variantId: po.variantId,
      bomVersionId: po.bomVersionId,
      routeId: mfgRoute!.id,
      plannedQuantity: po.plannedQuantity,
      inputQuantity: po.plannedQuantity,
      completedQuantity: isActive ? 0 : po.completedQuantity,
      reworkQuantity: isActive && i === 10 ? 4 : 0,
      rejectedQuantity: isActive && i === 10 ? 2 : po.rejectedQuantity,
      scrapQuantity: 0,
      currentStage: isActive ? (i === 9 ? 'STITCHING' : 'CUTTING') : 'PACKAGING',
      status: isActive ? ('IN_PROGRESS' as const) : ('COMPLETED' as const),
      startedAt: po.scheduledStartDate,
      completedAt: isActive ? null : po.scheduledCompletionDate,
    });
  }
  await prisma.manufacturingBatch.createMany({ data: mfgBatchData });
  const mfgBatches = await prisma.manufacturingBatch.findMany();

  // Work Orders (150 batches × 6 stages = 900 work orders) & Manufacturing Costs (DB-006)
  const workOrderData: any[] = [];
  const stages = ['CUTTING', 'PREPARATION', 'STITCHING', 'FINISHING', 'INSPECTION', 'PACKAGING'] as const;
  const costData: any[] = [];

  for (let bIdx = 0; bIdx < mfgBatches.length; bIdx++) {
    const b = mfgBatches[bIdx];
    const isCompleted = b.status === 'COMPLETED';

    for (let sIdx = 0; sIdx < stages.length; sIdx++) {
      const stage = stages[sIdx];
      const isStageDone = isCompleted || sIdx === 0;
      workOrderData.push({
        workOrderNumber: `WO-${String(bIdx + 1).padStart(4, '0')}-S${sIdx + 1}`,
        manufacturingBatchId: b.id,
        stageName: stage,
        stageSequence: sIdx + 1,
        machineId: machines[(bIdx + sIdx) % machines.length].id,
        plannedQuantity: b.plannedQuantity,
        inputQuantity: b.inputQuantity,
        outputQuantity: isStageDone ? b.plannedQuantity : 0,
        reworkQuantity: bIdx === 10 && stage === 'STITCHING' ? 4 : 0,
        rejectedQuantity: bIdx === 10 && stage === 'STITCHING' ? 2 : 0,
        status: isStageDone ? ('COMPLETED' as const) : ('SCHEDULED' as const),
        startedAt: b.startedAt,
        completedAt: isStageDone ? b.completedAt || new Date() : null,
      });
    }

    // Manufacturing Costs per batch
    const matCost = BigInt(b.plannedQuantity * 85000); // ₹850 standard material cost
    const labCost = BigInt(b.plannedQuantity * 45000); // ₹450 direct labor
    const mchCost = BigInt(b.plannedQuantity * 15000); // ₹150 machine depreciation
    const ovhCost = BigInt(b.plannedQuantity * 25000); // ₹250 factory overhead
    const totCost = matCost + labCost + mchCost + ovhCost;

    costData.push({
      manufacturingBatchId: b.id,
      materialCostPaise: matCost,
      laborCostPaise: labCost,
      machineCostPaise: mchCost,
      overheadCostPaise: ovhCost,
      wastageCostPaise: BigInt(5000),
      reworkCostPaise: BigInt(b.reworkQuantity * 12000),
      totalManufacturingCostPaise: totCost,
      approvedUnits: isCompleted ? b.completedQuantity : 0,
      costPerUnitPaise: isCompleted && b.completedQuantity > 0 ? Number(totCost / BigInt(b.completedQuantity)) : 170000,
    });
  }

  for (let i = 0; i < workOrderData.length; i += 200) {
    await prisma.workOrder.createMany({ data: workOrderData.slice(i, i + 200) });
  }
  await prisma.manufacturingCost.createMany({ data: costData });

  // 13. Quality Inspection Templates & Inspections (500 records)
  console.log('[13/20] Seeding Quality Inspections (500) & FG Receipts...');
  await prisma.inspectionTemplate.create({
    data: {
      templateCode: 'QC-INCOMING-FABRIC',
      title: 'Incoming Raw Fabric Inspection Standard (4-Point System)',
      inspectionType: 'INCOMING_MATERIAL',
      criteria: {
        create: [
          { criterionName: 'GSM Verification', expectedStandard: 'Within +/- 5% of spec', isCritical: true, sortOrder: 1 },
          { criterionName: 'Width Consistency', expectedStandard: '58 inches minimum', isCritical: true, sortOrder: 2 },
          { criterionName: 'Shade & Lab Dip Match', expectedStandard: 'Delta E < 0.8', isCritical: true, sortOrder: 3 },
        ],
      },
    },
  });
  await prisma.inspectionTemplate.create({
    data: {
      templateCode: 'QC-FINAL-GARMENT',
      title: 'Final Finished Garment AQL 1.5 Inspection',
      inspectionType: 'FINAL_FINISHED_GOODS',
      criteria: {
        create: [
          { criterionName: 'Measurement Tolerances', expectedStandard: '+/- 0.5 cm across chest/length', isCritical: true, sortOrder: 1 },
          { criterionName: 'Stitch Tension & SPI', expectedStandard: '16-18 SPI without skipped stitches', isCritical: true, sortOrder: 2 },
          { criterionName: 'Button Attachment Strength', expectedStandard: 'Minimum 70N pull test', isCritical: false, sortOrder: 3 },
        ],
      },
    },
  });
  const templates = await prisma.inspectionTemplate.findMany();

  const qcData: any[] = [];
  let fgIndex = 0;
  let matIndex = 0;
  for (let i = 1; i <= 500; i++) {
    const t = templates[i % templates.length];
    const isPass = i % 25 !== 0;
    const isFinalFG = t.inspectionType === 'FINAL_FINISHED_GOODS';
    const batch = isFinalFG ? mfgBatches[fgIndex++ % mfgBatches.length] : null;
    const matBatch = !isFinalFG ? materialBatches[matIndex++ % materialBatches.length] : null;
    const qty = isFinalFG && batch ? (batch.status === 'COMPLETED' ? batch.completedQuantity : batch.inputQuantity) : rng.nextInt(20, 100);
    const approved = isPass ? qty : Math.max(0, qty - 4);
    const rejected = isPass ? 0 : 2;
    const rework = isPass ? 0 : 2;
    qcData.push({
      inspectionNumber: `QC-INSP-${String(i).padStart(5, '0')}`,
      templateId: t.id,
      inspectionType: t.inspectionType,
      manufacturingBatchId: isFinalFG && batch ? batch.id : null,
      materialBatchId: matBatch ? matBatch.id : null,
      inspectorWorkerId: workers[3].id,
      inspectedQuantity: qty,
      approvedQuantity: approved,
      rejectedQuantity: rejected,
      reworkQuantity: rework,
      result: isPass ? ('PASS' as const) : ('FAIL' as const),
      notes: isPass ? 'Conforms strictly to AQL standards.' : 'Defects identified: tension puckering and measurement deviation.',
      inspectedAt: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
    });
  }
  for (let i = 0; i < qcData.length; i += 200) {
    await prisma.qualityInspection.createMany({ data: qcData.slice(i, i + 200) });
  }
  const qualityInspections = await prisma.qualityInspection.findMany({ select: { id: true, inspectionNumber: true, manufacturingBatchId: true, approvedQuantity: true } });

  // Finished Goods Receipts for all completed batches
  const fgReceiptData: any[] = [];
  const completedBatches = mfgBatches.filter((b) => b.status === 'COMPLETED');
  for (let i = 0; i < completedBatches.length; i++) {
    const b = completedBatches[i];
    const qc = qualityInspections.find((q) => q.manufacturingBatchId === b.id);
    const approvedQty = qc ? Math.min(b.completedQuantity, qc.approvedQuantity) : b.completedQuantity;
    fgReceiptData.push({
      receiptNumber: `FGR-${String(i + 1).padStart(5, '0')}`,
      manufacturingBatchId: b.id,
      qualityInspectionId: qc ? qc.id : qualityInspections[0].id,
      approvedQuantity: approvedQty,
      warehouseId: warehouses[i % warehouses.length].id,
      receivedByWorkerId: workers[2].id,
      receivedAt: b.completedAt || new Date(),
    });
  }
  await prisma.finishedGoodsReceipt.createMany({ data: fgReceiptData });

  // 14. Wholesale Buyers (50) & Wholesale Orders (250)
  console.log('[14/20] Seeding Wholesale Buyers (50) & Wholesale Orders (250)...');
  const buyerData: any[] = [];
  for (let i = 1; i <= 50; i++) {
    const loc = INDIAN_CITIES[i % INDIAN_CITIES.length];
    buyerData.push({
      buyerCode: `WB-${String(i).padStart(3, '0')}`,
      businessName: `${rng.pickOne(LAST_NAMES)} Haberdashers & Clothiers ${i}`,
      gstin: `29AAACR${rng.nextInt(1000, 9999)}A1Z${i % 9}`,
      contactName: `${rng.pickOne(FIRST_NAMES)} ${rng.pickOne(LAST_NAMES)}`,
      email: `procurement.buyer${i}@clothiers-${loc.city.toLowerCase()}.in`,
      phone: `98${String(rng.nextInt(10000000, 99999999))}`,
      billingAddress: `Showroom ${rng.nextInt(1, 100)}, Commercial Street, ${loc.city}, ${loc.state}`,
      shippingAddress: `Central Receiving Dock, Warehouse ${rng.nextInt(1, 20)}, ${loc.city}, ${loc.state}`,
      buyerTier: (i % 3 === 0 ? 'TIER_3' : i % 2 === 0 ? 'TIER_2' : 'TIER_1') as any,
      creditLimitPaise: BigInt(50000000),
      status: 'ACTIVE' as const,
    });
  }
  await prisma.wholesaleBuyer.createMany({ data: buyerData });
  const buyers = await prisma.wholesaleBuyer.findMany();

  const wsOrderData: any[] = [];
  for (let i = 1; i <= 250; i++) {
    const b = buyers[i % buyers.length];
    const orderDate = rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE);
    const subtotal = BigInt(rng.nextInt(15000000, 85000000));
    const discount = BigInt(Math.floor(Number(subtotal) * 0.05));
    const tax = BigInt(Math.floor(Number(subtotal) * 0.12));
    wsOrderData.push({
      orderNumber: `WSO-${String(i).padStart(5, '0')}`,
      buyerId: b.id,
      orderStatus: (i === 1 ? 'CONFIRMED' : 'DELIVERED') as any, // Scenario 05: WSO-00001 confirmed
      paymentStatus: 'PAID' as const,
      fulfilmentStatus: (i === 1 ? 'UNFULFILLED' : 'FULFILLED') as any,
      subtotalPaise: subtotal,
      discountPaise: discount,
      taxPaise: tax,
      totalAmountPaise: subtotal - discount + tax,
      confirmedAt: orderDate,
      createdAt: orderDate,
    });
  }
  await prisma.wholesaleOrder.createMany({ data: wsOrderData });
  const wholesaleOrders = await prisma.wholesaleOrder.findMany({ select: { id: true, orderNumber: true, orderStatus: true } });

  const wsItemData: any[] = [];
  for (const wso of wholesaleOrders) {
    const itemCount = rng.nextInt(2, 4);
    for (let k = 0; k < itemCount; k++) {
      const v = rng.pickOne(variants);
      const qty = rng.nextInt(20, 60);
      const isPending = wso.orderStatus === 'CONFIRMED';
      wsItemData.push({
        orderId: wso.id,
        variantId: v.id,
        quantityOrdered: qty,
        quantityCommitted: isPending ? qty : 0,
        quantityFulfilled: isPending ? 0 : qty,
        quantityCancelled: 0,
        unitPricePaise: v.wholesalePricePaise,
        totalPaise: BigInt(qty * v.wholesalePricePaise),
      });
    }
  }
  for (let i = 0; i < wsItemData.length; i += 200) {
    await prisma.wholesaleOrderItem.createMany({ data: wsItemData.slice(i, i + 200) });
  }

  // 15. Coupons (20)
  console.log('[15/20] Seeding Coupons (20)...');
  const couponData: any[] = [];
  const couponCodes = [
    'RIVERRIDGE10', 'WELCOME15', 'FESTIVE20', 'BESPOKE25', 'HERITAGE10',
    'SAVILE500', 'OXFORD1000', 'LINEN15', 'AUTUMN20', 'WINTERTAILOR',
    'VIPFIRST', 'SUMMERLUXE', 'ROYALCLUB', 'ELEGANCE15', 'EXCLUSIVE20',
    'GIZA87', 'MAYFAIR10', 'REGENT20', 'CHELSEA15', 'SOVEREIGN'
  ];
  for (let i = 0; i < 20; i++) {
    const isPercent = i % 2 === 0;
    couponData.push({
      code: couponCodes[i],
      discountType: isPercent ? 'PERCENTAGE' : 'FIXED_AMOUNT',
      discountValue: isPercent ? (i % 3 === 0 ? 20 : 10) : 50000,
      minOrderValuePaise: 299900,
      maxDiscountPaise: isPercent ? 200000 : null,
      usageLimit: 1000,
      usageCount: rng.nextInt(15, 80),
      perCustomerLimit: 1,
      isActive: true,
      startsAt: SEED_CONFIG.START_DATE,
    });
  }
  await prisma.coupon.createMany({ data: couponData });

  // 16. Retail Orders (2,000) & Order Items (2,000)
  console.log('[16/20] Seeding Retail Orders (2,000) & Items...');
  const orderData: any[] = [];
  const paymentSimData: any[] = [];
  const orderItemData: any[] = [];
  const paymentMethods = ['CARD', 'UPI', 'COD'] as const;

  for (let i = 1; i <= 2000; i++) {
    const cust = customers[i % customers.length];
    const orderDate = rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE);
    const pMethod = paymentMethods[i % paymentMethods.length];

    const isScenario4 = i === 4; // COD Confirmed
    const isFailedScenario3 = i === 3; // Payment Failed / Cancelled

    let oStatus: any = 'DELIVERED';
    let pStatus: any = 'PAID';
    let fStatus: any = 'FULFILLED';

    if (isScenario4) {
      oStatus = 'CONFIRMED';
      pStatus = 'COD_PENDING';
      fStatus = 'UNFULFILLED';
    } else if (isFailedScenario3) {
      oStatus = 'CANCELLED';
      pStatus = 'FAILED';
      fStatus = 'UNFULFILLED';
    }

    const loc = INDIAN_CITIES[i % INDIAN_CITIES.length];
    const addrJson = {
      recipientName: `${cust.firstName} ${cust.lastName}`,
      phone: cust.phone,
      addressLine1: `Flat ${rng.nextInt(100, 900)}, Luxury Apartments`,
      city: loc.city,
      state: loc.state,
      postalCode: loc.pincodes[0],
      country: 'IN',
    };

    const itemVariant = variants[i % variants.length];
    const qty = rng.nextInt(1, 2);
    const itemSubtotal = itemVariant.retailPricePaise * qty;
    const itemDiscount = i % 5 === 0 ? Math.floor(itemSubtotal * 0.1) : 0;
    const itemTax = Math.floor((itemSubtotal - itemDiscount) * 0.12);
    const orderTotal = itemSubtotal - itemDiscount + itemTax;

    const orderId = `ord-${String(i).padStart(5, '0')}`;
    orderData.push({
      id: orderId,
      orderNumber: `ORD-${String(i).padStart(6, '0')}`,
      customerId: cust.id,
      orderStatus: oStatus,
      paymentStatus: pStatus,
      fulfilmentStatus: fStatus,
      currency: 'INR',
      subtotalPaise: itemSubtotal,
      discountPaise: itemDiscount,
      taxPaise: itemTax,
      shippingChargePaise: 0,
      totalAmountPaise: orderTotal,
      paymentMethod: pMethod,
      shippingAddressJson: addrJson,
      billingAddressJson: addrJson,
      confirmedAt: isFailedScenario3 ? null : orderDate,
      createdAt: orderDate,
    });

    paymentSimData.push({
      orderId,
      paymentMethod: pMethod,
      amountPaise: orderTotal,
      status: isFailedScenario3 ? 'FAILED' : 'SUCCESS',
      transactionReference: `TXN-${String(i).padStart(6, '0')}-${rng.nextInt(1000, 9999)}`,
      idempotencyKey: `IDEM-${String(i).padStart(6, '0')}`,
      failureReason: isFailedScenario3 ? 'Bank authorization declined - insufficient entropy' : null,
      initiatedAt: orderDate,
      completedAt: isFailedScenario3 ? null : orderDate,
    });

    orderItemData.push({
      id: `oi-${String(i).padStart(5, '0')}`,
      orderId,
      variantId: itemVariant.id,
      productName: `Luxury Men's Garment SKU ${itemVariant.sku}`,
      sku: itemVariant.sku,
      color: itemVariant.color,
      size: itemVariant.size,
      unitPricePaise: itemVariant.retailPricePaise,
      quantity: qty,
      discountAllocatedPaise: itemDiscount,
      taxAllocatedPaise: itemTax,
      totalAmountPaise: orderTotal,
      fulfilledQuantity: isFailedScenario3 || isScenario4 ? 0 : qty,
      cancelledQuantity: isFailedScenario3 ? qty : 0,
      createdAt: orderDate,
    });
  }

  for (let i = 0; i < orderData.length; i += 200) {
    await prisma.retailOrder.createMany({ data: orderData.slice(i, i + 200) });
  }
  for (let i = 0; i < paymentSimData.length; i += 200) {
    await prisma.paymentSimulation.createMany({ data: paymentSimData.slice(i, i + 200) });
  }
  for (let i = 0; i < orderItemData.length; i += 200) {
    await prisma.orderItem.createMany({ data: orderItemData.slice(i, i + 200) });
  }

  // 17. Purchase Orders (200), Invoices & Supplier Payments (DB-003)
  console.log('[17/20] Seeding Purchase Orders (200), Invoices & Payments...');
  const poData: any[] = [];
  const poItemData: any[] = [];
  const invoiceData: any[] = [];
  const supplierPayData: any[] = [];

  for (let i = 1; i <= 200; i++) {
    const s = suppliers[i % suppliers.length];
    const poDate = rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE);
    const isIssuedOnly = i === 8; // Scenario 08: PO 8 pending delivery
    const amount = BigInt(rng.nextInt(5000000, 35000000));
    const poId = `po-${String(i).padStart(5, '0')}`;

    poData.push({
      id: poId,
      poNumber: `PO-RM-${String(i).padStart(5, '0')}`,
      supplierId: s.id,
      createdByWorkerId: workers[2].id,
      approvedByWorkerId: workers[1].id,
      status: isIssuedOnly ? ('ISSUED' as const) : ('RECEIVED' as const),
      orderDate: poDate,
      expectedDeliveryDate: new Date(poDate.getTime() + 14 * 86400000),
      totalAmountPaise: amount,
      approvedAt: poDate,
      createdAt: poDate,
    });

    const mat = materials[i % materials.length];
    const qty = rng.nextInt(200, 500);
    poItemData.push({
      purchaseOrderId: poId,
      materialId: mat.id,
      orderedQuantity: qty,
      receivedQuantity: isIssuedOnly ? 0 : qty,
      acceptedQuantity: isIssuedOnly ? 0 : qty,
      rejectedQuantity: 0,
      unitCostPaise: mat.standardCostPaise,
      uom: mat.uom,
      lineTotalPaise: BigInt(qty * mat.standardCostPaise),
    });

    if (!isIssuedOnly) {
      const invId = `sinv-${String(i).padStart(5, '0')}`;
      const isPaid = i <= 175; // 175 paid, 24 pending payment
      invoiceData.push({
        id: invId,
        invoiceNumber: `SINV-${String(i).padStart(5, '0')}`,
        supplierId: s.id,
        purchaseOrderId: poId,
        invoiceDate: poDate,
        dueDate: new Date(poDate.getTime() + 30 * 86400000),
        totalAmountPaise: amount,
        paidAmountPaise: isPaid ? amount : BigInt(0),
        status: isPaid ? 'PAID' : 'PENDING',
        createdAt: poDate,
      });

      if (isPaid) {
        supplierPayData.push({
          paymentNumber: `SPAY-${String(i).padStart(5, '0')}`,
          invoiceId: invId,
          amountPaise: amount,
          paymentMethod: 'BANK_TRANSFER',
          transactionReference: `UTR-NEFT-${String(i).padStart(6, '0')}-${rng.nextInt(1000, 9999)}`,
          paymentDate: new Date(poDate.getTime() + 15 * 86400000),
          recordedByWorkerId: workers[2].id,
          createdAt: new Date(poDate.getTime() + 15 * 86400000),
        });
      }
    }
  }

  await prisma.purchaseOrder.createMany({ data: poData });
  for (let i = 0; i < poItemData.length; i += 200) {
    await prisma.purchaseOrderItem.createMany({ data: poItemData.slice(i, i + 200) });
  }
  await prisma.supplierInvoice.createMany({ data: invoiceData });
  await prisma.supplierPayment.createMany({ data: supplierPayData });

  // 18. Return Requests, Items, Receipts, Inspections, Exchanges & Refunds (DB-008)
  console.log('[18/20] Seeding Return & Exchange Lifecycle (150 Cases)...');
  const deliveredOrders = await prisma.retailOrder.findMany({
    where: { orderStatus: 'DELIVERED' },
    take: 150,
    include: { items: true },
  });

  const returnReqData: any[] = [];
  const returnItemData: any[] = [];
  const returnReceiptData: any[] = [];
  const returnInspectionData: any[] = [];
  const exchangeReqData: any[] = [];
  const refundData: any[] = [];

  for (let i = 0; i < deliveredOrders.length; i++) {
    const o = deliveredOrders[i];
    const item = o.items[0];
    const isExchange = i < 50; // 50 exchanges, 100 refunds
    const retId = `ret-${String(i + 1).padStart(4, '0')}`;
    const retItemId = `ret-item-${String(i + 1).padStart(4, '0')}`;
    const retReceiptId = `ret-rcpt-${String(i + 1).padStart(4, '0')}`;
    const retDate = new Date(o.createdAt.getTime() + 3 * 86400000);
    const receiptDate = new Date(o.createdAt.getTime() + 6 * 86400000);
    const inspDate = new Date(o.createdAt.getTime() + 7 * 86400000);

    returnReqData.push({
      id: retId,
      returnNumber: `RET-${String(i + 1).padStart(5, '0')}`,
      retailOrderId: o.id,
      customerId: o.customerId,
      status: 'APPROVED' as const,
      returnType: isExchange ? ('EXCHANGE' as const) : ('RETURN_FOR_REFUND' as const),
      reason: isExchange ? 'Size too small, requested size exchange.' : 'Color shade slightly varied from personal preference.',
      requestedAt: retDate,
      approvedAt: retDate,
      approvedByWorkerId: workers[2].id,
      createdAt: retDate,
    });

    returnItemData.push({
      id: retItemId,
      returnRequestId: retId,
      orderItemId: item.id,
      quantity: 1,
      reason: isExchange ? 'Size exchange requested' : 'Refund requested',
      conditionReported: 'UNWORN_WITH_TAGS',
      createdAt: retDate,
    });

    returnReceiptData.push({
      id: retReceiptId,
      receiptNumber: `RRCPT-${String(i + 1).padStart(5, '0')}`,
      returnRequestId: retId,
      warehouseId: warehouses[i % warehouses.length].id,
      receivedQuantity: 1,
      receivedDate: receiptDate,
      receivedByWorkerId: workers[2].id,
      quarantineStatus: 'INSPECTED',
    });

    const isRestock = isExchange || i < 120; // 50 exchanges + 70 refunds restocked, 30 scrapped
    returnInspectionData.push({
      returnReceiptId: retReceiptId,
      returnItemId: retItemId,
      inspectorWorkerId: workers[3].id,
      restockApprovedQuantity: isRestock ? 1 : 0,
      damagedQuantity: isRestock ? 0 : 1,
      scrapQuantity: isRestock ? 0 : 1,
      disposition: isRestock ? 'RESTOCK_SHARED' : 'SCRAP',
      inspectedAt: inspDate,
    });

    if (isExchange) {
      exchangeReqData.push({
        returnItemId: retItemId,
        replacementVariantId: variants[(i + 5) % variants.length].id,
        quantity: 1,
        priceDifferencePaise: 0,
        status: 'COMPLETED',
        createdAt: inspDate,
      });
    } else {
      refundData.push({
        refundNumber: `REF-${String(i + 1).padStart(5, '0')}`,
        retailOrderId: o.id,
        returnRequestId: retId,
        amountPaise: o.totalAmountPaise,
        refundMethod: 'ORIGINAL_PAYMENT',
        status: 'COMPLETED' as const,
        transactionReference: `REF-TXN-${String(i + 1).padStart(6, '0')}`,
        initiatedAt: inspDate,
        completedAt: inspDate,
      });
    }
  }

  await prisma.returnRequest.createMany({ data: returnReqData });
  await prisma.returnItem.createMany({ data: returnItemData });
  await prisma.returnReceipt.createMany({ data: returnReceiptData });
  await prisma.returnInspection.createMany({ data: returnInspectionData });
  await prisma.exchangeRequest.createMany({ data: exchangeReqData });
  await prisma.refundRecord.createMany({ data: refundData });

  // 19. Finished Goods Stock Positions & Historical Movements (DB-002)
  console.log('[19/20] Seeding Stock Positions (8,640) & Stock Ledger Movements...');
  const stockPosData: any[] = [];
  const stockMovementData: any[] = [];

  // Seed 5 active checkout reservations
  const stockReservationData: any[] = [];
  for (let r = 1; r <= 5; r++) {
    const v = variants[r + 10];
    const wh = warehouses[0];
    stockReservationData.push({
      reservationNumber: `RES-${String(r).padStart(5, '0')}`,
      variantId: v.id,
      warehouseId: wh.id,
      pool: 'ONLINE' as const,
      quantity: 1,
      status: 'PENDING' as const,
      expiresAt: new Date(Date.now() + 15 * 60000),
      createdAt: new Date(),
    });
  }
  await prisma.stockReservation.createMany({ data: stockReservationData });

  for (let vIdx = 0; vIdx < variants.length; vIdx++) {
    const v = variants[vIdx];
    for (let wIdx = 0; wIdx < warehouses.length; wIdx++) {
      const wh = warehouses[wIdx];
      const isContentionSku = vIdx === 1 && wh.code === 'WH-BLR-01'; // Scenario 02

      // Online pool
      const onlineDispatched = orderItemData
        .filter((oi) => oi.variantId === v.id && oi.fulfilledQuantity > 0 && (vIdx + wIdx) % 3 === 0)
        .reduce((sum, oi) => sum + oi.fulfilledQuantity, 0);
      const onlineCommitted = (vIdx === 3 && wh.code === 'WH-BLR-01') ? 1 : 0; // Scenario 04 COD committed
      const onlineReserved = (wIdx === 0 && vIdx >= 11 && vIdx <= 15) ? 1 : 0; // 5 active reservations
      const onlineOnHand = isContentionSku ? 1 : (onlineDispatched + rng.nextInt(15, 60));
      const onlineAvailable = onlineOnHand - onlineReserved - onlineCommitted;

      stockPosData.push({
        warehouseId: wh.id,
        variantId: v.id,
        pool: 'ONLINE' as const,
        saleableOnHand: onlineOnHand,
        reserved: onlineReserved,
        committed: onlineCommitted,
        available: onlineAvailable,
      });

      // Stock movements for Online
      stockMovementData.push({
        movementNumber: `SMOV-REC-ONL-${vIdx}-${wIdx}`,
        movementType: 'MANUFACTURING_RECEIPT' as const,
        destWarehouseId: wh.id,
        variantId: v.id,
        destPool: 'ONLINE' as const,
        quantity: onlineOnHand + onlineDispatched,
        reason: 'Initial production allocation and replenishment',
        createdAt: SEED_CONFIG.START_DATE,
      });
      if (onlineDispatched > 0) {
        stockMovementData.push({
          movementNumber: `SMOV-DIS-ONL-${vIdx}-${wIdx}`,
          movementType: 'DISPATCH' as const,
          sourceWarehouseId: wh.id,
          variantId: v.id,
          sourcePool: 'ONLINE' as const,
          quantity: onlineDispatched,
          reason: 'Retail customer orders dispatch',
          createdAt: SEED_CONFIG.REFERENCE_DATE,
        });
      }

      // Wholesale pool
      const wsDispatched = wsItemData
        .filter((wi) => wi.variantId === v.id && wi.quantityFulfilled > 0 && (vIdx + wIdx) % 3 === 1)
        .reduce((sum, wi) => sum + wi.quantityFulfilled, 0);
      const wsCommitted = (vIdx === 5 && wh.code === 'WH-BLR-01') ? 20 : 0; // Scenario 05 committed
      const wsOnHand = isContentionSku ? 0 : (wsDispatched + rng.nextInt(50, 150));
      const wsAvailable = wsOnHand - wsCommitted;

      stockPosData.push({
        warehouseId: wh.id,
        variantId: v.id,
        pool: 'WHOLESALE' as const,
        saleableOnHand: wsOnHand,
        reserved: 0,
        committed: wsCommitted,
        available: wsAvailable,
      });

      stockMovementData.push({
        movementNumber: `SMOV-REC-WSO-${vIdx}-${wIdx}`,
        movementType: 'MANUFACTURING_RECEIPT' as const,
        destWarehouseId: wh.id,
        variantId: v.id,
        destPool: 'WHOLESALE' as const,
        quantity: wsOnHand + wsDispatched,
        reason: 'Wholesale production allocation',
        createdAt: SEED_CONFIG.START_DATE,
      });
      if (wsDispatched > 0) {
        stockMovementData.push({
          movementNumber: `SMOV-DIS-WSO-${vIdx}-${wIdx}`,
          movementType: 'DISPATCH' as const,
          sourceWarehouseId: wh.id,
          variantId: v.id,
          sourcePool: 'WHOLESALE' as const,
          quantity: wsDispatched,
          reason: 'Commercial wholesale order dispatch',
          createdAt: SEED_CONFIG.REFERENCE_DATE,
        });
      }

      // Shared pool
      const sharedOnHand = isContentionSku ? 0 : rng.nextInt(20, 80);
      stockPosData.push({
        warehouseId: wh.id,
        variantId: v.id,
        pool: 'SHARED' as const,
        saleableOnHand: sharedOnHand,
        reserved: 0,
        committed: 0,
        available: sharedOnHand,
      });

      stockMovementData.push({
        movementNumber: `SMOV-REC-SHR-${vIdx}-${wIdx}`,
        movementType: 'MANUFACTURING_RECEIPT' as const,
        destWarehouseId: wh.id,
        variantId: v.id,
        destPool: 'SHARED' as const,
        quantity: sharedOnHand,
        reason: 'Shared buffer pool allocation',
        createdAt: SEED_CONFIG.START_DATE,
      });
    }
  }

  for (let i = 0; i < stockPosData.length; i += 500) {
    await prisma.stockPosition.createMany({ data: stockPosData.slice(i, i + 500) });
  }
  for (let i = 0; i < stockMovementData.length; i += 500) {
    await prisma.stockMovement.createMany({ data: stockMovementData.slice(i, i + 500) });
  }

  // 20. Financial Transactions, Alerts & Audit Logs
  console.log('[20/20] Seeding Financial Transactions & Audit Logs...');
  const finData: any[] = [];
  for (let i = 1; i <= 200; i++) {
    finData.push({
      transactionNumber: `FIN-${String(i).padStart(5, '0')}`,
      transactionType: i % 2 === 0 ? ('RETAIL_SALE' as const) : ('SUPPLIER_PAYMENT' as const),
      amountPaise: BigInt(rng.nextInt(500000, 25000000)),
      currency: 'INR',
      direction: i % 2 === 0 ? ('CREDIT' as const) : ('DEBIT' as const),
      referenceType: i % 2 === 0 ? 'RETAIL_ORDER' : 'PURCHASE_ORDER',
      referenceId: `REF-${rng.nextInt(1000, 9999)}`,
      description: i % 2 === 0 ? 'Customer order revenue settlement' : 'Material invoice disbursement',
      transactionDate: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
    });
  }
  await prisma.financialTransaction.createMany({ data: finData });

  const auditData: any[] = [];
  for (let i = 1; i <= 200; i++) {
    auditData.push({
      actorType: i % 3 === 0 ? ('WORKER' as const) : ('CUSTOMER' as const),
      actorId: i % 3 === 0 ? workers[i % workers.length].id : customers[i % customers.length].id,
      action: i % 2 === 0 ? 'STOCK_ALLOCATION_UPDATED' : 'CHECKOUT_RESERVATION_CREATED',
      resourceType: 'INVENTORY_CORE',
      resourceId: `RES-${rng.nextInt(100, 999)}`,
      detailsJson: { simulated: true, eventCode: `EVT-${i}` },
      timestamp: rng.nextDate(SEED_CONFIG.START_DATE, SEED_CONFIG.REFERENCE_DATE),
    });
  }
  await prisma.auditLog.createMany({ data: auditData });

  // 21. Phase 04 Catalogue Enrichment: Size Guides, Collection Products, Product Media
  console.log('[21/21] Seeding Phase 04 Catalogue Enrichment (Size Guides, Collections, Media)...');
  const allCategories = await prisma.category.findMany();
  const allProducts = await prisma.product.findMany({
    include: { category: true },
    orderBy: { createdAt: 'asc' },
  });
  const allCollections = await prisma.collection.findMany();

  // Size Guides
  const shirtCat = allCategories.find((c) => c.slug === 'shirts');
  const trouserCat = allCategories.find((c) => c.slug === 'trousers');
  const tshirtCat = allCategories.find((c) => c.slug === 't-shirts');

  if (shirtCat) {
    await prisma.sizeGuide.create({
      data: {
        categoryId: shirtCat.id,
        name: 'Shirts & Tailoring Size Guide',
        unit: 'INCHES',
        measurementsJson: [
          { size: '38 (S)', collar: 15.0, chest: 39.5, waist: 36.0, sleeve: 34.0, length: 30.0 },
          { size: '39 (M)', collar: 15.5, chest: 41.5, waist: 38.0, sleeve: 34.5, length: 30.5 },
          { size: '40 (M-L)', collar: 16.0, chest: 43.5, waist: 40.0, sleeve: 35.0, length: 31.0 },
          { size: '42 (L)', collar: 16.5, chest: 45.5, waist: 42.0, sleeve: 35.5, length: 31.5 },
          { size: '44 (XL)', collar: 17.5, chest: 48.5, waist: 45.0, sleeve: 36.0, length: 32.0 },
        ],
      },
    });
  }

  if (trouserCat) {
    await prisma.sizeGuide.create({
      data: {
        categoryId: trouserCat.id,
        name: 'Trousers Tailoring Size Guide',
        unit: 'INCHES',
        measurementsJson: [
          { size: '30', waist: 30.5, hip: 38.0, rise: 10.5, inseam: 32.0, thigh: 24.0, hem: 14.5 },
          { size: '32', waist: 32.5, hip: 40.0, rise: 11.0, inseam: 32.0, thigh: 25.0, hem: 15.0 },
          { size: '34', waist: 34.5, hip: 42.0, rise: 11.5, inseam: 32.5, thigh: 26.0, hem: 15.5 },
          { size: '36', waist: 36.5, hip: 44.0, rise: 12.0, inseam: 33.0, thigh: 27.0, hem: 16.0 },
          { size: '38', waist: 38.5, hip: 46.0, rise: 12.5, inseam: 33.0, thigh: 28.0, hem: 16.5 },
        ],
      },
    });
  }

  if (tshirtCat) {
    await prisma.sizeGuide.create({
      data: {
        categoryId: tshirtCat.id,
        name: 'T-Shirts & Polos Size Guide',
        unit: 'INCHES',
        measurementsJson: [
          { size: 'S', chest: 38.0, shoulder: 17.0, length: 27.5, sleeve: 8.5 },
          { size: 'M', chest: 40.5, shoulder: 17.75, length: 28.5, sleeve: 9.0 },
          { size: 'L', chest: 43.0, shoulder: 18.5, length: 29.5, sleeve: 9.5 },
          { size: 'XL', chest: 46.0, shoulder: 19.5, length: 30.5, sleeve: 10.0 },
          { size: 'XXL', chest: 49.0, shoulder: 20.5, length: 31.5, sleeve: 10.5 },
        ],
      },
    });
  }

  // Collection Products
  const colMap = new Map(allCollections.map((c) => [c.slug, c.id]));
  const cpData: any[] = [];
  const shs = allProducts.filter((p) => p.category.slug === 'shirts');
  const trs = allProducts.filter((p) => p.category.slug === 'trousers');
  const tss = allProducts.filter((p) => p.category.slug === 't-shirts');

  const stJamesId = colMap.get('st-james-classics');
  if (stJamesId) {
    [...shs.slice(0, 6), ...trs.slice(0, 6), ...tss.slice(0, 6)].forEach((p, idx) => {
      cpData.push({ collectionId: stJamesId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const savileId = colMap.get('savile-formals');
  if (savileId) {
    [...shs.slice(0, 8), ...trs.slice(0, 8)].forEach((p, idx) => {
      cpData.push({ collectionId: savileId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const sovereignId = colMap.get('sovereign');
  if (sovereignId) {
    [...shs.slice(6, 12), ...trs.slice(6, 12)].forEach((p, idx) => {
      cpData.push({ collectionId: sovereignId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const rivieraId = colMap.get('riviera-linen');
  if (rivieraId) {
    [...shs.slice(12, 17), ...trs.slice(12, 17), ...tss.slice(0, 5)].forEach((p, idx) => {
      cpData.push({ collectionId: rivieraId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const regentId = colMap.get('regent-leisure');
  if (regentId) {
    [...tss.slice(0, 12), ...trs.slice(15, 20)].forEach((p, idx) => {
      cpData.push({ collectionId: regentId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const belgraveId = colMap.get('belgrave-monochrome');
  if (belgraveId) {
    [...shs.slice(3, 8), ...trs.slice(3, 8), ...tss.slice(3, 8)].forEach((p, idx) => {
      cpData.push({ collectionId: belgraveId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const mayfairId = colMap.get('mayfair-autumn');
  if (mayfairId) {
    [...shs.slice(8, 14), ...trs.slice(8, 14)].forEach((p, idx) => {
      cpData.push({ collectionId: mayfairId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const deccanId = colMap.get('deccan-silks');
  if (deccanId) {
    [...shs.slice(14, 20), ...trs.slice(14, 20)].forEach((p, idx) => {
      cpData.push({ collectionId: deccanId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const kashmirId = colMap.get('kashmir-luxe');
  if (kashmirId) {
    [...shs.slice(5, 11), ...trs.slice(5, 11)].forEach((p, idx) => {
      cpData.push({ collectionId: kashmirId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const imperialId = colMap.get('imperial-ceremonial');
  if (imperialId) {
    [...shs.slice(16, 20), ...trs.slice(16, 20)].forEach((p, idx) => {
      cpData.push({ collectionId: imperialId, productId: p.id, sortOrder: idx + 1 });
    });
  }

  const uniqueCPMap = new Map();
  for (const item of cpData) {
    const key = `${item.collectionId}-${item.productId}`;
    if (!uniqueCPMap.has(key)) {
      uniqueCPMap.set(key, item);
    }
  }

  await prisma.collectionProduct.createMany({
    data: Array.from(uniqueCPMap.values()),
  });

  // Product Media
  const mData: any[] = [];
  const sImgs = [
    { primary: '/images/prod-oxford-shirt.jpg', secondary: '/images/cat-shirts.jpg' },
    { primary: '/images/cat-shirts.jpg', secondary: '/images/prod-oxford-shirt.jpg' },
  ];
  const trImgs = [
    { primary: '/images/prod-pleat-trouser.jpg', secondary: '/images/cat-trousers.jpg' },
    { primary: '/images/cat-trousers.jpg', secondary: '/images/prod-pleat-trouser.jpg' },
  ];
  const tsImgs = [
    { primary: '/images/prod-heavyweight-tee.jpg', secondary: '/images/cat-tshirts.jpg' },
    { primary: '/images/prod-riviera-polo.jpg', secondary: '/images/cat-tshirts.jpg' },
    { primary: '/images/cat-tshirts.jpg', secondary: '/images/prod-heavyweight-tee.jpg' },
  ];

  for (let i = 0; i < allProducts.length; i++) {
    const prod = allProducts[i];
    let pair = prod.category.slug === 'shirts'
      ? sImgs[i % sImgs.length]
      : prod.category.slug === 'trousers'
      ? trImgs[i % trImgs.length]
      : tsImgs[i % tsImgs.length];

    mData.push({
      productId: prod.id,
      url: pair.primary,
      altText: `${prod.name} in handcrafted quiet luxury menswear fabric`,
      mediaType: 'IMAGE',
      sortOrder: 0,
      isPrimary: true,
    });
    mData.push({
      productId: prod.id,
      url: pair.secondary,
      altText: `${prod.name} fabric and tailoring craftsmanship detail`,
      mediaType: 'IMAGE',
      sortOrder: 1,
      isPrimary: false,
    });
  }

  await prisma.productMedia.createMany({ data: mData });

  // Phase 09 Canonical Colour & Size Attributes + Merchandising Config
  await prisma.productColorAttribute.createMany({
    data: COLOR_PALETTE.map((c, idx) => ({
      code: c.code,
      name: c.name,
      hexCode: c.hex,
      sortOrder: idx + 1,
      isActive: true,
    })),
    skipDuplicates: true,
  });

  const sizeSeedRows: any[] = [];
  if (shirtCat) {
    SHIRT_SIZES.forEach((sz, idx) =>
      sizeSeedRows.push({ code: sz, displayLabel: sz, categoryId: shirtCat.id, sortOrder: idx + 1, isActive: true })
    );
  }
  if (trouserCat) {
    TROUSER_SIZES.forEach((sz, idx) =>
      sizeSeedRows.push({ code: sz, displayLabel: `${sz} in`, categoryId: trouserCat.id, sortOrder: idx + 1, isActive: true })
    );
  }
  if (tshirtCat) {
    TSHIRT_SIZES.forEach((sz, idx) =>
      sizeSeedRows.push({ code: sz, displayLabel: sz, categoryId: tshirtCat.id, sortOrder: idx + 1, isActive: true })
    );
  }
  if (sizeSeedRows.length > 0) {
    await prisma.productSizeAttribute.createMany({ data: sizeSeedRows, skipDuplicates: true });
  }

  await prisma.merchandisingConfig.upsert({
    where: { key: 'HOMEPAGE_PRIMARY' },
    update: {},
    create: {
      key: 'HOMEPAGE_PRIMARY',
      heroEyebrow: 'Direct From Atelier',
      heroTitle: 'Refined Menswear for Everyday Distinction',
      heroSubtitle: 'Timeless pieces, thoughtfully made. Engineered from raw natural fibres in our dedicated manufacturing workshop.',
      heroCtaLabel: 'Shop New In',
      heroCtaHref: '/new-in',
      campaignBannerTitle: 'Autumn Tailoring & Egyptian Giza 87 Collection',
      campaignBannerSubtitle: 'Engineered in-house across 6 precision garment stages.',
      campaignBannerActive: false,
    },
  });

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`=================================================================`);
  console.log(`  Seed Generation Completed Successfully in ${duration}s!`);
  console.log(`=================================================================`);
}

main()
  .catch((e) => {
    console.error('Seed Generation Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
