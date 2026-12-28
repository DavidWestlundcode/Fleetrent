'use client';
import { useState, useEffect, useCallback } from 'react';
import { Save, User, Building2, Globe, Mail, Loader2, CheckCircle2, XCircle, Link2, Link2Off, Shield, Phone, Pencil, Lock, Wrench, Users } from 'lucide-react';
import Link from 'next/link';
import Header from '@/components/layout/Header';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { createClient } from '@/lib/supabase/client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { useStore } from '@/store';
import { useProducts } from '@/lib/products';
import { FortnoxProjectImport, VerktygDataCard, VerktygSettings } from '@/components/verktyg/settings';
import { RolesOverview } from '@/components/verktyg/RolesOverview';
import { OrgLogoSettings } from '@/components/layout/OrgLogo';
import { NON_ADMIN_ROLES, ROLE_LABEL, TOOL_ROLES, may } from '@/lib/verktyg/roles';
import { useVerktyg } from '@/lib/verktyg/store';

const inputClass = 'w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white';

const TABS = [
  { id: 'profile', label: 'Min profil', icon: User },
  { id: 'company', label: 'Företagsinformation', icon: Building2 },
  { id: 'users', label: 'Användare', icon: Users },
  { id: 'verktyg', label: 'Verktyg', icon: Wrench },
  { id: 'integrations', label: 'Integrationer', icon: Globe },
] as const;

type Tab = (typeof TABS)[number]['id'];

