export type JastipOrderStatus =
  | 'Menunggu Konfirmasi Penyedia'
  | 'Pesanan Diterima'
  | 'Menunggu Pembayaran'
  | 'Menunggu Verifikasi'
  | 'Pembayaran Terverifikasi'
  | 'Pendaftaran Diproses'
  | 'Berhasil Terdaftar'
  | 'Selesai'
  | 'Ditolak'
  | 'Dibatalkan';

export const JASTIP_ORDER_STATUSES: JastipOrderStatus[] = [
  'Menunggu Konfirmasi Penyedia',
  'Pesanan Diterima',
  'Menunggu Pembayaran',
  'Menunggu Verifikasi',
  'Pembayaran Terverifikasi',
  'Pendaftaran Diproses',
  'Berhasil Terdaftar',
  'Selesai',
  'Ditolak',
  'Dibatalkan'
];

export type JastipProviderStatus = 'pending' | 'approved' | 'rejected';

export interface JastipProvider {
  id: string;
  username: string;
  serviceName: string;
  ownerName: string;
  phone: string;
  city: string;
  bio?: string;
  supportedSpecies: string[];
  servedEventIds: string[];
  jastipFeePerReptile: number;
  additionalFeeDefault: number;
  additionalFeeNote?: string;
  quotaPerEvent: number;
  paymentBankInfo?: string;
  paymentQrisUrl?: string;
  status: JastipProviderStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  // Server-enriched read fields
  completedOrdersCount?: number;
  activeOrdersCount?: number;
  usedQuotaForEvent?: number;
  remainingQuotaForEvent?: number;
}

export interface JastipReptileItem {
  id: string;
  reptileName: string;
  species: string;
  morph: string;
  sex: string;
  weightAge?: string;
  eventClass: string;
  officialClassFee: number;
  photoUrl?: string;
}

export interface JastipActivityLog {
  id: string;
  status: JastipOrderStatus | 'Komplain' | 'Info';
  actorRole: 'admin' | 'jastip' | 'peserta';
  actorName: string;
  note: string;
  createdAt: string;
}

export interface JastipOrder {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate?: string;
  eventLocation?: string;
  providerId: string;
  providerServiceName: string;
  providerOwnerName: string;
  providerPhone: string;
  participantUserId: string;
  participantName: string;
  participantFarmName?: string;
  participantPhone: string;
  participantCity: string;
  reptiles: JastipReptileItem[];
  reptileCount: number;
  // Strictly separated fees (computed server-side only)
  totalRegistrationFee: number;
  totalJastipFee: number;
  totalAdditionalFee: number;
  additionalFeeNote?: string;
  totalAmount: number;
  status: JastipOrderStatus;
  rejectionReason?: string;
  cancellationReason?: string;
  providerPaymentBankInfo?: string;
  providerPaymentQrisUrl?: string;
  paymentMethod?: 'qris' | 'bank';
  paymentAccountSender?: string;
  paymentProofUrl?: string;
  paymentProofFileName?: string;
  paymentSubmittedAt?: string;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  registrationProofUrl?: string;
  registrationProofFileName?: string;
  contestRegCode?: string;
  registrationNotes?: string;
  registeredAt?: string;
  completedAt?: string;
  activityHistory: JastipActivityLog[];
  createdAt: string;
  updatedAt: string;
}

export interface JastipComplaint {
  id: string;
  orderId: string;
  eventId: string;
  eventTitle: string;
  providerId: string;
  providerServiceName: string;
  participantUserId: string;
  participantName: string;
  type: 'komplain' | 'pembatalan';
  message: string;
  status: 'pending' | 'in_review' | 'resolved' | 'rejected';
  adminNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface JastipSettings {
  globalEnabled: boolean;
  updatedAt: string;
}

export interface JastipProviderFinancialRow {
  providerId: string;
  serviceName: string;
  ownerName: string;
  username: string;
  status: JastipProviderStatus;
  isActive: boolean;
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrRejectedOrders: number;
  totalReptiles: number;
  totalRegistrationFee: number;
  totalJastipIncome: number;
  totalAdditionalFee: number;
  totalGrossAmount: number;
}

export interface JastipAdminFinancialSummary {
  totalOrders: number;
  pendingOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  cancelledOrRejectedOrders: number;
  totalReptiles: number;
  totalRegistrationFee: number;
  totalJastipFee: number;
  totalAdditionalFee: number;
  totalGrossAmount: number;
}
