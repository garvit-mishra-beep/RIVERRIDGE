'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';

const faqs = [
  {
    q: 'Where are RIVERRIDGE garments manufactured?',
    a: 'Every piece in our catalogue is engineered in our dedicated factory in Bengaluru, India. Unlike brands that outsource production to third parties, we operate our own cutting, sewing, and finishing lines.',
  },
  {
    q: 'How do I choose the correct collar and chest size?',
    a: 'Refer to our Sartorial Size Guide. For shirts, measuring around your lower neck with one finger inserted provides your collar size (e.g. 40cm / 15.75"). For chest, measure around the fullest part horizontally under the arms.',
  },
  {
    q: 'What fabrics do you use for your shirts and trousers?',
    a: 'We insist on 100% natural fibres: long-staple Indian Supima cottons (60s to 100s two-ply yarn counts), pure Normandy and Irish linens, and structured worsted wools. We never blend polyester or synthetic filaments.',
  },
  {
    q: 'How does your 14-day exchange policy work?',
    a: 'If you wish to exchange a garment for a different size or colourway, notify us within 14 days of delivery. As long as garments remain unworn with original tags attached, we arrange complimentary courier pickup.',
  },
  {
    q: 'What is the dispatch timeline for in-stock items?',
    a: 'In-stock pieces are hand-inspected, steam-pressed, and handed over to our courier partners within 24 hours. Transit to major metropolitan hubs typically takes 2 to 3 business days.',
  },
  {
    q: 'Can trousers be altered for inseam length?',
    a: 'Yes. All our tailored trousers are finished with generous 2-inch blind hem allowances inside the leg cuffs, enabling your local tailor to easily lengthen or cuff the garment to your bespoke inseam.',
  },
];

export default function FaqPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Frequently Asked Questions</span>
        </div>

        <div className="max-w-3xl mb-12">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Client Inquiries
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            Frequently Asked Questions
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            Essential information regarding tailoring standards, sizing, fabric care, and order delivery.
          </p>
        </div>

        <div className="max-w-3xl divide-y divide-[#E5E0D8] border-y border-[#E5E0D8]">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={idx} className="py-5">
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  className="w-full flex items-center justify-between text-left font-serif text-lg sm:text-xl text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp size={18} className="shrink-0 ml-4 text-[#7A1C30]" />
                  ) : (
                    <ChevronDown size={18} className="shrink-0 ml-4 text-[#6B6862]" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-3 text-xs sm:text-sm text-[#57534E] font-sans leading-relaxed pr-6">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-16 p-8 border border-[#CBD5E1] bg-white max-w-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h4 className="font-serif text-xl text-[#141414]">Still have inquiries?</h4>
            <p className="text-xs text-[#57534E] mt-1">
              Our tailoring concierge is available for one-on-one consultations.
            </p>
          </div>
          <Link
            href="/contact"
            className="bg-[#141414] text-white px-6 py-2.5 text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors shrink-0"
          >
            Contact Atelier →
          </Link>
        </div>
      </div>
    </StorefrontLayout>
  );
}
