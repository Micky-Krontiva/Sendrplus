/** OPEN QUESTION: endpoint paths are guesses, unconfirmed against a spec — see api-client.ts. */

import { apiFetch } from "./api-client";
import type { TeamMember, TeamRole } from "./types";

export async function listTeamMembers(): Promise<TeamMember[]> {
  return apiFetch<TeamMember[]>("/v1/team-members");
}

export async function inviteTeamMember(email: string, role: TeamRole): Promise<TeamMember> {
  return apiFetch<TeamMember>("/v1/team-members/invite", {
    method: "POST",
    body: { email, role },
  });
}

export async function updateTeamMemberRole(id: string, role: TeamRole): Promise<TeamMember> {
  return apiFetch<TeamMember>(`/v1/team-members/${id}`, { method: "PATCH", body: { role } });
}

export async function removeTeamMember(id: string): Promise<void> {
  await apiFetch<void>(`/v1/team-members/${id}`, { method: "DELETE" });
}
