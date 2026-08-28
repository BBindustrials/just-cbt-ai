// ============================================
// CORE TYPES - JUST CBT AI
// ============================================

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'platform_admin' | 'institution_admin' | 'teacher' | 'lecturer' | 'student';
  institutionId?: string;
  department?: string;
  faculty?: string;
  avatarUrl?: string;
  phone?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Institution {
  id: string;
  name: string;
  abbreviation: string;
  type: 'secondary' | 'university' | 'polytechnic' | 'college';
  subscriptionPlan?: string;
  subscriptionStatus: 'active' | 'inactive' | 'expired' | 'suspended';
  subscriptionExpiresAt?: string;
  adminId?: string;
  settings: Record<string, any>;
  isActive: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InviteLink {
  id: string;
  institutionId: string;
  inviteCode: string;
  fullLink: string;
  createdBy?: string;
  createdAt: string;
  expiresAt: string;
  isUsed: boolean;
  usedAt?: string;
  usedBy?: string;
  status: 'active' | 'expired' | 'used';
}

export interface Profile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'platform_admin' | 'institution_admin' | 'teacher' | 'lecturer' | 'student';
  institutionId?: string;
  department?: string;
  faculty?: string;
  avatarUrl?: string;
  phone?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Credit {
  id: string;
  userId: string;
  balance: number;
  lifetimeEarned: number;
  lifetimeUsed: number;
  updatedAt: string;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  amount: number;
  balanceAfter: number;
  type: 'purchase' | 'usage' | 'refund' | 'allocation' | 'expiry' | 'bonus';
  description?: string;
  referenceId?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, any>;
  createdAt: string;
}

export interface PlatformAdminStats {
  totalInstitutions: number;
  totalUsers: number;
  totalInviteLinks: number;
  activeInstitutions: number;
}

// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  success: boolean;
}

// ============================================
// FORM TYPES
// ============================================

export interface CreateInstitutionFormData {
  name: string;
  abbreviation: string;
  type: 'secondary' | 'university' | 'polytechnic' | 'college';
  adminEmail: string;
  adminFirstName: string;
  adminLastName: string;
}

export interface CreateInviteLinkFormData {
  institutionId: string;
  expiresInDays?: number;
} 
