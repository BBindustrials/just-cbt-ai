import { supabase } from './supabaseClient';
import { Institution, InviteLink, PlatformAdminStats } from '../../types';

export interface CreateInstitutionData {
  name: string;
  abbreviation: string;
  type: 'secondary' | 'university' | 'polytechnic' | 'college';
  adminEmail: string;
  adminFirstName: string;
  adminLastName: string;
}

export interface CreateInviteLinkData {
  institutionId: string;
  expiresInDays?: number; // Default: 7
}

export const platformAdminService = {
  // Institution Management
  async createInstitution(data: CreateInstitutionData): Promise<Institution> {
    const { data: institution, error } = await supabase
      .from('institutions')
      .insert({
        name: data.name,
        abbreviation: data.abbreviation.toUpperCase(),
        type: data.type,
        created_by: (await supabase.auth.getUser()).data.user?.id,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to create institution: ${error.message}`);
    return institution;
  },

  async getInstitutions(): Promise<Institution[]> {
    const { data, error } = await supabase
      .from('institutions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to fetch institutions: ${error.message}`);
    return data || [];
  },

  async getInstitutionById(id: string): Promise<Institution> {
    const { data, error } = await supabase
      .from('institutions')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw new Error(`Failed to fetch institution: ${error.message}`);
    return data;
  },

  async updateInstitution(id: string, updates: Partial<Institution>): Promise<Institution> {
    const { data, error } = await supabase
      .from('institutions')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(`Failed to update institution: ${error.message}`);
    return data;
  },

  async toggleInstitutionStatus(id: string, isActive: boolean): Promise<void> {
    const { error } = await supabase
      .from('institutions')
      .update({ is_active: isActive })
      .eq('id', id);

    if (error) throw new Error(`Failed to update institution status: ${error.message}`);
  },

  // Invite Link Management
  async generateInviteLink(data: CreateInviteLinkData): Promise<InviteLink> {
    const expiresInDays = data.expiresInDays || 7;
    const inviteCode = this.generateInviteCode();
    const fullLink = `justcbt-institution-admin-invite-${inviteCode}`;

    const { data: inviteLink, error } = await supabase
      .from('invite_links')
      .insert({
        institution_id: data.institutionId,
        invite_code: inviteCode,
        full_link: fullLink,
        created_by: (await supabase.auth.getUser()).data.user?.id,
        expires_at: new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to generate invite link: ${error.message}`);
    return inviteLink;
  },

  async getInviteLinks(institutionId?: string): Promise<InviteLink[]> {
    let query = supabase.from('invite_links').select('*');

    if (institutionId) {
      query = query.eq('institution_id', institutionId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to fetch invite links: ${error.message}`);
    return data || [];
  },

  async revokeInviteLink(id: string): Promise<void> {
    const { error } = await supabase
      .from('invite_links')
      .update({ status: 'expired' })
      .eq('id', id);

    if (error) throw new Error(`Failed to revoke invite link: ${error.message}`);
  },

  async regenerateInviteLink(id: string): Promise<InviteLink> {
    // First, revoke the old link
    await this.revokeInviteLink(id);

    // Then get the institution ID
    const { data: oldLink } = await supabase
      .from('invite_links')
      .select('institution_id')
      .eq('id', id)
      .single();

    if (!oldLink) throw new Error('Invite link not found');

    // Generate a new link for the same institution
    return this.generateInviteLink({
      institutionId: oldLink.institution_id,
      expiresInDays: 7,
    });
  },

  // Analytics / Stats
  async getPlatformStats(): Promise<PlatformAdminStats> {
    const [
      { count: institutionsCount },
      { count: usersCount },
      { count: inviteLinksCount },
      { count: activeInstitutionsCount },
    ] = await Promise.all([
      supabase.from('institutions').select('*', { count: 'exact', head: true }),
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('invite_links').select('*', { count: 'exact', head: true }),
      supabase.from('institutions').select('*', { count: 'exact', head: true }).eq('is_active', true),
    ]);

    return {
      totalInstitutions: institutionsCount || 0,
      totalUsers: usersCount || 0,
      totalInviteLinks: inviteLinksCount || 0,
      activeInstitutions: activeInstitutionsCount || 0,
    };
  },

  // Helper Methods
  generateInviteCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  },

  async logAuditEvent(userId: string, action: string, resourceType?: string, resourceId?: string, details?: any): Promise<void> {
    const { error } = await supabase
      .from('audit_logs')
      .insert({
        user_id: userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        details,
      });

    if (error) console.error('Failed to log audit event:', error);
  },
};