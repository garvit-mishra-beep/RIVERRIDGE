'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import {
  ChevronRight,
  ShieldCheck,
  Truck,
  CreditCard,
  QrCode,
  Banknote,
  Clock,
  AlertCircle,
  Lock,
} from 'lucide-react';
import type { CheckoutSessionDTO, CheckoutAddressDTO, CustomerAddressDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '@/lib/csrf';

export default function CheckoutPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [customerName, setCustomerName] = useState<string>('');
  const [session, setSession] = useState<CheckoutSessionDTO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Saved Address Book
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddressDTO[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | 'NEW'>('NEW');

  // Checkout Steps: 1 = Address, 2 = Payment Selection & Simulation, 3 = Review & Confirm
  const [step, setStep] = useState<number>(1);

  // Address State
  const [address, setAddress] = useState<CheckoutAddressDTO>({
    recipientName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400001',
    country: 'IN',
  });

  // Payment Selection State
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'COD'>('UPI');
  const [paymentScenario, setPaymentScenario] = useState<'SUCCESS' | 'FAILURE' | 'TIMEOUT'>('SUCCESS');
  const [upiVpa, setUpiVpa] = useState<string>('arjun.sharma@okhdfcbank');
  const [cardHolder, setCardHolder] = useState<string>('Arjun Sharma');
  const [cardLast4] = useState<string>('4242');

  // Processing State
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [idempotencyAttempt, setIdempotencyAttempt] = useState<number>(1);

  // 1. Check customer authentication & initiate checkout
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        const authRes = await fetch('/api/proxy/api/v1/customer/auth/me');
        const authData = await authRes.json();

        if (!authRes.ok || !authData?.success) {
          setIsAuthenticated(false);
          setLoading(false);
          return;
        }

        setIsAuthenticated(true);
        setCustomerName(authData.data.fullName || `${authData.data.firstName} ${authData.data.lastName}`);

        // Fetch Saved Addresses
        try {
          const addrRes = await fetch('/api/proxy/api/v1/customer/addresses');
          const addrData = await addrRes.json();
          if (addrRes.ok && addrData?.success && Array.isArray(addrData.data) && addrData.data.length > 0) {
            setSavedAddresses(addrData.data);
            const defaultShipping = addrData.data.find((a: CustomerAddressDTO) => a.isDefaultShipping) || addrData.data[0];
            if (defaultShipping) {
              setSelectedAddressId(defaultShipping.id);
              setAddress({
                recipientName: defaultShipping.recipientName,
                phone: defaultShipping.phone,
                addressLine1: defaultShipping.addressLine1,
                addressLine2: defaultShipping.addressLine2 || '',
                city: defaultShipping.city,
                state: defaultShipping.state,
                postalCode: defaultShipping.postalCode,
                country: 'IN',
              });
            }
          } else {
            setAddress((prev) => ({
              ...prev,
              recipientName: authData.data.fullName || `${authData.data.firstName} ${authData.data.lastName}`,
              phone: authData.data.phone || '9876543210',
            }));
          }
        } catch {
          // fallback to auth profile defaults
        }

        // Initiate Checkout Session
        const csrfToken = await getCsrfToken();
        const initRes = await fetch('/api/proxy/api/v1/customer/checkout/initiate', {
          method: 'POST',
          headers: {
            'X-CSRF-Token': csrfToken,
          },
        });
        const initData = await initRes.json();

        if (initRes.ok && initData?.success) {
          setSession(initData.data);
        } else {
          setError(initData?.error?.message || 'Could not initiate checkout session.');
        }
      } catch {
        setError('Network error initiating checkout.');
      } finally {
        setLoading(false);
      }
    }

    init();
  }, []);

  // Step 1: Submit Address and validate quote & serviceability
  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    if (!address.recipientName.trim() || !address.phone.trim() || !address.addressLine1.trim() || !address.postalCode.trim()) {
      setError('Please fill in all mandatory address fields.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const csrfToken = await getCsrfToken();

      // 1. Validate quote with address
      const quoteRes = await fetch(`/api/proxy/api/v1/customer/checkout/${session.checkoutId}/quote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          shippingAddress: address,
          couponCode: session.pricing.appliedCoupon?.code,
        }),
      });
      const quoteData = await quoteRes.json();
      if (!quoteRes.ok || !quoteData.success) {
        throw new Error(quoteData?.error?.message || 'Address validation failed.');
      }

      // 2. Atomically reserve inventory
      const reserveRes = await fetch(`/api/proxy/api/v1/customer/checkout/${session.checkoutId}/reserve`, {
        method: 'POST',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      });
      const reserveData = await reserveRes.json();
      if (!reserveRes.ok || !reserveData.success) {
        throw new Error(reserveData?.error?.message || 'Stock reservation failed.');
      }

      setSession(quoteData.data);
      setStep(2); // Proceed to payment selection
    } catch (err: any) {
      setError(err.message || 'Error saving delivery address.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Step 2 & 3: Finalize simulated payment and order confirmation
  const handleProcessPayment = async () => {
    if (!session) return;

    setIsProcessing(true);
    setPaymentError(null);

    const idempotencyKey = `idemp_${session.checkoutId}_att${idempotencyAttempt}`;

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/payment/${session.checkoutId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          method: paymentMethod,
          scenario: paymentScenario,
          upiVpa: paymentMethod === 'UPI' ? upiVpa : undefined,
          cardHolder: paymentMethod === 'CARD' ? cardHolder : undefined,
          cardLast4: paymentMethod === 'CARD' ? cardLast4 : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setIdempotencyAttempt((prev) => prev + 1);
        throw new Error(data?.error?.message || 'Payment simulation failed.');
      }

      // Update bag count in header
      window.dispatchEvent(new CustomEvent('cart-updated'));

      // Redirect to confirmation page
      window.dispatchEvent(new CustomEvent('cart-updated'));
      const orderNumber = data.data.order.orderNumber;
      router.push(`/order-confirmation/${orderNumber}`);
    } catch (err: any) {
      setPaymentError(err.message || 'Payment simulation failed. You may retry or choose another method.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <StorefrontLayout>
        <div className="max-w-[1440px] mx-auto px-4 py-24 text-center">
          <div className="inline-block w-8 h-8 border-2 border-[#7A1C30] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="font-serif text-lg text-[#57534E]">Preparing secure checkout session...</p>
        </div>
      </StorefrontLayout>
    );
  }

  if (isAuthenticated === false) {
    return (
      <StorefrontLayout>
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-20">
          <div className="max-w-md mx-auto text-center p-8 bg-white border border-[#E5E0D8]">
            <div className="w-12 h-12 rounded-full bg-[#EFE9DF] text-[#7A1C30] flex items-center justify-center mx-auto mb-4">
              <Lock size={20} />
            </div>
            <h1 className="font-serif text-2xl text-[#141414] mb-2">Member Authentication Required</h1>
            <p className="text-xs text-[#6B6862] leading-relaxed mb-6">
              To guarantee reservation integrity, private tailoring records, and secure order tracking, please sign in or create an account.
            </p>
            <div className="flex flex-col gap-3">
              <Link
                href="/login?returnUrl=/checkout"
                className="py-3 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#7A1C30] transition-colors"
              >
                Sign In to Account
              </Link>
              <Link
                href="/register?returnUrl=/checkout"
                className="py-3 px-6 border border-[#141414] text-[#141414] text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#EFE9DF] transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  if (error || !session) {
    return (
      <StorefrontLayout>
        <div className="max-w-[1440px] mx-auto px-4 py-20 text-center">
          <div className="p-6 bg-red-50 border border-red-200 text-red-800 text-sm max-w-md mx-auto">
            <AlertCircle size={24} className="mx-auto mb-3 text-red-600" />
            <p className="font-medium mb-4">{error || 'Unable to open checkout.'}</p>
            <Link
              href="/bag"
              className="px-4 py-2 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30]"
            >
              Return to Shopping Bag
            </Link>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumbs" className="mb-8 flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862]">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">Home</Link>
          <ChevronRight size={12} />
          <Link href="/bag" className="hover:text-[#7A1C30] transition-colors">Shopping Bag</Link>
          <ChevronRight size={12} />
          <span className="text-[#141414] font-semibold">Secure Checkout</span>
        </nav>

        {/* Checkout Header with 15m Reservation Banner */}
        <div className="border-b border-[#E5E0D8] pb-6 mb-8 flex flex-col sm:flex-row sm:items-baseline justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
              Checkout
            </h1>
            <p className="text-xs text-[#6B6862] mt-1">Logged in as {customerName}</p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#FAF7F2] border border-[#E5E0D8] text-xs font-mono text-[#7A1C30]">
            <Clock size={14} />
            <span>15-Minute Transactional Stock Hold Active</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
          {/* Left Column: Multi-Step Flow (Col 7) */}
          <div className="lg:col-span-7 space-y-8">
            {/* Step 1: Delivery Address */}
            <div className={`p-6 bg-white border ${step === 1 ? 'border-[#141414]' : 'border-[#E5E0D8]'}`}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#141414] text-white flex items-center justify-center text-[10px]">1</span>
                  <span>Delivery Address</span>
                </h2>
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-mono uppercase text-[#7A1C30] hover:underline"
                  >
                    Edit Address
                  </button>
                )}
              </div>

              {step === 1 ? (
                <form onSubmit={handleAddressSubmit} className="space-y-4">
                  {savedAddresses.length > 0 && (
                    <div className="space-y-3 pb-3 border-b border-[#E5E0D8]">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#6B6862] block font-semibold">
                        Select from Saved Address Book
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {savedAddresses.map((sa) => {
                          const isSelected = selectedAddressId === sa.id;
                          return (
                            <div
                              key={sa.id}
                              onClick={() => {
                                setSelectedAddressId(sa.id);
                                setAddress({
                                  recipientName: sa.recipientName,
                                  phone: sa.phone,
                                  addressLine1: sa.addressLine1,
                                  addressLine2: sa.addressLine2 || '',
                                  city: sa.city,
                                  state: sa.state,
                                  postalCode: sa.postalCode,
                                  country: 'IN',
                                });
                              }}
                              className={`p-3 border text-xs cursor-pointer transition-all ${isSelected
                                ? 'border-[#141414] bg-[#FAF7F2] ring-1 ring-[#141414]'
                                : 'border-[#E5E0D8] bg-white hover:border-[#141414]'
                                }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-mono text-[10px] uppercase font-bold text-[#7A1C30]">
                                  {sa.addressType}
                                </span>
                                {sa.isDefaultShipping && (
                                  <span className="font-mono text-[9px] bg-[#E8F5E9] text-[#2E7D32] px-1.5 py-0.5 border border-[#C8E6C9] uppercase">
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="font-medium text-[#141414]">{sa.recipientName}</p>
                              <p className="text-[#6B6862] text-[11px] truncate">{sa.addressLine1}</p>
                              <p className="text-[#6B6862] text-[11px]">{sa.city}, {sa.state} — {sa.postalCode}</p>
                              <p className="text-[#6B6862] text-[10px] font-mono mt-1">Phone: {sa.phone}</p>
                            </div>
                          );
                        })}
                      </div>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAddressId('NEW');
                            setAddress({
                              recipientName: customerName,
                              phone: '',
                              addressLine1: '',
                              addressLine2: '',
                              city: '',
                              state: '',
                              postalCode: '',
                              country: 'IN',
                            });
                          }}
                          className={`text-xs font-mono uppercase underline ${selectedAddressId === 'NEW'
                            ? 'text-[#7A1C30] font-bold'
                            : 'text-[#6B6862] hover:text-[#141414]'
                            }`}
                        >
                          + Deliver to a different address
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="recipientName" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                        Recipient Name *
                      </label>
                      <input
                        id="recipientName"
                        type="text"
                        required
                        value={address.recipientName}
                        onChange={(e) => setAddress({ ...address, recipientName: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="phone" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                        Contact Phone (10 digits) *
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        required
                        pattern="^[6-9]\d{9}$"
                        value={address.phone}
                        onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="addressLine1" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                      Street Address Line 1 *
                    </label>
                    <input
                      id="addressLine1"
                      type="text"
                      required
                      value={address.addressLine1}
                      onChange={(e) => setAddress({ ...address, addressLine1: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="addressLine2" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                      Apartment, Suite, Landmark (Optional)
                    </label>
                    <input
                      id="addressLine2"
                      type="text"
                      value={address.addressLine2 || ''}
                      onChange={(e) => setAddress({ ...address, addressLine2: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="city" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                        City *
                      </label>
                      <input
                        id="city"
                        type="text"
                        required
                        value={address.city}
                        onChange={(e) => setAddress({ ...address, city: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="state" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                        State *
                      </label>
                      <input
                        id="state"
                        type="text"
                        required
                        value={address.state}
                        onChange={(e) => setAddress({ ...address, state: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="postalCode" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                        PIN Code (6 digits) *
                      </label>
                      <input
                        id="postalCode"
                        type="text"
                        required
                        pattern="^\d{6}$"
                        value={address.postalCode}
                        onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-[#FAF7F2] focus:border-[#141414] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="w-full mt-4 py-3 bg-[#141414] text-white text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#7A1C30] transition-colors"
                  >
                    {isProcessing ? 'Validating Delivery & Reserving Stock...' : 'Continue to Payment Method'}
                  </button>
                </form>
              ) : (
                <div className="text-xs text-[#57534E] space-y-1">
                  <p className="font-semibold text-[#141414]">{address.recipientName} ({address.phone})</p>
                  <p>{address.addressLine1} {address.addressLine2}</p>
                  <p>{address.city}, {address.state} — {address.postalCode}</p>
                </div>
              )}
            </div>

            {/* Step 2: Payment Simulation Selection */}
            {step >= 2 && (
              <div className="p-6 bg-white border border-[#141414] space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8]">
                  <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#141414] text-white flex items-center justify-center text-[10px]">2</span>
                    <span>Simulated Payment Gateway</span>
                  </h2>
                  <span className="text-[10px] font-mono uppercase bg-amber-100 text-amber-900 px-2 py-0.5 border border-amber-300">
                    Local Simulation Mode
                  </span>
                </div>

                {/* Payment Method Selector */}
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`p-4 border text-center flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${paymentMethod === 'UPI'
                      ? 'border-[#7A1C30] bg-[#FAF7F2] text-[#7A1C30] font-semibold'
                      : 'border-[#CBD5E1] text-[#57534E] hover:border-[#141414]'
                      }`}
                  >
                    <QrCode size={20} />
                    <span className="text-xs font-mono uppercase">UPI / QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CARD')}
                    className={`p-4 border text-center flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${paymentMethod === 'CARD'
                      ? 'border-[#7A1C30] bg-[#FAF7F2] text-[#7A1C30] font-semibold'
                      : 'border-[#CBD5E1] text-[#57534E] hover:border-[#141414]'
                      }`}
                  >
                    <CreditCard size={20} />
                    <span className="text-xs font-mono uppercase">Credit / Debit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`p-4 border text-center flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${paymentMethod === 'COD'
                      ? 'border-[#7A1C30] bg-[#FAF7F2] text-[#7A1C30] font-semibold'
                      : 'border-[#CBD5E1] text-[#57534E] hover:border-[#141414]'
                      }`}
                  >
                    <Banknote size={20} />
                    <span className="text-xs font-mono uppercase">Cash on Delivery</span>
                  </button>
                </div>

                {/* Payment Method Details */}
                {paymentMethod === 'UPI' && (
                  <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] space-y-3">
                    <label htmlFor="upiVpa" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                      Virtual Payment Address (VPA / UPI ID)
                    </label>
                    <input
                      id="upiVpa"
                      type="text"
                      value={upiVpa}
                      onChange={(e) => setUpiVpa(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-white focus:outline-none"
                    />
                    <p className="text-[11px] text-[#8C887F]">
                      Simulated Instant UPI Transfer. No real banking credentials or external apps required.
                    </p>
                  </div>
                )}

                {paymentMethod === 'CARD' && (
                  <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="cardHolder" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                          Cardholder Name
                        </label>
                        <input
                          id="cardHolder"
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="cardNumber" className="block text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-1">
                          Simulated Card Number
                        </label>
                        <input
                          id="cardNumber"
                          type="text"
                          disabled
                          value="•••• •••• •••• 4242"
                          className="w-full px-3 py-2 text-xs border border-[#CBD5E1] bg-gray-100 text-[#6B6862]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'COD' && (
                  <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] space-y-2">
                    <p className="text-xs text-[#141414] font-medium">
                      Pay in cash upon in-person physical delivery.
                    </p>
                    <p className="text-[11px] text-[#6B6862]">
                      Stock will be committed immediately. Payment status remains due until physical handover at your doorstep.
                    </p>
                  </div>
                )}

                {/* Simulation Scenario Toggle (Required for testing Scenarios C, D, E) */}
                <div className="p-4 bg-gray-50 border border-dashed border-[#CBD5E1] space-y-2">
                  <span className="text-[11px] font-mono uppercase text-[#7A1C30] font-bold block">
                    Developer & QA Scenario Selector:
                  </span>
                  <div className="flex gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="scenario"
                        value="SUCCESS"
                        checked={paymentScenario === 'SUCCESS'}
                        onChange={() => setPaymentScenario('SUCCESS')}
                      />
                      <span>Success (Normal)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="scenario"
                        value="FAILURE"
                        checked={paymentScenario === 'FAILURE'}
                        onChange={() => setPaymentScenario('FAILURE')}
                      />
                      <span className="text-red-700">Decline / Failure</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="scenario"
                        value="TIMEOUT"
                        checked={paymentScenario === 'TIMEOUT'}
                        onChange={() => setPaymentScenario('TIMEOUT')}
                      />
                      <span className="text-amber-800">Timeout</span>
                    </label>
                  </div>
                </div>

                {paymentError && (
                  <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                    <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold mb-1">Transaction Failed</p>
                      <p>{paymentError}</p>
                      <p className="mt-1 text-[11px] text-red-700">
                        Your 15-minute stock reservation is preserved. You can retry with another method or fix the scenario above.
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleProcessPayment}
                  className="w-full py-4 bg-[#7A1C30] text-white text-xs font-mono uppercase tracking-[0.2em] hover:bg-[#5C1524] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock size={14} />
                  <span>
                    {isProcessing
                      ? 'Processing Simulated Authorization...'
                      : paymentMethod === 'COD'
                        ? `Confirm Cash on Delivery Order (${session.pricing.totalPayableInr})`
                        : `Authorize & Pay ${session.pricing.totalPayableInr}`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Order Summary (Col 5) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 bg-white border border-[#E5E0D8] space-y-4">
              <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#141414] font-semibold pb-3 border-b border-[#E5E0D8]">
                Checkout Summary ({session.items.length} {session.items.length === 1 ? 'item' : 'items'})
              </h2>

              {/* Items Snapshot */}
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {session.items.map((item) => (
                  <div key={item.id} className="flex gap-3 items-center justify-between text-xs">
                    <div>
                      <span className="font-serif font-medium text-[#141414] block">{item.productName}</span>
                      <span className="text-[11px] text-[#6B6862]">{item.color} · {item.size} · Qty {item.quantity}</span>
                    </div>
                    <span className="font-semibold text-[#141414] tnum">{item.itemSubtotalInr}</span>
                  </div>
                ))}
              </div>

              {/* Price Breakdown */}
              <div className="pt-4 border-t border-[#E5E0D8] space-y-2 text-xs text-[#57534E]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#141414] tnum">{session.pricing.subtotalInr}</span>
                </div>

                {session.pricing.discountPaise > 0 && (
                  <div className="flex justify-between text-[#7A1C30]">
                    <span>Coupon ({session.pricing.appliedCoupon?.code})</span>
                    <span className="font-medium tnum">-{session.pricing.discountInr}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>Estimated GST (12%)</span>
                  <span className="font-medium text-[#141414] tnum">{session.pricing.taxInr}</span>
                </div>

                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="font-medium text-[#141414] tnum">
                    {session.pricing.shippingChargePaise === 0 ? 'Complimentary' : session.pricing.shippingChargeInr}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] flex justify-between items-baseline">
                <span className="font-serif text-base text-[#141414]">Total Amount</span>
                <span className="font-sans text-xl font-bold text-[#141414] tnum">
                  {session.pricing.totalPayableInr}
                </span>
              </div>
            </div>

            <div className="p-4 bg-[#FAF7F2] border border-[#E5E0D8] space-y-2 text-[11px] text-[#6B6862]">
              <div className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-[#7A1C30] shrink-0" />
                <span>Deterministic Reservation with Pessimistic Row Locks</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck size={14} className="text-[#7A1C30] shrink-0" />
                <span>Zero premature on-hand inventory deduction until physical dispatch</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
