export interface Profile {
  id: number;
  firebaseUid: string;
  linkedToUserId?: string;
  firstName: string;
  lastName: string;
  isSelf: boolean;
  createdAt: string;
}

export interface Location {
  id: number;
  documentId?: string; // The actual Firestore document ID
  name: string;
  address: string;
  latitude: string;
  longitude: string;
  itemName: string;
  itemDescription?: string;
  qrCode: string;
  isActive: boolean;
}

export interface Collection {
  id: number;
  profileId: number;
  locationId: number;
  photoUrl?: string;
  photoStatus: "pending" | "approved" | "rejected";
  sharedToSocial: boolean;
  socialPlatforms: string[];
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface HuntCompletion {
  id: number;
  profileId: number;
  completedAt: string;
  rewardCode: string;
  emailSent: boolean;
}

export interface RaffleResult {
  id: number;
  winnerProfileId: number;
  totalEntries: number;
  bonusEntries: number;
  prize: string;
  drawnAt: string;
  drawnBy: string;
}

export interface LeaderboardEntry {
  profile: Profile;
  collectionsCount: number;
  completedAt?: string;
  hasCompleted: boolean;
}

export interface CollectionItem {
  location: Location;
  collection?: Collection;
  isCollected: boolean;
}
