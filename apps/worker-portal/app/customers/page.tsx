'use client';

import React from 'react';
import { ModuleUnavailable } from '../../components/layout/ModuleUnavailable';

export default function CustomersModulePage() {
  return (
    <ModuleUnavailable
      title="Customer Relationship Management (CRM)"
      moduleKey="customers"
      plannedPhase={11}
      phaseName="Customer Directory, Purchase History and Customer Support Integration"
      description="Omnichannel customer records, order timelines, lifetime value (LTV) analytics, support ticket history, and communication preferences."
      keyFeatures={[
        'Unified Customer Directory & Spend Profiling',
        'Customer Service Timeline & Note Logging',
        'Wishlist Insights & Abandoned Bag Diagnostics',
        'VIP & Repeat Purchase Segmentation',
      ]}
    />
  );
}
