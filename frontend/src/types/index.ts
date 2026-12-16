export type UserRole = 'citizen' | 'authority' | 'admin';

export interface UserPreferences {
  emailAlerts: boolean;
  pushAlerts: boolean;
  statusAlerts: boolean;
  smsAlerts?: boolean;
  publicProfile: boolean;
  defaultMapView: 'grid' | 'map';
  compactCards: boolean;
  highContrast?: boolean;
  reducedMotion?: boolean;
  onDuty?: boolean;
  language?: string;
}

export interface ActivityLogItem {
  id: number;
  action: string;
  entity_type: string;
  entity_id?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  department?: string;
  wardZone?: string;
  profileImage?: string;
  isActive?: boolean;
  preferences?: UserPreferences;
  reportsSubmitted?: number;
  reportsResolved?: number;
  createdAt: string;
}

export interface SystemSettings {
  platform_name: string;
  support_email: string;
  helpline_number: string;
  auto_assign_authorities: boolean;
  allow_public_registration: boolean;
  require_photo_evidence: boolean;
  max_upload_mb: number;
  default_sla_hours: number;
  maintenance_mode: boolean;
}

export interface CategoryItem {
  id: number;
  name: string;
  description: string;
  icon: string;
  is_active?: boolean;
  report_count?: number;
}

export type ReportStatus = 'Submitted' | 'Under Review' | 'Action Taken' | 'Resolved';

export type Severity = 'Low' | 'Medium' | 'High';

export type IssueCategory =
  | 'Waste & Garbage'
  | 'Water Issue'
  | 'Pollution'
  | 'Nature & Greenery'
  | 'Public Surroundings'
  | 'Other';

export interface StatusHistoryItem {
  status: ReportStatus;
  timestamp: string;
  note: string;
  updatedBy?: string;
}

export interface Report {
  id: string;
  category: string;
  description: string;
  severity: Severity;
  latitude: number;
  longitude: number;
  address?: string;
  photoUrl?: string;
  status: ReportStatus;
  statusHistory: StatusHistoryItem[];
  createdAt: string;
  updatedAt: string;
  userId?: string;
  citizenName?: string;
  assignedAuthority?: string;
  actionNotes?: string;
  upvotes?: number;
  rating?: number;
  feedbackText?: string;
  hasUpvoted?: boolean;
}

export interface Notification {
  id: string;
  userId?: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  reportId?: string;
  type?: 'info' | 'success' | 'warning';
}

export interface DashboardStats {
  totalReports: number;
  underReview: number;
  actionTaken: number;
  resolved: number;
}
