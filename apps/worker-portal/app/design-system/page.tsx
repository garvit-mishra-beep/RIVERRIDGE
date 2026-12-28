'use client';

import React, { useState } from 'react';
import {
  Badge,
  KPICard,
  WorkerSidebar,
  WorkerHeader,
  DataTable,
  TableToolbar,
  ColumnDef,
  SalesBarChart,
  InventoryDonutChart,
  ProductionBatchCard,
  ProductionStageIndicator,
  InventoryPoolBadge,
  StockAllocationBar,
  FabricRollSummary,
  QualityResultBadge,
  WorkOrderStatus,
  StockIndicator,
  Alert,
} from '@riverridge/design-system';
import {
  LayoutDashboard,
  Shirt,
  Boxes,
  ShoppingCart,
  Factory,
  Truck,
  ShieldCheck,
  CreditCard,
  Settings,
  DollarSign,
  TrendingUp,
  Package,
} from 'lucide-react';

interface OrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  channel: 'ONLINE' | 'WHOLESALE';
  amountPaise: number;
  status: 'PAID' | 'COD_PENDING' | 'CANCELLED';
  date: string;
}

export default function WorkerDesignSystemPage() {
  const [activeNav, setActiveNav] = useState('dashboard');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>(['ord-1']);
  const [searchFilter, setSearchFilter] = useState('');
  const [sortKey, setSortKey] = useState('orderNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const navSections = [
    {
      title: 'COMMERCIAL',
      items: [
        { id: 'dashboard', label: 'Overview Dashboard', icon: <LayoutDashboard size={14} /> },
        { id: 'catalog', label: 'Catalog & SKUs', icon: <Shirt size={14} />, badge: 960 },
        { id: 'inventory', label: 'Multi-Hub Inventory', icon: <Boxes size={14} /> },
        { id: 'orders', label: 'Retail & Wholesale Orders', icon: <ShoppingCart size={14} />, badge: 24 },
      ],
    },
    {
      title: 'OPERATIONS & MES',
      items: [
        { id: 'factory', label: 'Shopfloor MES', icon: <Factory size={14} />, badge: 15 },
        { id: 'logistics', label: 'Logistics & Dispatch', icon: <Truck size={14} /> },
        { id: 'quality', label: 'Quality Assurance', icon: <ShieldCheck size={14} /> },
        { id: 'finance', label: 'Settlement & Ledgers', icon: <CreditCard size={14} /> },
        { id: 'settings', label: 'Hub Settings', icon: <Settings size={14} /> },
      ],
    },
  ];

  const salesData = [
    { label: 'JUN 26', value: 168000000 },
    { label: 'JUL 26', value: 195000000 },
    { label: 'AUG 26', value: 212000000 },
    { label: 'SEP 26', value: 248000000 },
    { label: 'OCT 26', value: 285000000 },
    { label: 'NOV 26', value: 482500000 },
  ];

  const inventorySegments = [
    { label: 'Wholesale B2B Buffer', value: 38400, color: '#4C1D95' },
    { label: 'Online Storefront Dedicated', value: 48000, color: '#7A1C30' },
    { label: 'Shared Fulfillment Pool', value: 9600, color: '#0F766E' },
  ];

  const sampleOrders: OrderRow[] = [
    { id: 'ord-1', orderNumber: 'ORD-002000', customerName: 'Arjun Sharma', channel: 'ONLINE', amountPaise: 748000, status: 'PAID', date: '28 Nov 2026' },
    { id: 'ord-2', orderNumber: 'WSO-000250', customerName: 'Heritage Menswear Ltd', channel: 'WHOLESALE', amountPaise: 14200000, status: 'PAID', date: '28 Nov 2026' },
    { id: 'ord-3', orderNumber: 'ORD-001999', customerName: 'Devika Rao', channel: 'ONLINE', amountPaise: 399000, status: 'COD_PENDING', date: '27 Nov 2026' },
    { id: 'ord-4', orderNumber: 'ORD-001998', customerName: 'Karan Mehra', channel: 'ONLINE', amountPaise: 489000, status: 'PAID', date: '27 Nov 2026' },
    { id: 'ord-5', orderNumber: 'ORD-001997', customerName: 'Pooja Iyer', channel: 'ONLINE', amountPaise: 349000, status: 'CANCELLED', date: '26 Nov 2026' },
  ];

  const orderColumns: ColumnDef<OrderRow>[] = [
    {
      key: 'orderNumber',
      header: 'Order Reference',
      sortable: true,
      render: (r) => <span className="font-mono font-bold text-[#7A1C30]">{r.orderNumber}</span>,
    },
    {
      key: 'customerName',
      header: 'Customer / B2B Buyer',
      render: (r) => <span className="font-medium text-[#0F172A]">{r.customerName}</span>,
    },
    {
      key: 'channel',
      header: 'Sales Channel',
      render: (r) => r.channel === 'ONLINE' ? <Badge variant="pool-online" size="sm">Online</Badge> : <Badge variant="pool-wholesale" size="sm">Wholesale</Badge>,
    },
    {
      key: 'amountPaise',
      header: 'Total Value',
      align: 'right',
      sortable: true,
      render: (r) => <span className="font-semibold text-[#0F172A] tnum">₹{(r.amountPaise / 100).toLocaleString('en-IN')}</span>,
    },
    {
      key: 'status',
      header: 'Payment Status',
      align: 'center',
      render: (r) => {
        if (r.status === 'PAID') return <Badge variant="success" size="sm" dot>Paid</Badge>;
        if (r.status === 'COD_PENDING') return <Badge variant="warning" size="sm" dot>COD Pending</Badge>;
        return <Badge variant="error" size="sm">Cancelled</Badge>;
      },
    },
    {
      key: 'date',
      header: 'Timestamp',
      render: (r) => <span className="text-[#64748B] text-xs">{r.date}</span>,
    },
  ];

  const handleSelectRow = (id: string) => {
    setSelectedOrderIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSelectAll = (checked: boolean) => {
    setSelectedOrderIds(checked ? sampleOrders.map(o => o.id) : []);
  };

  return (
    <div className="flex bg-[#F8FAFC] text-[#0F172A] font-sans min-h-screen overflow-x-hidden w-full">
      {/* 1. Worker Sidebar (Desktop only for compact mobile testing) */}
      <WorkerSidebar
        className="hidden md:flex shrink-0"
        sections={navSections}
        activeItemId={activeNav}
        onSelect={setActiveNav}
        workerName="Meera Patel"
        workerRole="Production Lead"
      />

      {/* 2. Main Operational Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <WorkerHeader
          greeting="Good afternoon, Meera"
          facilityName="Central Bangalore Manufacturing & Fulfillment Hub"
        />

        <main className="p-6 flex flex-col gap-6 max-w-7xl">
          {/* Informational Alert */}
          <Alert variant="info" title="Operational Mode Active: Phase 03 Design System Foundation">
            All visual widgets are rendered using verified component fixtures. Live business mutator APIs remain strictly locked until their respective implementation phases.
          </Alert>

          {/* 3. 4-Column KPI Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard
              title="Total Revenue (Nov 2026)"
              value="₹4,82,500"
              trend={{ value: "+12.4%", isPositive: true, label: "vs last week" }}
              icon={<DollarSign size={16} />}
            />
            <KPICard
              title="Order Volume"
              value="342"
              trend={{ value: "+8 orders", isPositive: true, label: "vs yesterday" }}
              icon={<TrendingUp size={16} />}
            />
            <KPICard
              title="Available Finished Stock"
              value="12,480 units"
              trend={{ value: "98.4%", isNeutral: true, label: "allocation health" }}
              icon={<Package size={16} />}
            />
            <KPICard
              title="Active Production"
              value="8 Batches"
              trend={{ value: "2 due today", isPositive: false, label: "on schedule" }}
              icon={<Factory size={16} />}
            />
          </div>

          {/* 4. Charts & In-Production Highlight Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <SalesBarChart
                data={salesData}
                title="SALES PERFORMANCE (6-MONTH VIEW)"
                description="Consolidated direct-to-consumer and wholesale historical billing"
                height={220}
              />
            </div>

            <div className="lg:col-span-5">
              <ProductionBatchCard
                batchNumber="BATCH B-1042"
                collectionName="Autumn / Winter 2026 Tailored Series"
                productName="Classic Oxford Button-Down (Ecru & Sky)"
                completedUnits={864}
                totalUnits={1200}
                dueDate="24 Nov 2026"
                currentStage="SEWING (Line 3)"
                status="IN_PROGRESS"
              />
            </div>
          </div>

          {/* 5. Dense Operational Data Table */}
          <div className="bg-white p-5 border border-[#CBD5E1] rounded-[4px] shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <div>
                <h3 className="text-xs uppercase font-semibold text-[#64748B] tracking-wider">
                  RECENT COMMERCIAL DISPATCHES & ORDERS
                </h3>
                <span className="text-xs text-[#94A3B8]">
                  Verified ledger transactions across retail and wholesale channels
                </span>
              </div>
              <div className="flex gap-2">
                <StockIndicator available={12480} />
              </div>
            </div>

            <TableToolbar
              searchValue={searchFilter}
              onSearchChange={setSearchFilter}
              searchPlaceholder="Filter by order # or customer..."
              onExport={() => alert('Phase 03 Component Demo: Export CSV functionality.')}
              onRefresh={() => alert('Phase 03 Component Demo: Refreshing data table.')}
            />

            <DataTable
              columns={orderColumns}
              data={sampleOrders}
              keyExtractor={(r) => r.id}
              selectedIds={selectedOrderIds}
              onSelectRow={handleSelectRow}
              onSelectAll={handleSelectAll}
              sortKey={sortKey}
              sortDirection={sortDir}
              onSort={(k) => {
                if (sortKey === k) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
                else { setSortKey(k); setSortDir('asc'); }
              }}
            />
          </div>

          {/* 6. Manufacturing MES & Inventory Pipeline Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white p-5 border border-[#CBD5E1] rounded-[4px] shadow-sm flex flex-col gap-4">
              <h3 className="text-xs uppercase font-semibold text-[#64748B] tracking-wider">
                6-STAGE MES SHOPFLOOR PIPELINE
              </h3>
              <ProductionStageIndicator
                currentStage="SEWING"
                completedStages={['CUTTING']}
              />

              <div className="flex gap-2 items-center text-xs mt-2">
                <span className="text-[#64748B]">Work Order Status:</span>
                <WorkOrderStatus status="IN_PROGRESS" />
                <span className="text-[#64748B] ml-4">Quality Result:</span>
                <QualityResultBadge result="APPROVED" />
              </div>
            </div>

            <div className="lg:col-span-6">
              <InventoryDonutChart
                segments={inventorySegments}
                title="INVENTORY POOL ALLOCATION"
                centerLabel="TOTAL AVAILABLE"
                centerValue="96,000"
              />
            </div>
          </div>

          {/* 7. Stock Allocation & Raw Material Rolls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white p-5 border border-[#CBD5E1] rounded-[4px] shadow-sm flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <h3 className="text-xs uppercase font-semibold text-[#64748B] tracking-wider">
                  STOCK ALLOCATION BAR (ZERO DOUBLE-COUNTING)
                </h3>
                <div className="flex gap-1.5">
                  <InventoryPoolBadge pool="ONLINE" />
                  <InventoryPoolBadge pool="WHOLESALE" />
                  <InventoryPoolBadge pool="SHARED" />
                </div>
              </div>
              <StockAllocationBar
                onlineUnits={48000}
                wholesaleUnits={38400}
                sharedUnits={9600}
              />
            </div>

            <div className="lg:col-span-5">
              <FabricRollSummary
                batchNumber="MAT-BATCH-0042"
                materialName="Egyptian Giza 87 Shirting Cotton (120/2)"
                rollCount={8}
                totalMeters={800}
                shadeLot="LOT-ECR-04"
                supplierName="Vardhman Luxury Textiles"
                inspectionGrade="GRADE_A"
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
