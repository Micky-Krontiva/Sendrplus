"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Trash2, UserPlus, Users } from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { LoadingState, ErrorState, EmptyState } from "@/components/data-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { useApi } from "@/lib/use-api";
import { inviteTeamMember, listTeamMembers, removeTeamMember, updateTeamMemberRole } from "@/lib/team";
import { formatDate } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import { isBusinessAccount, type TeamMember, type TeamRole } from "@/lib/types";
import { ApiError } from "@/lib/api-client";

const INVITABLE_ROLES: TeamRole[] = ["admin", "developer", "billing"];

export default function TeamPage() {
  const { account } = useAuth();
  const isBusiness = account ? isBusinessAccount(account) : false;

  const fetchMembers = useCallback(
    () => (isBusiness ? listTeamMembers() : Promise.resolve([])),
    [isBusiness]
  );
  const { data: members, loading, error, refetch } = useApi(fetchMembers);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function handleRoleChange(member: TeamMember, role: TeamRole) {
    setUpdatingId(member.id);
    try {
      await updateTeamMemberRole(member.id, role);
      refetch();
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleRemove(member: TeamMember) {
    setUpdatingId(member.id);
    try {
      await removeTeamMember(member.id);
      refetch();
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <>
      <DashboardPageHeader
        title="Team"
        description="Manage business team members and their roles."
        action={
          isBusiness ? (
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" strokeWidth={2.5} />
              Invite member
            </Button>
          ) : undefined
        }
      />
      <div className="p-4 sm:p-8">
        {!isBusiness ? (
          <EmptyState
            icon={Users}
            title="Team management is for business accounts"
            description="Your account is an individual account, which has a single implicit user."
          />
        ) : (
          <>
            {loading && <LoadingState label="Loading team members…" />}
            {!loading && error && <ErrorState message={error} onRetry={refetch} />}
            {!loading && !error && members && members.length === 0 && (
              <EmptyState
                icon={Users}
                title="No team members yet"
                description="Invite a teammate to give them access to this account."
              />
            )}
            {!loading && !error && members && members.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-border bg-white">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 font-medium">Name</th>
                      <th className="px-6 py-3 font-medium">Email</th>
                      <th className="px-6 py-3 font-medium">Role</th>
                      <th className="px-6 py-3 font-medium">Invited</th>
                      <th className="px-6 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {members.map((member) => (
                      <tr key={member.id}>
                        <td className="px-6 py-4 font-medium text-foreground">{member.name}</td>
                        <td className="px-6 py-4 text-muted-foreground">{member.email}</td>
                        <td className="px-6 py-4">
                          {member.role === "owner" ? (
                            <Badge tone="brand">owner</Badge>
                          ) : (
                            <Select
                              className="h-9 w-36"
                              value={member.role}
                              disabled={updatingId === member.id}
                              onChange={(e) => handleRoleChange(member, e.target.value as TeamRole)}
                            >
                              {INVITABLE_ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {role}
                                </option>
                              ))}
                            </Select>
                          )}
                        </td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {formatDate(member.invitedAt)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {member.role !== "owner" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              loading={updatingId === member.id}
                              onClick={() => handleRemove(member)}
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={2} />
                              Remove
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <InviteMemberModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvited={() => {
          setInviteOpen(false);
          refetch();
        }}
      />
    </>
  );
}

function InviteMemberModal({
  open,
  onClose,
  onInvited,
}: {
  open: boolean;
  onClose: () => void;
  onInvited: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("developer");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await inviteTeamMember(email, role);
      setEmail("");
      setRole("developer");
      onInvited();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Invite a team member" description="They'll get an email invite to join this account.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="invite-email">Email</Label>
          <Input
            id="invite-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="invite-role">Role</Label>
          <Select id="invite-role" value={role} onChange={(e) => setRole(e.target.value as TeamRole)}>
            {INVITABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Send invite
          </Button>
        </div>
      </form>
    </Modal>
  );
}
