'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard, Truck, Users, FileText, Tag, Package, BarChart3, Settings, LogOut, X,
  Wrench, Warehouse, Car, FolderKanban, History, QrCode, Boxes,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { createClient } from '@/lib/supabase/client';
import { useMobileNav } from '@/components/layout/MobileNav';
import OrgSwitcher from '@/components/layout/OrgSwitcher';
import { clearProductsCache, useProducts } from '@/lib/products';
import { useVerktyg } from '@/lib/verktyg/store';
import { may, type Permission } from '@/lib/verktyg/roles';
import type { User } from '@supabase/supabase-js';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  saljare: 'Säljare',
  verkstad: 'Verkstad',
  forrad: 'Förråd',
  tekniker: 'Tekniker',
};

type NavItem = { href: string; icon: React.ElementType; label: string; exact?: boolean; needs?: Permission };

const navItems: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/machines', icon: Truck, label: 'Maskinflotta' },
  { href: '/orders', icon: FileText, label: 'Uthyrningsorder' },
  { href: '/customers', icon: Users, label: 'Kunder' },
  { href: '/templates', icon: Tag, label: 'Prismallar' },
  { href: '/articles', icon: Package, label: 'Artikelregister' },
  { href: '/statistics', icon: BarChart3, label: 'Statistik' },
  { href: '/settings', icon: Settings, label: 'Inställningar' },
];

// FleetOS Verktyg (tool tracking). Förråd and admins manage the register here, on a computer or
// a phone alike. Technicians land on their own simple view (/mobil) and can look things up here.
const verktygItems: NavItem[] = [
  { href: '/verktyg', icon: LayoutDashboard, label: 'Översikt', exact: true },
  { href: '/verktyg/lista', icon: Wrench, label: 'Verktyg & maskiner' },
  { href: '/verktyg/forrad', icon: Warehouse, label: 'Förråd', needs: 'disk' },
  { href: '/verktyg/servicebilar', icon: Car, label: 'Servicebilar' },
  { href: '/verktyg/forbrukning', icon: Boxes, label: 'Förbrukning' },
  { href: '/verktyg/projekt', icon: FolderKanban, label: 'Projekt' },
  { href: '/verktyg/personal', icon: Users, label: 'Personal' },
  { href: '/verktyg/handelser', icon: History, label: 'Händelser' },
  { href: '/verktyg/etiketter', icon: QrCode, label: 'QR-etiketter', needs: 'etiketter' },
];

// One settings page for the whole company (profile, company details, users, integrations and
// the tool register's own tab). Rental already lists it; a tools-only company gets it here.
const settingsItem: NavItem = { href: '/settings', icon: Settings, label: 'Inställningar' };

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<{ full_name: string | null; role: string | null; organization_id: string | null } | null>(null);
  const { isOpen, close } = useMobileNav();
  const products = useProducts((s) => s.products);
  const loadProducts = useProducts((s) => s.load);
  const superAdmin = useProducts((s) => s.superAdmin);
  const cachedRole = useProducts((s) => s.role);

  useEffect(() => { void loadProducts(); }, [loadProducts]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      if (data.user) {
        supabase.from('profiles').select('full_name, role, organization_id').eq('id', data.user.id).single()
          .then(({ data: p }) => setProfile(p));
      }
    });
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearProductsCache();
    window.location.href = '/login';
  };

  const displayName = profile?.full_name || user?.email || '';
  const initials = displayName.charAt(0).toUpperCase() || '?';
  const roleLabel = ROLE_LABELS[profile?.role ?? ''] ?? 'Säljare';
  const rental = products.includes('uthyrning');
  const tools = products.includes('verktyg');
  const role = profile?.role ?? cachedRole;
  const forrad = useVerktyg((s) => s.forrad);
  const sections: { title: string | null; items: NavItem[] }[] = [
    ...(rental ? [{ title: null, items: navItems }] : []),
    ...(tools ? [{
      title: rental ? 'Verktyg' : null,
      items: [...verktygItems.filter((i) => !i.needs || may(role, superAdmin, forrad, i.needs)), ...(rental ? [] : [settingsItem])],
    }] : []),
  ];

  return (
    <aside className={`
      flex flex-col w-[232px] bg-[#0B1120] border-r border-white/[0.06] shrink-0
      fixed inset-y-0 left-0 z-50 h-full
      transition-transform duration-200 ease-in-out
      md:static md:translate-x-0
      ${isOpen ? 'translate-x-0' : '-translate-x-full'}
    `}>
      {/* Logo + mobile close */}
      <div className="flex items-center justify-between px-5 h-[56px] border-b border-white/[0.06] shrink-0">
        <Link
          href="/"
          onClick={close}
          className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
        >
          <Logo size={28} />
          <span className="text-[14px] font-semibold text-white tracking-tight">FleetOS</span>
        </Link>
        <button
          onClick={close}
          className="md:hidden p-1 rounded-lg text-slate-500 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          aria-label="Stäng meny"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 px-2.5 space-y-px overflow-y-auto">
        {sections.map((section) => (
          <div key={section.title ?? 'main'} className={section.title ? 'pt-4' : ''}>
            {section.title && (
              <p className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#4B5568]">{section.title}</p>
            )}
            {section.items.map(({ href, icon: Icon, label, exact }) => {
              const isActive = pathname === href || (!exact && href !== '/dashboard' && pathname.startsWith(href + '/'));
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={close}
                  className={`relative flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[13px] font-medium transition-all duration-150 cursor-pointer group ${
                    isActive
                      ? 'text-white bg-white/[0.09]'
                      : 'text-[#8B95A8] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-blue-500 rounded-r-full" />
                  )}
                  <Icon
                    className={`w-[15px] h-[15px] shrink-0 transition-colors ${
                      isActive ? 'text-blue-400' : 'text-[#4B5568] group-hover:text-[#8B95A8]'
                    }`}
                  />
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div className="border-t border-white/[0.06] p-2.5">
        {user && (
          <OrgSwitcher
            userId={user.id}
            activeOrgId={profile?.organization_id ?? null}
            displayName={displayName}
            initials={initials}
            roleLabel={roleLabel}
          />
        )}
        <button
          onClick={handleLogout}
          className="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-[13px] text-[#4B5568] hover:text-white hover:bg-white/[0.05] transition-all cursor-pointer"
        >
          <LogOut className="w-[15px] h-[15px]" />
          Logga ut
        </button>
      </div>
    </aside>
  );
}