/** Only for companies with rental. FleetOS Verktyg on its own does not use Fortnox. */
function FortnoxCard({ verktyg, canImportProjects }: { verktyg: boolean; canImportProjects: boolean }) {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'connected' | 'disconnected'>('loading');
  const [connectedAt, setConnectedAt] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);

  const loadStatus = useCallback(async () => {
    const res = await fetch('/api/fortnox/status');
    const data = await res.json();
    setStatus(data.connected ? 'connected' : 'disconnected');
    setConnectedAt(data.connectedAt);
  }, []);

  useEffect(() => {
    loadStatus();
    const success = searchParams.get('success');
    const error = searchParams.get('error');
    if (success === 'fortnox_connected') setFeedback({ type: 'success', msg: 'Fortnox ansluten!' });
    if (error === 'fortnox_denied') setFeedback({ type: 'error', msg: 'Åtkomst nekad av Fortnox.' });
    if (error === 'token_exchange') setFeedback({ type: 'error', msg: 'Kunde inte hämta token från Fortnox.' });
    if (error === 'fortnox_not_configured') setFeedback({ type: 'error', msg: 'FORTNOX_CLIENT_ID saknas i miljövariabler.' });
  }, [loadStatus, searchParams]);

  const handleDisconnect = async () => {
    setShowDisconnectConfirm(false);
    setDisconnecting(true);
    await fetch('/api/fortnox/disconnect', { method: 'POST' });
    setStatus('disconnected');
    setConnectedAt(null);
    setDisconnecting(false);
    setFeedback({ type: 'success', msg: 'Fortnox frånkopplat.' });
  };

  return (
    <div className="border border-slate-200/80 rounded-2xl shadow-sm p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#00a651]/10 flex items-center justify-center shrink-0">
            <span className="text-[#00a651] font-bold text-sm">FX</span>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">Fortnox</p>
            <p className="text-xs text-slate-500">
              {verktyg
                ? 'Ordrar vid fakturering och projekt till verktygsregistret'
                : 'Skapa ordrar automatiskt i Fortnox vid fakturering'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
          {status === 'connected' && (
            <>
              <span className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Ansluten
              </span>
              <button
                onClick={() => setShowDisconnectConfirm(true)}
                disabled={disconnecting}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Link2Off className="w-3.5 h-3.5" />
                {disconnecting ? 'Kopplar bort...' : 'Koppla bort'}
              </button>
            </>
          )}
          {status === 'disconnected' && (
            <a
              href="/api/fortnox/auth"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#00a651] rounded-lg hover:bg-[#009046] transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              Anslut Fortnox
            </a>
          )}
        </div>
      </div>
      {status === 'connected' && connectedAt && (
        <p className="mt-3 text-xs text-slate-400">
          Ansluten {new Date(connectedAt).toLocaleDateString('sv-SE', { dateStyle: 'long' })}
        </p>
      )}
      {status === 'connected' && verktyg && <FortnoxProjectImport canImport={canImportProjects} />}
      {feedback && (
        <div className={`mt-3 flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${
          feedback.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          {feedback.msg}
        </div>
      )}
      <ConfirmDialog
        open={showDisconnectConfirm}
        title="Koppla bort Fortnox"
        message="Koppla bort Fortnox-integrationen? Ordrar kommer inte längre skickas dit automatiskt."
        confirmLabel="Koppla bort"
        onConfirm={handleDisconnect}
        onCancel={() => setShowDisconnectConfirm(false)}
      />
    </div>
  );
}

type OrgForm = {
  name: string;
  orgNumber: string;
  email: string;
  phone: string;
  address: string;
  postalCity: string;
  standardTerms: string;
};

type Member = {
  id: string;
  fullName: string;
  role: string;
};

function SettingsInner() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const t = searchParams.get('tab');
    return TABS.some((x) => x.id === t) ? (t as Tab) : 'profile';
  });
  const [currentUser, setCurrentUser] = useState<SupabaseUser | null>(null);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgLoading, setOrgLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberRole, setEditMemberRole] = useState('saljare');
  const hasVerktyg = useProducts((s) => s.products.includes('verktyg'));
  const hasRental = useProducts((s) => s.products.includes('uthyrning'));
  const superAdmin = useProducts((s) => s.superAdmin);
  const [editMemberSaving, setEditMemberSaving] = useState(false);
  const [editMemberError, setEditMemberError] = useState('');
  const [roleSavingId, setRoleSavingId] = useState<string | null>(null);
  const [roleMessage, setRoleMessage] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [confirmAdmin, setConfirmAdmin] = useState<Member | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [inviteError, setInviteError] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [inviteEmailSent, setInviteEmailSent] = useState(false);
  const [inviteGrantedExisting, setInviteGrantedExisting] = useState(false);
  const [invitedEmailAddress, setInvitedEmailAddress] = useState('');
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createStatus, setCreateStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [createError, setCreateError] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCostCenter, setProfileCostCenter] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [spKey, setSpKey] = useState('');
  const [spKeySaving, setSpKeySaving] = useState(false);
  const [spKeySaved, setSpKeySaved] = useState(false);
  const [spCustomerNo, setSpCustomerNo] = useState('');
  const [spCustomerNoSaving, setSpCustomerNoSaving] = useState(false);
  const [spCustomerNoSaved, setSpCustomerNoSaved] = useState(false);
  const [spSyncing, setSpSyncing] = useState(false);
  const [spSyncResult, setSpSyncResult] = useState<{ machinesImported: number; customersImported: number; debug?: Record<string, unknown> } | null>(null);
  const [spLastSync, setSpLastSync] = useState<string | null>(null);
  const [spSyncError, setSpSyncError] = useState('');
  const [spOrgId, setSpOrgId] = useState<string | null>(null);

  const { userId, maxUsers } = useStore();
  const isAdmin = currentUserRole === 'admin';
  const tabs = TABS
    .filter((t) => t.id !== 'verktyg' || hasVerktyg)
    .map((t) => (t.id === 'integrations' && !hasRental ? { ...t, label: 'Import och export' } : t));
  // Tools-only companies change role directly in the member list. With rental the pencil does it.
  const toolsOnly = hasVerktyg && !hasRental;
  const forrad = useVerktyg((s) => s.forrad);
  const fullAdmin = isAdmin || superAdmin;
  const mayChangeRoles = may(currentUserRole, superAdmin, forrad, 'inloggningar');
  // Förråd can be let in to change roles, but never to or from admin.
  const roleChoices = TOOL_ROLES.filter((r) => fullAdmin || NON_ADMIN_ROLES.includes(r));
  const atUserLimit = members.length >= maxUsers;

  const [org, setOrg] = useState<OrgForm>({
    name: '',
    orgNumber: '',
    email: '',
    phone: '',
    address: '',
    postalCity: '',
    standardTerms: '',
  });

  // organization_members and profiles don't share a direct FK (both point to
  // auth.users independently), so this can't be embedded in one query — fetch
  // member ids for this org, then look up their profiles. This also means
  // someone who has since switched their active org elsewhere still shows up
  // here, since membership (not "currently active org") is what determines
  // who belongs to a team. Reused both on initial load and right after a
  // successful invite, so a newly added member appears immediately.
  const reloadMembers = async (oid: string) => {
    const supabase = createClient();
    const { data: memberRows } = await supabase.from('organization_members').select('user_id').eq('organization_id', oid);
    const memberIds = (memberRows ?? []).map((r) => r.user_id as string);
    const { data: profileRows } = memberIds.length
      ? await supabase.from('profiles').select('id, full_name, role').in('id', memberIds)
      : { data: [] as { id: string; full_name: string | null; role: string | null }[] };

    setMembers(
      (profileRows ?? []).map((r) => ({
        id: r.id as string,
        fullName: (r.full_name as string) || '(Ej namngivet)',
        role: (r.role as string) || 'saljare',
      }))
    );
  };

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      if (!user) { setOrgLoading(false); return; }

      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id, full_name, phone, cost_center, role')
        .eq('id', user.id)
        .single();

      setProfileName((profile?.full_name as string) ?? '');
      setProfilePhone((profile?.phone as string) ?? '');
      setProfileCostCenter((profile?.cost_center as string) ?? '');
      setCurrentUserRole((profile?.role as string) ?? null);

      const oid = profile?.organization_id as string | null;
      setOrgId(oid);

      if (oid) {
        const [orgRes] = await Promise.all([
          supabase.from('organizations').select('*').eq('id', oid).single(),
          reloadMembers(oid),
        ]);

        if (orgRes.data) {
          const d = orgRes.data as Record<string, string>;
          setOrg({
            name: d.name ?? '',
            orgNumber: d.org_number ?? '',
            email: d.email ?? '',
            phone: d.phone ?? '',
            address: d.address ?? '',
            postalCity: d.postal_city ?? '',
            standardTerms: d.standard_terms ?? '',
          });
          setSpKey(d.sp_integration_key ?? '');
          setSpCustomerNo(d.sp_customer_no ?? '');
          setSpLastSync(d.sp_last_sync ?? null);
          setSpOrgId(oid);
        }
      }

      setOrgLoading(false);
    };
    load();
  }, []);

  // Poll sp_last_sync every 60 seconds so UI reflects cron updates automatically
  useEffect(() => {
    if (!spOrgId) return;
    const interval = setInterval(async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('organizations')
        .select('sp_last_sync')
        .eq('id', spOrgId)
        .single();
      if (data?.sp_last_sync) setSpLastSync(data.sp_last_sync as string);
    }, 60_000);
    return () => clearInterval(interval);
  }, [spOrgId]);

  const handleSave = async () => {
    if (!orgId) return;
    setSaving(true);
    setSaveError('');
    const supabase = createClient();
    const { error } = await supabase
      .from('organizations')
      .update({
        name: org.name,
        org_number: org.orgNumber,
        email: org.email,
        phone: org.phone,
        address: org.address,
        postal_city: org.postalCity,
        standard_terms: org.standardTerms,
      })
      .eq('id', orgId);

    setSaving(false);
    if (error) {
      setSaveError('Kunde inte spara. Försök igen.');
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  const handleSaveSpKey = async () => {
    if (!orgId) return;
    setSpKeySaving(true);
    const supabase = createClient();
    const trimmedKey = spKey.trim();
    const { error } = await supabase.from('organizations').update({ sp_integration_key: trimmedKey || null }).eq('id', orgId);
    setSpKeySaving(false);
    if (error) { setSpSyncError(`Kunde inte spara nyckel: ${error.message}`); return; }
    setSpKey(trimmedKey);
    setSpKeySaved(true);
    setTimeout(() => setSpKeySaved(false), 2000);
  };

  const handleSaveSpCustomerNo = async () => {
    if (!orgId) return;
    setSpCustomerNoSaving(true);
    const supabase = createClient();
    await supabase.from('organizations').update({ sp_customer_no: spCustomerNo || null }).eq('id', orgId);
    setSpCustomerNoSaving(false);
    setSpCustomerNoSaved(true);
    setTimeout(() => setSpCustomerNoSaved(false), 2000);
  };

  const handleSpSync = async (force = false) => {
    setSpSyncing(true);
    setSpSyncError('');
    setSpSyncResult(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 180000);
    try {
      const res = await fetch('/api/serviceprotokoll/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) { setSpSyncError(data.error ?? 'Synken misslyckades'); return; }
      setSpSyncResult({ machinesImported: data.machinesImported, customersImported: data.customersImported, debug: data.debug });
      if (data.errors?.length) setSpSyncError(data.errors.slice(0, 3).join(' | '));
      setSpLastSync(new Date().toISOString());
      // Refresh store so new customers/data shows immediately
      await useStore.getState().initialize();
    } catch (e) {
      setSpSyncError(e instanceof Error && e.name === 'AbortError' ? 'Synken tog för lång tid – försök igen' : 'Nätverksfel – försök igen');
    } finally {
      clearTimeout(timeout);
      setSpSyncing(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteStatus('loading');
    setInviteError('');
    try {
      const res = await fetch('/api/invite-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setInviteStatus('success');
      setInviteLink(data.link ?? '');
      setInviteEmailSent(!!data.emailSent);
      setInviteGrantedExisting(!!data.grantedExisting);
      setInvitedEmailAddress(inviteEmail);
      setInviteEmail('');
      if (orgId) reloadMembers(orgId);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Något gick fel');
      setInviteStatus('error');
    }
  };

  const startEditingMember = (m: Member) => {
    setEditingMemberId(m.id);
    setEditMemberName(m.fullName === '(Ej namngivet)' ? '' : m.fullName);
    setEditMemberRole(m.role);
    setEditMemberError('');
  };

  const changeRole = async (m: Member, role: string) => {
    setConfirmAdmin(null);
    setRoleSavingId(m.id);
    setRoleMessage(null);
    try {
      const res = await fetch('/api/verktyg/inloggning', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: m.id, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRoleMessage({ id: m.id, ok: false, text: data.error || 'Rollen kunde inte ändras. Försök igen.' });
        return;
      }
      setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, role } : x)));
      useVerktyg.setState((s) => ({ accountRoles: { ...s.accountRoles, [m.id]: role } }));
      setRoleMessage({ id: m.id, ok: true, text: `Sparat. ${m.fullName} har nu rollen ${ROLE_LABEL[role]}.` });
    } catch {
      setRoleMessage({ id: m.id, ok: false, text: 'Ingen kontakt med servern. Försök igen.' });
    } finally {
      setRoleSavingId(null);
    }
  };

  const handleSaveMember = async (memberId: string) => {
    setEditMemberSaving(true);
    setEditMemberError('');
    try {
      const res = await fetch('/api/update-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: memberId, fullName: editMemberName, role: editMemberRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMembers((prev) => prev.map((m) => m.id === memberId ? { ...m, fullName: editMemberName || '(Ej namngivet)', role: editMemberRole } : m));
      setEditingMemberId(null);
    } catch (err) {
      setEditMemberError(err instanceof Error ? err.message : 'Något gick fel');
    } finally {
      setEditMemberSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('profiles').update({
        full_name: profileName,
        phone: profilePhone,
        cost_center: profileCostCenter || null,
      }).eq('id', user.id);
    }
    setProfileSaving(false);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2500);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateStatus('loading');
    setCreateError('');
    try {
      const res = await fetch('/api/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: createEmail, password: createPassword, fullName: createName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCreateStatus('success');
      setCreateName('');
      setCreateEmail('');
      setCreatePassword('');
      setTimeout(() => setCreateStatus('idle'), 4000);
      if (orgId) reloadMembers(orgId);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Något gick fel');
      setCreateStatus('error');
    }
  };

  const setField = (field: keyof OrgForm, value: string) =>
    setOrg((p) => ({ ...p, [field]: value }));

  return (
    <div className="flex flex-col flex-1 overflow-auto">
      <Header title="Inställningar" />

      <div className="flex-1 p-3 sm:p-6">
        <div className="flex flex-col md:flex-row gap-4 md:gap-6 max-w-5xl mx-auto">
          {/* Sidebar Nav */}
          <div className="md:w-48 shrink-0">
            <nav className="flex md:block gap-1 md:space-y-1 overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-2.5 shrink-0 md:w-full whitespace-nowrap px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === id ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </nav>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 space-y-6">

            {/* ---- MIN PROFIL ---- */}
            {activeTab === 'profile' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
                <h2 className="font-semibold text-slate-900 mb-1">Min profil</h2>
                <p className="text-sm text-slate-500 mb-6">Uppdatera dina personliga uppgifter.</p>
                <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
                  {currentUser?.email && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">E-postadress</label>
                      <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-500">
                        <Mail className="w-4 h-4 shrink-0" />
                        {currentUser.email}
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Namn</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        placeholder="Ditt namn"
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Telefonnummer</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="+46 70 000 00 00"
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                  {hasRental && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Kostnadsställe (Fortnox)</label>
                    <input
                      type="text"
                      value={profileCostCenter}
                      onChange={(e) => setProfileCostCenter(e.target.value)}
                      placeholder="T.ex. 100"
                      className={inputClass}
                    />
                    <p className="text-xs text-slate-400 mt-1">Sätts automatiskt på Fortnox-order du skickar in.</p>
                  </div>
                  )}
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {profileSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Spara profil
                    </button>
                    {profileSaved && (
                      <span className="flex items-center gap-1.5 text-emerald-600 text-sm">
                        <CheckCircle2 className="w-4 h-4" /> Sparat!
                      </span>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* ---- FÖRETAGSINFORMATION ---- */}
            {activeTab === 'company' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
                <h2 className="font-semibold text-slate-900 mb-4">Företagsinformation</h2>

                {orgLoading ? (
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" /> Laddar...
                  </div>
                ) : (
                  <>
                    {!isAdmin && (
                      <div className="mb-4 flex items-center gap-2 text-sm text-slate-500 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg">
                        <Shield className="w-4 h-4 shrink-0" /> Endast admins kan redigera företagsuppgifter.
                      </div>
                    )}
                    <OrgLogoSettings isAdmin={isAdmin} companyName={org.name} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">Företagsnamn</label>
                        <input disabled={!isAdmin} value={org.name} onChange={(e) => setField('name', e.target.value)} className={inputClass} placeholder="Ert företagsnamn" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">Organisationsnummer</label>
                        <input disabled={!isAdmin} value={org.orgNumber} onChange={(e) => setField('orgNumber', e.target.value)} className={inputClass} placeholder="556000-0000" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">E-post</label>
                        <input disabled={!isAdmin} type="email" value={org.email} onChange={(e) => setField('email', e.target.value)} className={inputClass} placeholder="info@ertforetag.se" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">Telefon</label>
                        <input disabled={!isAdmin} value={org.phone} onChange={(e) => setField('phone', e.target.value)} className={inputClass} placeholder="08-123 45 67" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">Adress</label>
                        <input disabled={!isAdmin} value={org.address} onChange={(e) => setField('address', e.target.value)} className={inputClass} placeholder="Industrivägen 1" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">Postnummer och ort</label>
                        <input disabled={!isAdmin} value={org.postalCity} onChange={(e) => setField('postalCity', e.target.value)} className={inputClass} placeholder="141 50 Huddinge" />
                      </div>
                    </div>
                    {hasRental && (
                    <div className="mt-4">
                      <label className="block text-xs font-medium text-slate-600 mb-1.5">Standardvillkor</label>
                      <textarea
                        disabled={!isAdmin}
                        value={org.standardTerms}
                        onChange={(e) => setField('standardTerms', e.target.value)}
                        className={`${inputClass} resize-none`}
                        rows={4}
                        placeholder="Era standardvillkor för maskinuthyrning..."
                      />
                    </div>
                    )}
                    {hasVerktyg && (
                      <p className="mt-4 text-xs text-slate-400">Företagsnamnet står på QR-etiketterna till verktygen.</p>
                    )}
                    {saveError && (
                      <div className="mt-3 flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                        <XCircle className="w-4 h-4 shrink-0" /> {saveError}
                      </div>
                    )}
                    {isAdmin && (
                      <div className="mt-4 flex justify-end">
                        <button
                          onClick={handleSave}
                          disabled={saving}
                          className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          {saved ? 'Sparat!' : saving ? 'Sparar...' : 'Spara ändringar'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ---- ANVÄNDARE ---- */}
            {activeTab === 'users' && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-semibold text-slate-900">Teammedlemmar</h2>
                    <span className={`text-xs px-2.5 py-1 rounded-full border ${atUserLimit ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                      {members.length}/{maxUsers} användare
                    </span>
                  </div>
                  {members.length === 0 ? (
                    <p className="text-sm text-slate-400">Inga medlemmar hittades.</p>
                  ) : (
                    <div className="space-y-2">
                      {members.map((m) => {
                        const isSelf = m.id === (userId ?? currentUser?.id);
                        const isEditing = editingMemberId === m.id;
                        return (
                        <div key={m.id} className="p-4 bg-slate-50 rounded-lg">
                          {isEditing ? (
                            <div className="space-y-3">
                              <div className="flex gap-2 flex-wrap">
                                <input
                                  type="text"
                                  value={editMemberName}
                                  onChange={(e) => setEditMemberName(e.target.value)}
                                  placeholder="Namn"
                                  className={`${inputClass} flex-1 min-w-[160px]`}
                                />
                                {!toolsOnly && <select
                                  value={editMemberRole}
                                  onChange={(e) => setEditMemberRole(e.target.value)}
                                  className={`${inputClass} w-40`}
                                >
                                  <option value="admin">Admin</option>
                                  {(hasRental || editMemberRole === 'saljare') && <option value="saljare">Säljare</option>}
                                  {(hasRental || editMemberRole === 'verkstad') && <option value="verkstad">Verkstad</option>}
                                  {(hasVerktyg || editMemberRole === 'forrad') && <option value="forrad">Förråd (verktyg)</option>}
                                  {(hasVerktyg || editMemberRole === 'tekniker') && <option value="tekniker">Tekniker (verktyg)</option>}
                                </select>}
                              </div>
                              {editMemberError && <p className="text-xs text-red-600">{editMemberError}</p>}
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveMember(m.id)}
                                  disabled={editMemberSaving}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                                >
                                  {editMemberSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                                  Spara
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMemberId(null)}
                                  className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                >
                                  Avbryt
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-semibold shrink-0">
                                  {m.fullName.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-slate-800">
                                    {m.fullName}
                                    {isSelf && (
                                      <span className="ml-2 text-xs text-blue-600">(Du)</span>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {toolsOnly && mayChangeRoles && !isSelf && (fullAdmin || NON_ADMIN_ROLES.includes(m.role)) ? (
                                  <>
                                    {roleSavingId === m.id && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" aria-hidden />}
                                    <select
                                      value={m.role}
                                      onChange={(e) => (e.target.value === 'admin' ? setConfirmAdmin(m) : changeRole(m, e.target.value))}
                                      disabled={roleSavingId !== null}
                                      aria-label={`Roll för ${m.fullName}`}
                                      className="px-2.5 py-1.5 text-[13px] font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                                    >
                                      {!TOOL_ROLES.some((r) => r === m.role) && <option value={m.role} disabled>{ROLE_LABEL[m.role] ?? m.role}</option>}
                                      {roleChoices.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                                    </select>
                                  </>
                                ) : (
                                <>
                                {m.role === 'admin' && (
                                  <Shield className="w-3.5 h-3.5 text-blue-500" />
                                )}
                                <span className={`text-xs px-2.5 py-1 rounded-full border ${
                                  m.role === 'admin'
                                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                                    : m.role === 'verkstad'
                                    ? 'bg-orange-50 border-orange-200 text-orange-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}>
                                  {ROLE_LABEL[m.role] ?? m.role}
                                </span>
                                </>
                                )}
                                {isAdmin && !isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => startEditingMember(m)}
                                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                                    aria-label={toolsOnly ? `Ändra namn på ${m.fullName}` : 'Redigera medlem'}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div aria-live="polite">
                              {roleMessage?.id === m.id && (
                                <p className={`mt-1.5 pl-12 text-xs font-medium ${roleMessage.ok ? 'text-emerald-700' : 'text-red-600'}`}>{roleMessage.text}</p>
                              )}
                            </div>
                            </>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {hasVerktyg && <RolesOverview myRole={currentUserRole} canEdit={fullAdmin} />}

                {isAdmin && hasVerktyg && (
                  <div className="flex gap-3 bg-blue-50/60 border border-blue-100 rounded-2xl p-4 text-sm text-slate-600">
                    <Wrench className="w-4 h-4 mt-0.5 shrink-0 text-blue-600" aria-hidden />
                    <p>
                      Alla användare här finns automatiskt med under{' '}
                      <Link href="/verktyg/personal" className="font-medium text-blue-700 hover:underline">Verktyg → Personal</Link>,
                      så att uttag och verktyg registreras på rätt namn. Där kan du också lägga upp personal som inte behöver någon inloggning.
                      {!hasRental && ' Nya användare här får rollen Tekniker, som du kan ändra.'}
                    </p>
                  </div>
                )}

                {isAdmin && (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
                  <h2 className="font-semibold text-slate-900 mb-1">Bjud in medarbetare</h2>
                  <p className="text-sm text-slate-500 mb-4">De får ett e-postmeddelande med en länk för att skapa sitt konto och ansluta till ditt företag.</p>
                  {atUserLimit && (
                    <div className="mb-4 flex items-center gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
                      <Lock className="w-4 h-4 shrink-0" />
                      Ni har nått gränsen på {maxUsers} användare för er plan. Kontakta oss för att utöka er plan.
                    </div>
                  )}
                  <form onSubmit={handleInvite} className={`flex gap-2 ${atUserLimit ? 'opacity-50 pointer-events-none' : ''}`}>
                    <div className="relative flex-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="medarbetare@foretag.se"
                        className="w-full pl-9 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={inviteStatus === 'loading' || atUserLimit}
                      className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {inviteStatus === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Skicka inbjudan
                    </button>
                  </form>
                  {inviteStatus === 'success' && inviteGrantedExisting && (
                    <div className="mt-3 flex items-center gap-2 text-emerald-700 text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      {invitedEmailAddress} har redan ett konto och har fått tillgång till den här organisationen — personen kan växla hit via bolagsväljaren nästa gång de loggar in.
                    </div>
                  )}
                  {inviteStatus === 'success' && !inviteGrantedExisting && inviteLink && (
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-700 text-sm">
                        <CheckCircle2 className="w-4 h-4" />
                        {inviteEmailSent
                          ? `Konto skapat! Inbjudan skickad till ${invitedEmailAddress}.`
                          : 'Konto skapat! E-postutskicket misslyckades — dela länken direkt istället:'}
                      </div>
                      {!inviteEmailSent && (
                        <div className="flex gap-2 items-center">
                          <input
                            readOnly
                            value={inviteLink}
                            className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono truncate"
                          />
                          <button
                            type="button"
                            onClick={() => { navigator.clipboard.writeText(inviteLink); }}
                            className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
                          >
                            Kopiera
                          </button>
                        </div>
                      )}
                      <p className="text-xs text-slate-400">Länken är giltig i 24 timmar. Personen sätter sitt lösenord när de klickar.</p>
                    </div>
                  )}
                  {inviteStatus === 'error' && (
                    <div className="flex items-center gap-2 mt-3 text-red-600 text-sm">
                      <XCircle className="w-4 h-4" /> {inviteError}
                    </div>
                  )}
                </div>
                )}

                {isAdmin && (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
                  <h2 className="font-semibold text-slate-900 mb-1">Skapa användare manuellt</h2>
                  <p className="text-sm text-slate-500 mb-4">Skapa ett konto direkt utan e-postinbjudan. Dela inloggningsuppgifterna med medarbetaren.</p>
                  {atUserLimit && (
                    <div className="mb-4 flex items-center gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
                      <Lock className="w-4 h-4 shrink-0" />
                      Ni har nått gränsen på {maxUsers} användare för er plan. Kontakta oss för att utöka er plan.
                    </div>
                  )}
                  <form onSubmit={handleCreateUser} className={`space-y-3 ${atUserLimit ? 'opacity-50 pointer-events-none' : ''}`}>
                    <input
                      type="text"
                      value={createName}
                      onChange={(e) => setCreateName(e.target.value)}
                      placeholder="Namn (valfritt)"
                      className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="email"
                      required
                      value={createEmail}
                      onChange={(e) => setCreateEmail(e.target.value)}
                      placeholder="E-postadress *"
                      className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        minLength={8}
                        value={createPassword}
                        onChange={(e) => setCreatePassword(e.target.value)}
                        placeholder="Lösenord (minst 8 tecken) *"
                        className="flex-1 px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setCreatePassword(Math.random().toString(36).slice(-10) + 'A1!')}
                        className="px-3 py-2.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
                      >
                        Generera
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={createStatus === 'loading' || atUserLimit}
                      className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {createStatus === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Skapa användare
                    </button>
                  </form>
                  {createStatus === 'success' && (
                    <div className="flex items-center gap-2 mt-3 text-emerald-700 text-sm">
                      <CheckCircle2 className="w-4 h-4" /> Användare skapad! Dela e-post och lösenord med personen.
                    </div>
                  )}
                  {createStatus === 'error' && (
                    <div className="flex items-center gap-2 mt-3 text-red-600 text-sm">
                      <XCircle className="w-4 h-4" /> {createError}
                    </div>
                  )}
                </div>
                )}
              </div>
            )}

            <ConfirmDialog
              open={confirmAdmin !== null}
              title={`Gör ${confirmAdmin?.fullName ?? ''} till admin?`}
              message="En admin kan allt i FleetOS: skapa inloggningar, byta roll på andra och ändra företagets uppgifter."
              confirmLabel="Gör till admin"
              danger={false}
              onConfirm={() => confirmAdmin && changeRole(confirmAdmin, 'admin')}
              onCancel={() => setConfirmAdmin(null)}
            />

            {/* ---- VERKTYG ---- */}
            {activeTab === 'verktyg' && hasVerktyg && <VerktygSettings />}

            {/* ---- INTEGRATIONER ---- */}
            {activeTab === 'integrations' && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
                <h2 className="font-semibold text-slate-900 mb-1">{hasRental ? 'Integrationer' : 'Import och export'}</h2>
                <p className="text-sm text-slate-500 mb-6">{hasRental ? 'Anslut FleetOS till externa system' : 'Flytta data in i och ut ur FleetOS'}</p>
                <div className="space-y-4">
                  {hasRental && (
                    <Suspense fallback={<div className="h-20 bg-slate-50 rounded-xl animate-pulse" />}>
                      <FortnoxCard verktyg={hasVerktyg} canImportProjects={may(currentUserRole, superAdmin, forrad, 'projekt')} />
                    </Suspense>
                  )}

                  {hasVerktyg && <VerktygDataCard canImport={may(currentUserRole, superAdmin, forrad, 'verktyg')} />}

                  {/* Serviceprotokoll */}
                  {hasRental && (
                  <div className="border border-slate-200/80 rounded-2xl shadow-sm p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">Serviceprotokoll</p>
                        <p className="text-xs text-slate-500">Synka maskiner och kunder automatiskt</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={spKey}
                        onChange={(e) => setSpKey(e.target.value)}
                        placeholder="Klistra in din integrationsnyckel"
                        className={inputClass + ' flex-1'}
                      />
                      <button
                        onClick={handleSaveSpKey}
                        disabled={spKeySaving}
                        className="px-4 py-2 text-sm font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 flex items-center gap-2 shrink-0"
                      >
                        {spKeySaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : spKeySaved ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : null}
                        {spKeySaved ? 'Sparad' : 'Spara nyckel'}
                      </button>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500 mb-1.5">Kundnummer i SP (för att hämta era egna maskiner)</p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={spCustomerNo}
                          onChange={(e) => setSpCustomerNo(e.target.value)}
                          placeholder="T.ex. 1234"
                          className={inputClass + ' flex-1'}
                        />
                        <button
                          onClick={handleSaveSpCustomerNo}
                          disabled={spCustomerNoSaving}
                          className="px-4 py-2 text-sm font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 flex items-center gap-2 shrink-0"
                        >
                          {spCustomerNoSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : spCustomerNoSaved ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : null}
                          {spCustomerNoSaved ? 'Sparad' : 'Spara kundnr'}
                        </button>
                      </div>
                    </div>

                    {spKey && (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleSpSync(false)}
                          disabled={spSyncing}
                          className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                        >
                          {spSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                          {spSyncing ? 'Synkar...' : 'Synka nu'}
                        </button>
                        <button
                          onClick={() => handleSpSync(true)}
                          disabled={spSyncing}
                          className="px-4 py-2 text-sm font-medium bg-slate-600 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 flex items-center gap-2"
                          title="Hämtar och uppdaterar alla kunder oavsett när de senast synkades"
                        >
                          Synka om allt
                        </button>
                        {spSyncResult && (
                          <div className="text-sm text-emerald-700 font-medium flex flex-col gap-1">
                            <span>✓ {spSyncResult.machinesImported} maskiner och {spSyncResult.customersImported} kunder importerade</span>
                            {spSyncResult.debug && (
                              <span className="text-xs text-slate-500 font-mono break-all whitespace-pre-wrap">
                                {`kundnr=${String(spSyncResult.debug.spCustomerNo ?? '–')} | ${String(spSyncResult.debug.rawCount ?? 0)} objekt | spId="${String(spSyncResult.debug.firstSpId ?? '–')}" | namn="${String(spSyncResult.debug.firstName ?? '–')}" | hoppade(ingetId=${String(spSyncResult.debug.skippedNoId ?? 0)} finns=${String(spSyncResult.debug.skippedExists ?? 0)}) | borttagna=${String(spSyncResult.debug.removedMachines ?? 0)}\nCustomInfo: ${JSON.stringify(spSyncResult.debug.firstCustomInfo ?? null).slice(0, 400)}\nÅrsfält: ${JSON.stringify(spSyncResult.debug.yearFields ?? {})}\nParsed: ${JSON.stringify(spSyncResult.debug.firstParsedSpecs ?? {})}\nRå (2000 tecken): ${String(spSyncResult.debug.firstRawFull ?? '(saknas)')}${spSyncResult.debug.diagStatus !== undefined ? `\nDiag med kundnr HTTP: ${String(spSyncResult.debug.diagStatus)}\nDiag med kundnr svar: ${String(spSyncResult.debug.diagBody ?? '')}\nDiag utan kundnr HTTP: ${String(spSyncResult.debug.diagBaseStatus ?? '–')}\nDiag utan kundnr svar: ${String(spSyncResult.debug.diagBaseBody ?? '')}` : ''}${spSyncResult.debug.error ? `\nFEL: ${String(spSyncResult.debug.error)}` : ''}`}
                              </span>
                            )}
                          </div>
                        )}
                        {spSyncError && <span className="text-sm text-red-600">{spSyncError}</span>}
                      </div>
                    )}
                    <p className="text-xs text-slate-400">Synkas automatiskt var 30:e minut.</p>

                  </div>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsInner />
    </Suspense>
  );
}
