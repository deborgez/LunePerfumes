import {
  IconLayoutDashboard,
  IconFlask,
  IconBox,
  IconDroplet,
  IconUsers,
  IconUserStar,
  IconShoppingCart,
  IconCash,
  IconBook,
} from '@tabler/icons-react';

export const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', mobileLabel: 'Início', icon: IconLayoutDashboard },
  { href: '/essencias', label: 'Essências', mobileLabel: 'Essências', icon: IconFlask },
  { href: '/insumos', label: 'Insumos', mobileLabel: 'Insumos', icon: IconBox },
  { href: '/perfumes', label: 'Perfumes', mobileLabel: 'Perfumes', icon: IconDroplet },
  { href: '/clientes', label: 'Clientes', mobileLabel: 'Clientes', icon: IconUsers },
  { href: '/vendedores', label: 'Vendedores', mobileLabel: 'Vendedores', icon: IconUserStar },
  { href: '/vendas', label: 'Vendas', mobileLabel: 'Vendas', icon: IconShoppingCart },
  { href: '/caixa', label: 'Caixa', mobileLabel: 'Caixa', icon: IconCash },
  // Site separado (lune-catalogo); abre em outra aba.
  { href: 'https://catalogoluneperfumes.vercel.app/', label: 'Catálogo', mobileLabel: 'Catálogo', icon: IconBook },
] as const;

export const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/essencias': 'Essências',
  '/insumos': 'Insumos',
  '/perfumes': 'Perfumes',
  '/clientes': 'Clientes',
  '/vendedores': 'Vendedores',
  '/vendas': 'Vendas',
  '/caixa': 'Caixa',
};
