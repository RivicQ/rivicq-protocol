'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MailPlus, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import { ASSIGNABLE_ROLES, ROLE_LABELS, type EnterpriseUser, type Role } from '../types';
import { CopyField, Empty, ErrorNote, FormCard, LoadingBlock, NotPermitted, Table } from '../ui';

export function TeamSection() {
  const { can, session } = useEnterprise();
  const canRead = can('member.read');
  const canManage = can('member.manage');
  const [members, setMembers] = useState<EnterpriseUser[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('developer');
  const [invite, setInvite] = useState<{ email: string; url: string; expiresAt: string } | null>(null);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ members: EnterpriseUser[] }>('/members');
      setMembers(data.members);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <NotPermitted permission="member.read" />;

  const inviteMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    setInvite(null);
    try {
      const result = await api<{ user: EnterpriseUser; inviteToken: string; expiresAt: string }>('/members', {
        method: 'POST',
        body: { email, name, role },
      });
      setInvite({
        email: result.user.email,
        url: `${window.location.origin}/enterprise/invite?token=${encodeURIComponent(result.inviteToken)}`,
        expiresAt: result.expiresAt,
      });
      setEmail('');
      setName('');
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (member: EnterpriseUser, nextRole: Role) => {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/members/${member.id}`, { method: 'PATCH', body: { role: nextRole } });
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (member: EnterpriseUser) => {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/members/${member.id}`, { method: 'PATCH', body: { status: member.status === 'active' ? 'disabled' : 'active' } });
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Roles separate duties: owners and admins manage the organisation; security admins manage keys and access; auditor accounts are
          read-only. Nobody can grant a role above their own.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}

      {invite ? (
        <FormCard title={`Invitation for ${invite.email}`} description="Send this single-use link to your colleague through a trusted channel. The token is shown once and expires automatically." tone="warning">
          <CopyField label="Invitation link" value={invite.url} />
          <div className="text-2xs text-muted">Expires {new Date(invite.expiresAt).toLocaleString()}</div>
          <Button type="button" size="sm" variant="secondary" onClick={() => setInvite(null)}>
            Hide invitation
          </Button>
        </FormCard>
      ) : null}

      {loading && !members ? <LoadingBlock label="Loading team members…" /> : null}

      {members ? (
        <Card>
          <CardHeader title="Members" description={`${members.length} member(s)`} />
          {members.length === 0 ? (
            <Empty>No members found.</Empty>
          ) : (
            <Table headers={['Member', 'Status', 'Role', 'Last sign-in', 'Joined', 'Actions']}>
              {members.map((member) => {
                const isSelf = member.id === session?.user.id;
                const roleOptions: Role[] = member.role === 'owner' && !ASSIGNABLE_ROLES.includes('owner') ? ['owner', ...ASSIGNABLE_ROLES] : ASSIGNABLE_ROLES;
                return (
                  <tr key={member.id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">
                        {member.name} {isSelf ? <span className="text-2xs font-normal text-faint">(you)</span> : null}
                      </div>
                      <div className="text-2xs text-muted">{member.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={member.status === 'active' ? 'success' : member.status === 'invited' ? 'warning' : 'danger'}>{member.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <Select
                          aria-label={`Role for ${member.email}`}
                          value={member.role}
                          onChange={(event) => void changeRole(member, event.target.value as Role)}
                          disabled={busy}
                          className="max-w-[180px]"
                        >
                          {roleOptions.map((item) => (
                            <option key={item} value={item}>
                              {ROLE_LABELS[item]}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        ROLE_LABELS[member.role]
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{member.lastLoginAt ? new Date(member.lastLoginAt).toLocaleString() : 'never'}</td>
                    <td className="px-4 py-3 text-muted">{new Date(member.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      {canManage && !isSelf && member.status !== 'invited' ? (
                        <Button type="button" size="sm" variant={member.status === 'active' ? 'danger' : 'secondary'} onClick={() => void toggleStatus(member)} disabled={busy}>
                          {member.status === 'active' ? 'Disable' : 'Enable'}
                        </Button>
                      ) : (
                        <span className="text-2xs text-faint">{member.status === 'invited' ? 'awaiting acceptance' : '—'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      ) : null}

      {canManage ? (
        <FormCard title="Invite member" description="Creates a pending account with a single-use invitation link. Invitees choose their own password when accepting.">
          <form onSubmit={(event) => void inviteMember(event)} className="grid gap-4 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end">
            <Field label="Email" htmlFor="invite-email">
              <Input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="colleague@company.example" />
            </Field>
            <Field label="Name" htmlFor="invite-name">
              <Input id="invite-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} placeholder="Grace Hopper" />
            </Field>
            <Field label="Role" htmlFor="invite-role">
              <Select id="invite-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
                {ASSIGNABLE_ROLES.map((item) => (
                  <option key={item} value={item}>
                    {ROLE_LABELS[item]}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" variant="primary" disabled={busy}>
              <MailPlus className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Create invitation'}
            </Button>
          </form>
        </FormCard>
      ) : (
        <div className="text-2xs text-faint">Your role can view members but not invite, re-role or disable them.</div>
      )}
    </div>
  );
}
