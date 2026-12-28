import React from 'react';
import { formatINR } from './ProductPrice';
import { Button } from '../../primitives/Button';

export interface OrderSummaryProps {
  subtotalPaise: number | bigint;
  discountPaise?: number | bigint;
  taxPaise: number | bigint;
  shippingPaise?: number | bigint;
  onCheckout?: () => void;
  isLoading?: boolean;
  disabled?: boolean;
}

export const OrderSummary: React.FC<OrderSummaryProps> = ({
  subtotalPaise,
  discountPaise = 0,
  taxPaise,
  shippingPaise = 0,
  onCheckout,
  isLoading = false,
  disabled = false,
}) => {
  const totalPaise = BigInt(subtotalPaise) - BigInt(discountPaise) + BigInt(taxPaise) + BigInt(shippingPaise);

  return (
    <div className="w-full bg-[#F5F2ED] border border-[#E5E0D8] p-6 flex flex-col gap-4">
      <h3 className="font-serif text-base font-semibold text-[#141414] border-b border-[#E5E0D8] pb-3">
        ORDER SUMMARY
      </h3>

      <div className="flex flex-col gap-2.5 text-sm">
        <div className="flex justify-between text-[#6B6862]">
          <span>Subtotal</span>
          <span className="tnum text-[#141414]">{formatINR(subtotalPaise)}</span>
        </div>

        {Number(discountPaise) > 0 && (
          <div className="flex justify-between text-[#7A1C30]">
            <span>Promotional Savings</span>
            <span className="tnum">−{formatINR(discountPaise)}</span>
          </div>
        )}

        <div className="flex justify-between text-[#6B6862]">
          <span>GST (Standard 12%)</span>
          <span className="tnum text-[#141414]">{formatINR(taxPaise)}</span>
        </div>

        <div className="flex justify-between text-[#6B6862]">
          <span>Shipping (Express Courier)</span>
          <span className="tnum font-medium text-[#2D5A27]">
            {Number(shippingPaise) === 0 ? 'FREE' : formatINR(shippingPaise)}
          </span>
        </div>

        <div className="border-t border-[#E5E0D8] pt-3 mt-1 flex justify-between font-semibold text-base text-[#141414]">
          <span>Total Amount</span>
          <span className="tnum font-bold text-lg text-[#141414]">{formatINR(totalPaise)}</span>
        </div>
      </div>

      <Button
        variant="primary"
        size="lg"
        context="storefront"
        fullWidth
        isLoading={isLoading}
        disabled={disabled}
        onClick={onCheckout}
        className="mt-2"
      >
        PROCEED TO CHECKOUT
      </Button>

      <p className="text-[11px] text-[#A8A59E] text-center leading-normal">
        Complimentary returns within 14 days. All taxes and packaging included.
      </p>
    </div>
  );
};
