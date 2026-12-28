'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, MapPin, Phone, Check } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Contact Concierge</span>
        </div>

        <div className="max-w-3xl mb-12">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold block mb-2">
            Client Concierge
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            Connect With Our Atelier
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            Whether you require sizing guidance, fabric provenance documentation, or private order assistance, our tailoring concierge is at your service.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Contact Details (Col 5) */}
          <div className="lg:col-span-5 space-y-8">
            <div className="border border-[#CBD5E1] bg-white p-6 space-y-6">
              <div className="flex items-start gap-3">
                <MapPin size={18} className="text-[#7A1C30] shrink-0 mt-1" />
                <div>
                  <h4 className="font-serif text-lg text-[#141414]">Atelier & Workshop</h4>
                  <p className="text-xs text-[#57534E] leading-relaxed mt-1">
                    RIVERRIDGE Menswear Manufacturing Facility<br />
                    Industrial Suburb, Peenya 2nd Stage<br />
                    Bengaluru, Karnataka 560058, India
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail size={18} className="text-[#7A1C30] shrink-0 mt-1" />
                <div>
                  <h4 className="font-serif text-lg text-[#141414]">Email Circulation</h4>
                  <p className="text-xs text-[#57534E] mt-1 font-mono">
                    concierge@riverridge.internal
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone size={18} className="text-[#7A1C30] shrink-0 mt-1" />
                <div>
                  <h4 className="font-serif text-lg text-[#141414]">Workshop Hours</h4>
                  <p className="text-xs text-[#57534E] leading-relaxed mt-1">
                    Monday to Saturday, 09:30 – 18:30 IST<br />
                    Dedicated assistance for tailoring consultations.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form (Col 7) */}
          <div className="lg:col-span-7">
            {submitted ? (
              <div className="p-8 border border-emerald-300 bg-emerald-50 text-emerald-900 space-y-3">
                <div className="flex items-center gap-2">
                  <Check size={20} className="text-emerald-700" />
                  <h3 className="font-serif text-xl font-normal">Message Received</h3>
                </div>
                <p className="text-xs leading-relaxed text-emerald-800">
                  Thank you, {formData.name || 'Valued Client'}. Your inquiry has been routed to our atelier desk. A concierge specialist will respond within one business day.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-4 inline-block bg-[#141414] text-white px-5 py-2 text-xs font-mono uppercase tracking-wider"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="border border-[#CBD5E1] bg-white p-6 sm:p-8 space-y-5">
                <h3 className="font-serif text-xl text-[#141414] pb-3 border-b border-[#E5E0D8]">
                  Send An Atelier Inquiry
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1.5">
                      Your Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Vikramaditya Rao"
                      className="w-full px-3 py-2.5 text-xs bg-[#F5F2ED] border border-[#CBD5E1] text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. client@domain.com"
                      className="w-full px-3 py-2.5 text-xs bg-[#F5F2ED] border border-[#CBD5E1] text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1.5">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="e.g. Sizing consultation for Oxford Shirts"
                    className="w-full px-3 py-2.5 text-xs bg-[#F5F2ED] border border-[#CBD5E1] text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1.5">
                    Your Message
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Provide details regarding your inquiry or fit requirements..."
                    className="w-full px-3 py-2.5 text-xs bg-[#F5F2ED] border border-[#CBD5E1] text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto bg-[#141414] text-white px-8 py-3 text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30] transition-colors cursor-pointer"
                >
                  Submit Inquiry
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
