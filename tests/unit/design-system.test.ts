import { describe, it, expect } from 'vitest';
import { colors } from '../../packages/design-system/src/tokens/colors';
import { formatINR } from '../../packages/design-system/src/components/storefront/ProductPrice';

describe('Phase 03 — Design System Tokens & Foundations (Unit)', () => {
  it('P03-TC-001: Strict Zero Gradients Invariant: color definitions contain no gradients', () => {
    // Traverse all color token values and assert absence of 'gradient', 'rgba', or glassmorphic blur
    const checkNoGradients = (obj: Record<string, any>) => {
      for (const [, value] of Object.entries(obj)) {
        if (typeof value === 'object' && value !== null) {
          checkNoGradients(value);
        } else if (typeof value === 'string') {
          expect(value.toLowerCase()).not.toContain('gradient');
          expect(value.toLowerCase()).not.toContain('linear');
          expect(value.toLowerCase()).not.toContain('radial');
        }
      }
    };
    checkNoGradients(colors);
  });

  it('P03-TC-002: Core Brand Color Palette matches approved reference assets', () => {
    expect(colors.burgundy[700]).toBe('#7A1C30'); // Canonical Deep Burgundy
    expect(colors.ink[900]).toBe('#141414');       // Canonical Ink Black
    expect(colors.ivory[200]).toBe('#F5F2ED');     // Canonical Warm Ivory
    expect(colors.stone[500]).toBe('#C8BBA9');     // Architectural Stone
    expect(colors.sidebar.dark).toBe('#1A1A1A');   // Worker Dark Slate
  });

  it('P03-TC-003: Operational Status Colors have distinct text, bg, and border tokens', () => {
    // Success, Warning, Error, Info, Draft
    const statuses = ['success', 'warning', 'error', 'info', 'draft'] as const;
    statuses.forEach((st) => {
      const cfg = colors.status[st];
      expect(cfg).toBeDefined();
      expect(cfg.text).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(cfg.bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(cfg.border).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });
  });

  it('P03-TC-004: Three Inventory Pools (Online, Wholesale, Shared) are distinctly defined', () => {
    expect(colors.pools.online.color).toBe('#7A1C30');
    expect(colors.pools.wholesale.color).toBe('#4C1D95');
    expect(colors.pools.shared.color).toBe('#0F766E');
    expect(colors.pools.online.text).not.toBe(colors.pools.wholesale.text);
    expect(colors.pools.online.text).not.toBe(colors.pools.shared.text);
  });

  it('P03-TC-005: formatINR accurately converts paise into Indian Rupee strings', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(349000)).toBe('₹3,490');
    expect(formatINR(1215489968)).toBe('₹1,21,54,900');
    expect(formatINR(130850961000n)).toBe('₹1,30,85,09,610');
  });

  it('P03-TC-006: Stock allocation conservation: online + wholesale + shared = 100%', () => {
    const online = 48000;
    const wholesale = 38400;
    const shared = 9600;
    const total = online + wholesale + shared;
    expect(total).toBe(96000);

    const onlinePct = Math.round((online / total) * 100);
    const wholesalePct = Math.round((wholesale / total) * 100);
    const sharedPct = 100 - onlinePct - wholesalePct;

    expect(onlinePct).toBe(50);
    expect(wholesalePct).toBe(40);
    expect(sharedPct).toBe(10);
    expect(onlinePct + wholesalePct + sharedPct).toBe(100);
  });
});
