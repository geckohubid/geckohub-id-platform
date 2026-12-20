export type PedigreeVerificationStatus = 'verified' | 'pending_evidence' | 'unavailable';

export interface PedigreeAncestorNode {
  relationKey:
    | 'sire'
    | 'dam'
    | 'paternal_grandsire'
    | 'paternal_granddam'
    | 'maternal_grandsire'
    | 'maternal_granddam';
  relationLabel: string;
  name?: string;
  registryId?: string;
  species?: string;
  morph?: string;
  gender?: 'Male' | 'Female' | 'Unsexed';
  photoUrl?: string;
  certificateCode?: string;
  verificationStatus: PedigreeVerificationStatus;
  evidenceNote?: string;
  evidenceProofUrl?: string;
}

export interface GeckoCertificate {
  id: string;
  certificateCode: string;
  signature: string;
  verificationUrl?: string;
  breederId?: string;
  breederUniqueCode?: string;
  breederName: string;
  farmName: string;
  geckoId?: string;
  geckoName: string;
  species: string;
  generationStatus: string;
  morph: string;
  sex: string;
  hatchingDate: string;
  photoUrl: string;
  sireLabel: string;
  damLabel: string;
  sireNode?: PedigreeAncestorNode | null;
  damNode?: PedigreeAncestorNode | null;
  paternalGrandsire?: PedigreeAncestorNode | null;
  paternalGranddam?: PedigreeAncestorNode | null;
  maternalGrandsire?: PedigreeAncestorNode | null;
  maternalGranddam?: PedigreeAncestorNode | null;
  isVerified: boolean;
  verifiedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateVerificationResponse {
  success: boolean;
  valid: boolean;
  signatureValid: boolean;
  message?: string;
  certificate?: GeckoCertificate;
}
