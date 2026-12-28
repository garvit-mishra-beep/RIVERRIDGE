export const colors = {
  // Brand Core
  burgundy: {
    900: '#54111F',
    800: '#631425',
    700: '#7A1C30', // Canonical Deep Burgundy
    600: '#900C19',
    100: '#F7EAEF',
  },
  ink: {
    950: '#0E0D0C',
    900: '#141414', // Canonical Ink Black
    800: '#1A1918',
    700: '#2B2A28',
    500: '#6B6862',
    300: '#A8A59E',
  },
  ivory: {
    100: '#FBF9F5',
    200: '#F5F2ED', // Canonical Warm Ivory
    300: '#EFE9DF', // Raw Silk
    400: '#E5E0D8', // Hairline Border
  },
  stone: {
    500: '#C8BBA9', // Architectural Stone
    300: '#E4DEC8',
  },
  slate: {
    900: '#0F172A',
    800: '#1E293B',
    700: '#334155',
    500: '#64748B',
    300: '#CBD5E1',
    100: '#F1F5F9',
    50: '#F8FAFC',
  },
  sidebar: {
    dark: '#1A1A1A',
    border: '#2A2A2A',
    text: '#E5E5E5',
    muted: '#9E9E9E',
  },
  white: '#FFFFFF',
  status: {
    success: {
      text: '#2D5A27',
      bg: '#EBF2EA',
      border: '#B7D9B4',
    },
    warning: {
      text: '#9A6700',
      bg: '#FFF8E6',
      border: '#F3D89E',
    },
    error: {
      text: '#A61B1B',
      bg: '#FDF0F0',
      border: '#F5B8B8',
    },
    info: {
      text: '#2B4C6F',
      bg: '#EEF3F8',
      border: '#BED2E8',
    },
    draft: {
      text: '#555555',
      bg: '#F0EFEB',
      border: '#D8D6D0',
    },
  },
  pools: {
    online: {
      text: '#54111F',
      bg: '#F7EAEF',
      border: '#E8BFCE',
      color: '#7A1C30',
    },
    wholesale: {
      text: '#4C1D95',
      bg: '#F5F3FF',
      border: '#DDD6FE',
      color: '#4C1D95',
    },
    shared: {
      text: '#0F766E',
      bg: '#F0FDFA',
      border: '#99F6E4',
      color: '#0F766E',
    },
  },
} as const;
