'use client';

import React, { useState } from 'react';
import {
  Button,
  IconButton,
  Input,
  Textarea,
  Select,
  Checkbox,
  Switch,
  Separator,
  Tooltip,
  Dialog,
  Sheet,
  Tabs,
  Accordion,
  ProductCard,
  ProductGrid,
  ColourSwatch,
  SizeSelector,
  BagItem,
  OrderSummary,
  EditorialBanner,
  CategoryStrip,
  CampaignAnnotation,
  CraftsmanshipBanner,
  Alert,
} from '@riverridge/design-system';
import { Heart } from 'lucide-react';

export default function StorefrontDesignSystemPage() {
  const [activeTab, setActiveTab] = useState('foundations');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState('c1');
  const [selectedSize, setSelectedSize] = useState('s2');
  const [bagQty, setBagQty] = useState(1);
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({ 'p1': true });

  const toggleWishlist = (id: string) => {
    setWishlist(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const colors = [
    { id: 'c1', name: 'Raw Ecru', hex: '#F5F2ED' },
    { id: 'c2', name: 'Ink Charcoal', hex: '#141414' },
    { id: 'c3', name: 'Warm Terracotta', hex: '#900C19' },
    { id: 'c4', name: 'Olive Drab', hex: '#4A5D4E' },
  ];

  const sizes = [
    { id: 's1', label: '38', inStock: true },
    { id: 's2', label: '39', inStock: true },
    { id: 's3', label: '40', inStock: true },
    { id: 's4', label: '42', inStock: false },
    { id: 's5', label: '44', inStock: true },
  ];

  const categories = [
    { id: 'all', name: 'All Collection', count: 60 },
    { id: 'shirts', name: 'Formal & Casual Shirts', count: 20 },
    { id: 'trousers', name: 'Tailored Trousers', count: 20 },
    { id: 'tees', name: 'Supima Tees', count: 20 },
    { id: 'new', name: 'New In' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F2ED] text-[#141414] pb-24 overflow-x-hidden">
      {/* Top Banner (Burgundy announcement strip) */}
      <div className="bg-[#7A1C30] text-white py-2 px-4 text-center text-[10px] sm:text-xs tracking-wider uppercase font-serif">
        RIVERRIDGE STOREFRONT DESIGN SYSTEM & COMPONENT GALLERY (INTERNAL DEV ONLY)
      </div>

      {/* Gallery Header */}
      <header className="border-b border-[#E5E0D8] bg-[#F5F2ED] px-6 py-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#7A1C30] font-semibold">
              95% LUXURY EDITORIAL / 5% RESTRAINED QUIRKY
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] mt-1">
              Storefront UI Foundation
            </h1>
            <p className="text-xs text-[#6B6862] mt-1 max-w-xl">
              Zero-gradient, accessible luxury fashion component primitives designed strictly from approved reference assets.
            </p>
          </div>

          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setIsDialogOpen(true)}>
              Open Sample Modal
            </Button>
            <Button size="sm" variant="primary" onClick={() => setIsSheetOpen(true)}>
              View Cart Drawer
            </Button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-6 mt-6">
        <Tabs
          tabs={[
            { id: 'foundations', label: 'Foundations & Tokens' },
            { id: 'primitives', label: 'Buttons & Forms' },
            { id: 'overlays', label: 'Overlays & Feedback' },
            { id: 'commerce', label: 'Commerce & Products' },
            { id: 'editorial', label: 'Editorial & Storytelling' },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
          variant="underline"
        />
      </div>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 mt-8 flex flex-col gap-12">
        {/* TAB 1: FOUNDATIONS */}
        {activeTab === 'foundations' && (
          <section className="flex flex-col gap-8">
            <div>
              <h2 className="font-serif text-xl font-semibold mb-4 text-[#141414]">1. Core Color System</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                <div className="p-3 bg-white border border-[#E5E0D8]">
                  <div className="w-full h-12 bg-[#141414] mb-2" />
                  <span className="text-xs font-bold block">Ink Black</span>
                  <span className="text-[10px] text-[#6B6862]">#141414 · Primary Text & CTA</span>
                </div>
                <div className="p-3 bg-white border border-[#E5E0D8]">
                  <div className="w-full h-12 bg-[#7A1C30] mb-2" />
                  <span className="text-xs font-bold block">Deep Burgundy</span>
                  <span className="text-[10px] text-[#6B6862]">#7A1C30 · Brand Accent</span>
                </div>
                <div className="p-3 bg-white border border-[#E5E0D8]">
                  <div className="w-full h-12 bg-[#F5F2ED] border border-[#E5E0D8] mb-2" />
                  <span className="text-xs font-bold block">Warm Ivory</span>
                  <span className="text-[10px] text-[#6B6862]">#F5F2ED · Canvas Canvas</span>
                </div>
                <div className="p-3 bg-white border border-[#E5E0D8]">
                  <div className="w-full h-12 bg-[#C8BBA9] mb-2" />
                  <span className="text-xs font-bold block">Warm Stone</span>
                  <span className="text-[10px] text-[#6B6862]">#C8BBA9 · Architectural Hero</span>
                </div>
                <div className="p-3 bg-white border border-[#E5E0D8]">
                  <div className="w-full h-12 bg-[#EFE9DF] mb-2" />
                  <span className="text-xs font-bold block">Raw Silk</span>
                  <span className="text-[10px] text-[#6B6862]">#EFE9DF · Card Surfaces</span>
                </div>
                <div className="p-3 bg-white border border-[#E5E0D8]">
                  <div className="w-full h-12 bg-[#E5E0D8] mb-2" />
                  <span className="text-xs font-bold block">Subtle Border</span>
                  <span className="text-[10px] text-[#6B6862]">#E5E0D8 · Hairline Dividers</span>
                </div>
              </div>
            </div>

            <div>
              <h2 className="font-serif text-xl font-semibold mb-4 text-[#141414]">2. Editorial Typography Scale</h2>
              <div className="bg-white border border-[#E5E0D8] p-6 flex flex-col gap-4">
                <div>
                  <span className="text-[10px] text-[#6B6862] block mb-1">Display 5X (Hero Headline — 44px)</span>
                  <h1 className="font-serif text-4xl sm:text-5xl tracking-tight text-[#141414]">
                    A Study in Form & Restraint
                  </h1>
                </div>
                <Separator />
                <div>
                  <span className="text-[10px] text-[#6B6862] block mb-1">Display 3X (Section Title — 28px)</span>
                  <h2 className="font-serif text-2xl sm:text-3xl tracking-tight text-[#141414]">
                    Crafted from Giza Egyptian Cotton
                  </h2>
                </div>
                <Separator />
                <div>
                  <span className="text-[10px] text-[#6B6862] block mb-1">5% Quirky Editorial Handwritten Accent</span>
                  <CampaignAnnotation>
                    *For plans, and unplanned plans.*
                  </CampaignAnnotation>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: PRIMITIVES */}
        {activeTab === 'primitives' && (
          <section className="flex flex-col gap-8">
            <div>
              <h2 className="font-serif text-xl font-semibold mb-4 text-[#141414]">Buttons & Actions</h2>
              <div className="bg-white border border-[#E5E0D8] p-6 flex flex-wrap items-center gap-4">
                <Button variant="primary" size="md">Solid Ink Black</Button>
                <Button variant="secondary" size="md">Secondary Neutral</Button>
                <Button variant="outline" size="md">Outline Editorial</Button>
                <Button variant="ghost" size="md">Ghost Button</Button>
                <Button variant="editorial-link">Editorial Text Link →</Button>
                <Button variant="primary" size="md" isLoading>Processing</Button>
                <IconButton icon={<Heart size={16} />} aria-label="Favorite" variant="outline" size="md" />
              </div>
            </div>

            <div>
              <h2 className="font-serif text-xl font-semibold mb-4 text-[#141414]">Form Controls</h2>
              <div className="bg-white border border-[#E5E0D8] p-6 grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
                <Input label="Customer Full Name" placeholder="e.g. Arjun Sharma" />
                <Input label="Email Address" type="email" placeholder="arjun@example.com" />
                <Input label="Promo Code" placeholder="RIVER10" helperText="Enter coupon code for 10% off" />
                <Input label="Required Field With Error" error="Please enter a valid Indian PIN code" defaultValue="ABC" />
                <Select
                  label="Shipping Destination State"
                  options={[
                    { value: 'KA', label: 'Karnataka (Bangalore Hub)' },
                    { value: 'MH', label: 'Maharashtra (Mumbai Hub)' },
                    { value: 'DL', label: 'Delhi NCR Hub' },
                  ]}
                />
                <Textarea label="Order Delivery Instructions" placeholder="Add apartment gate codes or packaging preferences..." />
                <Checkbox label="Gift Packaging" description="Include bespoke embossed river stone gift box" defaultChecked />
                <Switch label="SMS Dispatch Updates" description="Receive instant courier tracking notifications" defaultChecked />
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: OVERLAYS */}
        {activeTab === 'overlays' && (
          <section className="flex flex-col gap-8">
            <div className="bg-white border border-[#E5E0D8] p-6 flex flex-col gap-6">
              <h3 className="font-serif text-base font-semibold text-[#141414]">Interactive Overlays</h3>
              <div className="flex gap-4">
                <Button variant="primary" onClick={() => setIsDialogOpen(true)}>Open Editorial Dialog</Button>
                <Button variant="secondary" onClick={() => setIsSheetOpen(true)}>Open Cart Drawer</Button>
                <Tooltip content="Handwoven in Bangalore Atelier" position="top">
                  <Button variant="outline">Hover for Tooltip</Button>
                </Tooltip>
              </div>

              <Separator />

              <h3 className="font-serif text-base font-semibold text-[#141414]">Collapsible Accordions</h3>
              <Accordion
                items={[
                  {
                    id: 'fab',
                    title: 'Material Composition & Fabric Origin',
                    content: '100% Giza 87 Egyptian Long-Staple Cotton, woven at 120/2 yarn count in Albini Mills, Bergamo, Italy. Finished with genuine mother-of-pearl buttons.',
                  },
                  {
                    id: 'care',
                    title: 'Care Instructions & Longevity',
                    content: 'Machine wash delicate at 30°C. Line dry in shade. Warm steam iron while slightly damp. Do not tumble dry or bleach.',
                  },
                  {
                    id: 'ship',
                    title: 'Complimentary Shipping & Returns',
                    content: 'Complimentary express courier delivery on all orders across India. 14-day hassle-free reverse pickup and exchange policy.',
                  },
                ]}
              />

              <Separator />

              <h3 className="font-serif text-base font-semibold text-[#141414]">Alert Banners</h3>
              <div className="flex flex-col gap-3">
                <Alert variant="info" title="Complimentary Shipping Applied">
                  Your bag qualifies for free next-day dispatch from our Bangalore atelier.
                </Alert>
                <Alert variant="success" title="Size Reserved">
                  1 unit of Size 39 has been held for 15 minutes during checkout.
                </Alert>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: COMMERCE & PRODUCTS */}
        {activeTab === 'commerce' && (
          <section className="flex flex-col gap-8">
            <div>
              <h2 className="font-serif text-xl font-semibold mb-4 text-[#141414]">Category Filter Strip</h2>
              <CategoryStrip
                categories={categories}
                selectedId="shirts"
                onSelect={(id) => console.log('Selected category:', id)}
              />
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-4">
                <h2 className="font-serif text-xl font-semibold text-[#141414]">Featured Silhouettes (4-Column Grid)</h2>
                <CampaignAnnotation>*For plans, and unplanned plans.*</CampaignAnnotation>
              </div>

              <ProductGrid columns={4}>
                <ProductCard
                  id="p1"
                  title="Classic Oxford Button-Down Shirt"
                  category="Formal & Casual Shirts"
                  pricePaise={399000}
                  mrpPaise={499000}
                  badgeText="BESTSELLER"
                  colors={colors}
                  selectedColorId={selectedColor}
                  onColorChange={setSelectedColor}
                  isWishlisted={wishlist['p1']}
                  onToggleWishlist={toggleWishlist}
                />
                <ProductCard
                  id="p2"
                  title="Pleated Relaxed Linen Trouser"
                  category="Tailored Trousers"
                  pricePaise={489000}
                  mrpPaise={599000}
                  colors={colors.slice(0, 2)}
                  isWishlisted={wishlist['p2']}
                  onToggleWishlist={toggleWishlist}
                />
                <ProductCard
                  id="p3"
                  title="Fine Gauge Merino Wool Polo"
                  category="Knitwear"
                  pricePaise={349000}
                  colors={colors.slice(1, 3)}
                  isWishlisted={wishlist['p3']}
                  onToggleWishlist={toggleWishlist}
                />
                <ProductCard
                  id="p4"
                  title="Raw Silk Tailored Overshirt"
                  category="Seasonal Outerwear"
                  pricePaise={529000}
                  mrpPaise={699000}
                  badgeText="NEW IN"
                  colors={colors}
                  isWishlisted={wishlist['p4']}
                  onToggleWishlist={toggleWishlist}
                />
              </ProductGrid>
            </div>

            <div>
              <h2 className="font-serif text-xl font-semibold mb-4 text-[#141414]">Size & Color Selectors</h2>
              <div className="bg-white border border-[#E5E0D8] p-6 flex flex-col gap-4 max-w-md">
                <span className="text-xs font-semibold uppercase text-[#141414]">Select Collar / Waist Size</span>
                <SizeSelector sizes={sizes} selectedId={selectedSize} onSelect={setSelectedSize} />

                <span className="text-xs font-semibold uppercase text-[#141414] mt-2">Select Fabric Hue</span>
                <ColourSwatch colors={colors} selectedId={selectedColor} onSelect={setSelectedColor} />
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: EDITORIAL */}
        {activeTab === 'editorial' && (
          <section className="flex flex-col gap-12">
            <EditorialBanner
              headline="A STUDY IN FORM & RESTRAINT"
              subheadline="COLLECTION AUTUMN / WINTER 2026"
              bodyText="Crafted from single-origin Italian linen and bespoke Giza Egyptian cotton. Every garment honors structural clarity and effortless ease."
              ctaText="EXPLORE COLLECTION"
              onCtaClick={() => console.log('CTA clicked')}
            />

            <CraftsmanshipBanner
              headline="THE RIVER RIDGE ATELIER IN BANGALORE"
              storyText="Every garment originates in our integrated vertical workshop. From raw Giza cotton to hand-inspected finishing, we control each cut, stitch, and press."
            />
          </section>
        )}
      </main>

      {/* MODAL DIALOG */}
      <Dialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        title="Collar & Cuff Sizing Architecture"
        description="Handcrafted dimensions in inches and centimeters."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setIsDialogOpen(false)}>Close</Button>
            <Button variant="primary" size="sm" onClick={() => setIsDialogOpen(false)}>Confirm Size</Button>
          </>
        }
      >
        <p className="leading-relaxed">
          Our tailored shirts feature a semi-spread English collar designed with removable brass stays. We recommend taking your exact neck circumference with one finger ease.
        </p>
      </Dialog>

      {/* CART DRAWER SHEET */}
      <Sheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title="YOUR SHOPPING BAG (1)"
        width="md"
        footer={
          <OrderSummary
            subtotalPaise={399000}
            discountPaise={0}
            taxPaise={47880}
            shippingPaise={0}
            onCheckout={() => alert('Phase 03 Component Gallery: Checkout logic will be wired in Phase 06.')}
          />
        }
      >
        <div className="flex flex-col divide-y divide-[#E5E0D8]">
          <BagItem
            id="p1"
            title="Classic Oxford Button-Down Shirt"
            size="39"
            color="Raw Ecru"
            pricePaise={399000}
            quantity={bagQty}
            onQuantityChange={setBagQty}
            onRemove={() => setBagQty(0)}
          />
        </div>
      </Sheet>
    </div>
  );
}
