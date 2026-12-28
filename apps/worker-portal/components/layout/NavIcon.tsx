import React from 'react';
import {
  LayoutGrid,
  ShoppingBag,
  Shirt,
  Package,
  Factory,
  ShoppingCart,
  Layers,
  ShieldCheck,
  Building2,
  Users,
  BarChart3,
  Settings2,
  Sliders,
  Bell,
  Truck,
  FileSpreadsheet,
  FolderTree,
  Palette,
  Ruler,
  Sparkles,
  Tag,
} from 'lucide-react';

interface NavIconProps {
  name: string;
  size?: number;
  className?: string;
}

export function NavIcon({ name, size = 16, className = '' }: NavIconProps) {
  switch (name) {
    case 'LayoutGrid':
      return <LayoutGrid size={size} className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag size={size} className={className} />;
    case 'Shirt':
      return <Shirt size={size} className={className} />;
    case 'Package':
      return <Package size={size} className={className} />;
    case 'Factory':
      return <Factory size={size} className={className} />;
    case 'ShoppingCart':
      return <ShoppingCart size={size} className={className} />;
    case 'Layers':
      return <Layers size={size} className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck size={size} className={className} />;
    case 'Building2':
      return <Building2 size={size} className={className} />;
    case 'Users':
      return <Users size={size} className={className} />;
    case 'BarChart3':
      return <BarChart3 size={size} className={className} />;
    case 'Settings2':
      return <Settings2 size={size} className={className} />;
    case 'Sliders':
      return <Sliders size={size} className={className} />;
    case 'Bell':
      return <Bell size={size} className={className} />;
    case 'Truck':
      return <Truck size={size} className={className} />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet size={size} className={className} />;
    case 'FolderTree':
      return <FolderTree size={size} className={className} />;
    case 'Palette':
      return <Palette size={size} className={className} />;
    case 'Ruler':
      return <Ruler size={size} className={className} />;
    case 'Sparkles':
      return <Sparkles size={size} className={className} />;
    case 'Tag':
      return <Tag size={size} className={className} />;
    default:
      return <LayoutGrid size={size} className={className} />;
  }
}
