export interface NavItem {
  id: string;
  label: string;
  iconName: string;
  href: string;
  section: 'WORKSPACE' | 'COMMERCE' | 'SUPPLY_CHAIN' | 'MANUFACTURING' | 'INTELLIGENCE' | 'ADMINISTRATION';
  requiredPermission: string;
  implementedPhase: number;
  isAvailable: boolean;
  badge?: string;
}

export const CANONICAL_NAVIGATION: NavItem[] = [
  // 1. Workspace
  {
    id: 'overview',
    label: 'Overview',
    iconName: 'LayoutGrid',
    href: '/',
    section: 'WORKSPACE',
    requiredPermission: 'DASHBOARD_VIEW',
    implementedPhase: 8,
    isAvailable: true,
  },
  {
    id: 'alerts',
    label: 'Operational Alerts',
    iconName: 'Bell',
    href: '/alerts',
    section: 'WORKSPACE',
    requiredPermission: 'DASHBOARD_VIEW',
    implementedPhase: 8,
    isAvailable: true,
  },

  // 2. Commerce
  {
    id: 'products',
    label: 'Products & Catalog',
    iconName: 'Shirt',
    href: '/products',
    section: 'COMMERCE',
    requiredPermission: 'CATALOG_READ',
    implementedPhase: 9,
    isAvailable: true,
  },
  {
    id: 'categories',
    label: 'Categories',
    iconName: 'FolderTree',
    href: '/categories',
    section: 'COMMERCE',
    requiredPermission: 'CATALOG_READ',
    implementedPhase: 9,
    isAvailable: true,
  },
  {
    id: 'collections',
    label: 'Collections',
    iconName: 'Layers',
    href: '/collections',
    section: 'COMMERCE',
    requiredPermission: 'CATALOG_READ',
    implementedPhase: 9,
    isAvailable: true,
  },
  {
    id: 'merchandising',
    label: 'Merchandising',
    iconName: 'Sparkles',
    href: '/merchandising',
    section: 'COMMERCE',
    requiredPermission: 'CATALOG_READ',
    implementedPhase: 9,
    isAvailable: true,
  },
  {
    id: 'coupons',
    label: 'Coupons & Promos',
    iconName: 'Tag',
    href: '/coupons',
    section: 'COMMERCE',
    requiredPermission: 'CATALOG_READ',
    implementedPhase: 9,
    isAvailable: true,
  },
  {
    id: 'orders',
    label: 'Retail Orders',
    iconName: 'ShoppingBag',
    href: '/orders',
    section: 'COMMERCE',
    requiredPermission: 'ORDERS_READ',
    implementedPhase: 11,
    isAvailable: true,
  },
  {
    id: 'wholesale',
    label: 'Wholesale B2B',
    iconName: 'Building2',
    href: '/wholesale',
    section: 'COMMERCE',
    requiredPermission: 'WHOLESALE_READ',
    implementedPhase: 11,
    isAvailable: true,
  },
  {
    id: 'customers',
    label: 'Customers',
    iconName: 'Users',
    href: '/customers',
    section: 'COMMERCE',
    requiredPermission: 'ORDERS_READ',
    implementedPhase: 11,
    isAvailable: false,
  },

  // 3. Inventory & Supply Chain
  {
    id: 'inventory',
    label: '3-Pool Inventory',
    iconName: 'Package',
    href: '/inventory',
    section: 'SUPPLY_CHAIN',
    requiredPermission: 'INVENTORY_READ',
    implementedPhase: 10,
    isAvailable: true,
  },
  {
    id: 'procurement',
    label: 'Procurement',
    iconName: 'ShoppingCart',
    href: '/procurement',
    section: 'SUPPLY_CHAIN',
    requiredPermission: 'PROCUREMENT_READ',
    implementedPhase: 12,
    isAvailable: true,
  },
  {
    id: 'raw-materials',
    label: 'Raw Materials',
    iconName: 'Layers',
    href: '/raw-materials',
    section: 'SUPPLY_CHAIN',
    requiredPermission: 'INVENTORY_READ',
    implementedPhase: 12,
    isAvailable: true,
  },
  {
    id: 'logistics',
    label: 'Logistics & Returns',
    iconName: 'Truck',
    href: '/logistics',
    section: 'SUPPLY_CHAIN',
    requiredPermission: 'ORDERS_READ',
    implementedPhase: 11,
    isAvailable: true,
  },

  // 4. Manufacturing
  {
    id: 'engineering',
    label: 'Engineering & BOM',
    iconName: 'Layers',
    href: '/engineering',
    section: 'MANUFACTURING',
    requiredPermission: 'ENGINEERING_READ',
    implementedPhase: 13,
    isAvailable: true,
  },
  {
    id: 'planning',
    label: 'Production Planning',
    iconName: 'BarChart3',
    href: '/planning',
    section: 'MANUFACTURING',
    requiredPermission: 'PLANNING_READ',
    implementedPhase: 14,
    isAvailable: true,
  },
  {
    id: 'manufacturing',
    label: 'Manufacturing MES',
    iconName: 'Factory',
    href: '/manufacturing',
    section: 'MANUFACTURING',
    requiredPermission: 'MANUFACTURING_READ',
    implementedPhase: 15,
    isAvailable: true,
  },
  {
    id: 'quality',
    label: 'Quality Control',
    iconName: 'ShieldCheck',
    href: '/quality',
    section: 'MANUFACTURING',
    requiredPermission: 'QUALITY_READ',
    implementedPhase: 15,
    isAvailable: true,
  },

  // 5. Intelligence
  {
    id: 'finance',
    label: 'Finance & Accounting',
    iconName: 'FileSpreadsheet',
    href: '/finance',
    section: 'INTELLIGENCE',
    requiredPermission: 'FINANCE_READ',
    implementedPhase: 16,
    isAvailable: true,
  },
  {
    id: 'analytics',
    label: 'Analytics & BI',
    iconName: 'BarChart3',
    href: '/analytics',
    section: 'INTELLIGENCE',
    requiredPermission: 'ANALYTICS_READ',
    implementedPhase: 16,
    isAvailable: true,
  },
  {
    id: 'reports',
    label: 'Financial Reports',
    iconName: 'FileSpreadsheet',
    href: '/reports',
    section: 'INTELLIGENCE',
    requiredPermission: 'FINANCE_READ',
    implementedPhase: 16,
    isAvailable: true,
  },

  // 6. Administration
  {
    id: 'admin-workers',
    label: 'Worker Directory',
    iconName: 'Users',
    href: '/admin/workers',
    section: 'ADMINISTRATION',
    requiredPermission: 'WORKERS_MANAGE',
    implementedPhase: 5,
    isAvailable: true,
  },
  {
    id: 'admin-roles',
    label: 'Roles & RBAC',
    iconName: 'Settings2',
    href: '/admin/roles',
    section: 'ADMINISTRATION',
    requiredPermission: 'ROLES_MANAGE',
    implementedPhase: 5,
    isAvailable: true,
  },
  {
    id: 'admin-audit',
    label: 'Security & Audit Logs',
    iconName: 'ShieldCheck',
    href: '/admin/audit',
    section: 'ADMINISTRATION',
    requiredPermission: 'AUDIT_READ',
    implementedPhase: 17,
    isAvailable: true,
  },
  {
    id: 'settings',
    label: 'Workspace Settings',
    iconName: 'Sliders',
    href: '/settings',
    section: 'ADMINISTRATION',
    requiredPermission: 'SYSTEM_ADMIN',
    implementedPhase: 8,
    isAvailable: true,
  },
];

export function getPermittedNav(
  workerRoles: Array<{ name: string }>,
  workerPermissions: string[]
): NavItem[] {
  const isOwner = workerRoles.some((r) => r.name === 'OWNER');
  if (isOwner) return CANONICAL_NAVIGATION;

  return CANONICAL_NAVIGATION.filter((item) => {
    // If worker has the specific permission or is an owner
    return workerPermissions.includes(item.requiredPermission);
  });
}
