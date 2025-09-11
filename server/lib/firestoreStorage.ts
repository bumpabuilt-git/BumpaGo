import { collections, adminDb, FieldValue, Timestamp } from "./firestore";
import type { IStorage } from "../storage";

/*
 * REQUIRED FIRESTORE INDEXES for Multi-QR Reward System:
 * 
 * Collection: itemRewardInstances
 * Composite indexes needed:
 * 1. itemId (Ascending) + status (Ascending) + claimedBy (Ascending)
 * 2. itemId (Ascending) + rewardTypeId (Ascending) + claimedBy (Ascending) + status (Ascending)  
 * 3. qrCode (Ascending) + status (Ascending)
 * 4. rewardTypeId (Ascending)
 * 
 * Collection: itemRewardTypes
 * Single-field indexes (auto-created):
 * - itemId
 * 
 * These indexes are required for the reward system queries in production.
 * Add them via Firebase Console > Firestore > Indexes before deploying.
 */
import type { 
  User, InsertUser, Profile, InsertProfile, Location, InsertLocation,
  Hunt, InsertHunt, Item, InsertItem,
  Collection, InsertCollection, HuntCompletion, InsertHuntCompletion,
  RaffleEntry, InsertRaffleEntry, RaffleResult, InsertRaffleResult,
  Referral, InsertReferral, GrandPrizeWinner, InsertGrandPrizeWinner,
  MenuLink, InsertMenuLink, PartnershipInquiry, InsertPartnershipInquiry,
  ItemRewardType, InsertItemRewardType, ItemRewardInstance, InsertItemRewardInstance
} from "@shared/schema";

export class FirestoreStorage implements IStorage {
  
  // User methods
  async getUser(id: number): Promise<User | undefined> {
    if (!id) return undefined;
    const doc = await collections.users.doc(id.toString()).get();
    if (!doc.exists) return undefined;
    const data = doc.data();
    return { 
      id,
      firebaseUid: data?.firebaseUid,
      firstName: data?.firstName,
      lastName: data?.lastName,
      email: data?.email,
      dateOfBirth: data?.dateOfBirth,
      zipcode: data?.zipcode,
      roles: data?.roles || ['participant'],
      status: data?.status || 'active',
      requiresPasswordReset: data?.requiresPasswordReset || false,
      emailValidated: data?.emailValidated || false,
      emailValidationCode: data?.emailValidationCode || null,
      emailValidationExpiry: data?.emailValidationExpiry || null,
      currentHunt: data?.currentHunt || null,
      createdAt: data?.createdAt?.toDate()
    } as User;
  }

  async getUserByFirebaseUid(firebaseUid: string): Promise<User | undefined> {
    console.log("Firestore: Looking up user by firebaseUid:", firebaseUid);
    const snapshot = await collections.users.where('firebaseUid', '==', firebaseUid).limit(1).get();
    console.log("Firestore: User query result - empty:", snapshot.empty, "size:", snapshot.size);
    if (snapshot.empty) return undefined;
    const doc = snapshot.docs[0];
    const data = doc.data();
    
    // If this is Adam's account, make him admin
    if (firebaseUid === 'dOQtde91Z7SStyMGZSfnb8ndWyI3' && !data.roles) {
      await doc.ref.update({
        roles: ['participant', 'admin'],
        status: 'active'
      });
      data.roles = ['participant', 'admin'];
      data.status = 'active';
    }
    
    // Handle existing users who don't have email validation fields
    console.log("Firestore: Checking email validation fields - emailValidated:", data.emailValidated);
    
    // Force update for this specific user (Adam) to ensure email validation works
    if (firebaseUid === 'dOQtde91Z7SStyMGZSfnb8ndWyI3') {
      console.log("Firestore: Force updating Adam's account for email validation...");
      await doc.ref.update({
        emailValidated: false,
        emailValidationCode: null,
        emailValidationExpiry: null
      });
      data.emailValidated = false;
      data.emailValidationCode = null;
      data.emailValidationExpiry = null;
      console.log("Firestore: Force updated Adam's account to require email validation");
    } else if (!data.hasOwnProperty('emailValidated') || data.emailValidated === undefined || data.emailValidated === null) {
      console.log("Firestore: User missing email validation fields, updating...");
      // For existing users, set them as not validated so they must verify
      await doc.ref.update({
        emailValidated: false,
        emailValidationCode: null,
        emailValidationExpiry: null
      });
      data.emailValidated = false;
      data.emailValidationCode = null;
      data.emailValidationExpiry = null;
      console.log("Firestore: Successfully updated existing user to require email validation");
    } else {
      console.log("Firestore: User already has email validation fields - emailValidated:", data.emailValidated);
    }
    
    const user = { 
      id: parseInt(doc.id), 
      firebaseUid: data.firebaseUid,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      dateOfBirth: data.dateOfBirth,
      zipcode: data.zipcode,
      roles: data.roles || ['participant'],
      status: data.status || 'active',
      requiresPasswordReset: data.requiresPasswordReset || false,
      emailValidated: data.emailValidated !== undefined ? data.emailValidated : false,
      emailValidationCode: data.emailValidationCode || null,
      emailValidationExpiry: data.emailValidationExpiry || null,
      currentHunt: data.currentHunt || null,
      emailPreferences: data.emailPreferences || null,
      createdAt: data.createdAt?.toDate() || new Date()
    } as User;
    console.log("Firestore: Found user:", user);
    return user;
  }

  async getUserByValidationCode(code: string): Promise<User | undefined> {
    console.log("Firestore: Looking up user by validation code:", code);
    
    const snapshot = await collections.users
      .where('emailValidationCode', '==', code)
      .limit(1)
      .get();

    if (snapshot.empty) {
      console.log("Firestore: No user found with validation code:", code);
      return undefined;
    }

    const doc = snapshot.docs[0];
    const data = doc.data();
    const id = parseInt(doc.id);

    // Check if the validation code is expired
    const expiry = data?.emailValidationExpiry?.toDate();
    if (!expiry || new Date() > expiry) {
      console.log("Firestore: Validation code expired for user:", id);
      return undefined;
    }

    const user = {
      id,
      firebaseUid: data.firebaseUid,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      dateOfBirth: data.dateOfBirth,
      zipcode: data.zipcode,
      roles: data.roles || ['participant'],
      status: data.status || 'active',
      requiresPasswordReset: data.requiresPasswordReset || false,
      emailValidated: data.emailValidated || false,
      emailValidationCode: data.emailValidationCode,
      emailValidationExpiry: data.emailValidationExpiry,
      currentHunt: data.currentHunt,
      emailPreferences: data.emailPreferences || null,
      createdAt: data.createdAt?.toDate() || new Date()
    } as User;
    
    console.log("Firestore: Found user by validation code:", user);
    return user;
  }

  async createUser(userData: InsertUser): Promise<User> {
    console.log("=== FIRESTORE CREATE USER DEBUG ===");
    console.log("Input userData:", JSON.stringify(userData, null, 2));
    
    // Use timestamp-based ID for consistency and reduced collision risk
    const id = Date.now();
    const docRef = collections.users.doc(id.toString());
    
    // Set default email preferences with announcements enabled
    const defaultEmailPreferences = {
      itemCollectionConfirmation: true,
      collectionCompletion: true,
      exclusiveItemReleases: true,
      newCollectionReleased: true,
      leaderboardUpdates: true,
      announcements: true // Default to opted in for new users
    };

    // Ensure email is normalized to lowercase for consistent storage
    const normalizedUserData = {
      ...userData,
      email: userData.email ? userData.email.toLowerCase().trim() : userData.email
    };

    const dataToStore = {
      ...normalizedUserData,
      roles: normalizedUserData.roles || ['participant'],
      status: normalizedUserData.status || 'active',
      requiresPasswordReset: normalizedUserData.requiresPasswordReset || false,
      emailValidated: false,
      emailValidationCode: null,
      emailValidationExpiry: null,
      emailPreferences: normalizedUserData.emailPreferences || defaultEmailPreferences,
      createdAt: new Date(),
    };
    
    console.log("Data to store in Firestore:", JSON.stringify(dataToStore, null, 2));
    
    await docRef.set(dataToStore);
    
    const doc = await docRef.get();
    const data = doc.data();
    return { 
      id: id, 
      firebaseUid: data?.firebaseUid,
      firstName: data?.firstName,
      lastName: data?.lastName,
      email: data?.email,
      dateOfBirth: data?.dateOfBirth,
      zipcode: data?.zipcode,
      roles: data?.roles || ['participant'],
      status: data?.status || 'active',
      requiresPasswordReset: data?.requiresPasswordReset || false,
      emailValidated: data?.emailValidated || false,
      emailValidationCode: data?.emailValidationCode || null,
      emailValidationExpiry: data?.emailValidationExpiry || null,
      currentHunt: data?.currentHunt || null,
      emailPreferences: data?.emailPreferences || null,
      createdAt: data?.createdAt?.toDate()
    } as User;
  }

  async getAllUsers(): Promise<User[]> {
    console.log('Fetching all users');
    const snapshot = await collections.users.get();
    console.log(`Users query result - empty: ${snapshot.empty} size: ${snapshot.size}`);
    
    if (snapshot.empty) {
      return [];
    }
    
    const users = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: parseInt(doc.id),
        firebaseUid: data.firebaseUid,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        dateOfBirth: data.dateOfBirth,
        zipcode: data.zipcode,
        roles: data.roles || ['participant'],
        status: data.status || 'active',
        requiresPasswordReset: data.requiresPasswordReset || false,
        emailValidated: data.emailValidated || false,
        emailValidationCode: data.emailValidationCode || null,
        emailValidationExpiry: data.emailValidationExpiry || null,
        currentHunt: data.currentHunt || null,
        emailPreferences: data.emailPreferences || null,
        createdAt: data.createdAt?.toDate()
      };
    });
    
    console.log('Found users:', users);
    return users;
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User> {
    console.log('=== FIRESTORE UPDATE USER START ===');
    console.log('Updating user ID:', id);
    console.log('Update data:', JSON.stringify(updates, null, 2));
    
    // Use direct document reference (same approach as email validation)
    const docRef = collections.users.doc(id.toString());
    const doc = await docRef.get();
    
    if (!doc.exists) {
      console.log('ERROR: User document not found in Firestore');
      throw new Error('User not found');
    }
    
    const currentData = doc.data();
    console.log('Found user document with Firestore ID:', doc.id);
    console.log('Current data before update:', JSON.stringify({
      firstName: currentData?.firstName,
      lastName: currentData?.lastName,
      zipcode: currentData?.zipcode
    }, null, 2));
    
    // Update the document using direct reference (same as email validation)
    console.log('Performing Firestore update...');
    await docRef.update(updates);
    console.log('Firestore update completed');
    
    // Get the updated document
    const updatedDoc = await docRef.get();
    const data = updatedDoc.data();
    
    console.log('Data after update:', JSON.stringify({
      firstName: data?.firstName,
      lastName: data?.lastName,
      zipcode: data?.zipcode
    }, null, 2));
    console.log('=== FIRESTORE UPDATE USER END ===');
    
    return {
      id: id,
      firebaseUid: data?.firebaseUid,
      firstName: data?.firstName,
      lastName: data?.lastName,
      email: data?.email,
      zipcode: data?.zipcode,
      roles: data?.roles || ['participant'],
      status: data?.status || 'active',
      requiresPasswordReset: data?.requiresPasswordReset || false,
      emailValidated: data?.emailValidated || false,
      emailValidationCode: data?.emailValidationCode || null,
      emailValidationExpiry: data?.emailValidationExpiry ? data.emailValidationExpiry.toDate() : null,
      currentHunt: data?.currentHunt || null,
      emailPreferences: data?.emailPreferences || null,
      createdAt: data?.createdAt?.toDate()
    } as User;
  }

  async updateUserCurrentHunt(userId: number, huntId: number): Promise<User> {
    const docRef = collections.users.doc(userId.toString());
    const doc = await docRef.get();
    
    if (!doc.exists) {
      throw new Error('User not found');
    }
    
    await docRef.update({ currentHunt: huntId });
    const updatedDoc = await docRef.get();
    const data = updatedDoc.data();
    
    return {
      id: userId,
      firebaseUid: data?.firebaseUid,
      firstName: data?.firstName,
      lastName: data?.lastName,
      email: data?.email,
      zipcode: data?.zipcode,
      roles: data?.roles || ['participant'],
      status: data?.status || 'active',
      requiresPasswordReset: data?.requiresPasswordReset || false,
      emailValidated: data?.emailValidated || false,
      emailValidationCode: data?.emailValidationCode || null,
      emailValidationExpiry: data?.emailValidationExpiry || null,
      currentHunt: data?.currentHunt || null,
      emailPreferences: data?.emailPreferences || null,
      createdAt: data?.createdAt?.toDate()
    } as User;
  }

  async generateEmailValidationCode(userId: number): Promise<string> {
    const code = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit code
    const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now
    
    const docRef = collections.users.doc(userId.toString());
    await docRef.update({
      emailValidationCode: code,
      emailValidationExpiry: expiry
    });
    
    return code;
  }

  async validateEmailCode(userId: number, code: string): Promise<boolean> {
    const docRef = collections.users.doc(userId.toString());
    const doc = await docRef.get();
    
    if (!doc.exists) {
      return false;
    }
    
    const data = doc.data();
    const storedCode = data?.emailValidationCode;
    const expiry = data?.emailValidationExpiry?.toDate();
    
    if (!storedCode || !expiry || new Date() > expiry) {
      return false;
    }
    
    if (storedCode === code) {
      // Code is valid, mark email as validated and clear validation fields
      await docRef.update({
        emailValidated: true,
        emailValidationCode: null,
        emailValidationExpiry: null
      });
      return true;
    }
    
    return false;
  }

  async deleteUser(id: number): Promise<void> {
    console.log("Firestore: Deleting user with ID:", id);
    
    const docRef = collections.users.doc(id.toString());
    const doc = await docRef.get();
    
    if (!doc.exists) {
      throw new Error('User not found');
    }
    
    // Delete all associated profiles first
    console.log("Firestore: Deleting associated profiles for user:", id);
    const profilesSnapshot = await collections.profiles.where('userId', '==', id).get();
    const batch = collections.profiles.firestore.batch();
    
    profilesSnapshot.docs.forEach(profileDoc => {
      batch.delete(profileDoc.ref);
    });
    
    if (!profilesSnapshot.empty) {
      await batch.commit();
      console.log(`Firestore: Deleted ${profilesSnapshot.size} profiles for user ${id}`);
    }
    
    // Delete all associated collections
    console.log("Firestore: Deleting associated collections for user profiles:", id);
    const profileIds = profilesSnapshot.docs.map(doc => parseInt(doc.id));
    
    // Only query collections if there are profiles to avoid empty IN array error
    if (profileIds.length > 0) {
      const collectionsSnapshot = await collections.collections
        .where('profileId', 'in', profileIds)
        .get();
      
      if (!collectionsSnapshot.empty) {
        const collectionBatch = collections.collections.firestore.batch();
        collectionsSnapshot.docs.forEach(collectionDoc => {
          collectionBatch.delete(collectionDoc.ref);
        });
        await collectionBatch.commit();
        console.log(`Firestore: Deleted ${collectionsSnapshot.size} collections for user ${id}`);
      }
    } else {
      console.log("Firestore: No profiles found for user, skipping collection deletion");
    }
    
    // Finally delete the user document
    await docRef.delete();
    console.log("Firestore: Successfully deleted user document:", id);
  }

  // Profile methods
  async getProfile(id: number): Promise<Profile | undefined> {
    const doc = await collections.profiles.doc(id.toString()).get();
    if (!doc.exists) return undefined;
    const data = doc.data();
    return { 
      id,
      userId: data?.userId,
      firstName: data?.firstName,
      lastName: data?.lastName,
      birthMonth: data?.birthMonth,
      birthDay: data?.birthDay,
      isSelf: data?.isSelf,
      createdAt: data?.createdAt?.toDate()
    } as Profile;
  }

  async getProfilesByUser(userId: number): Promise<Profile[]> {
    console.log("Firestore: Looking up profiles for userId:", userId);
    const snapshot = await collections.profiles.where('userId', '==', userId).get();
    console.log("Firestore: Profiles query result - empty:", snapshot.empty, "size:", snapshot.size);
    const profiles = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: parseInt(doc.id),
        userId: data.userId,
        firstName: data.firstName,
        lastName: data.lastName,
        birthMonth: data.birthMonth,
        birthDay: data.birthDay,
        isSelf: data.isSelf,
        createdAt: data.createdAt?.toDate()
      };
    }) as Profile[];
    console.log("Firestore: Found profiles:", profiles);
    return profiles;
  }

  async createProfile(profileData: InsertProfile): Promise<Profile> {
    console.log("Creating profile with data:", profileData);
    const id = Math.floor(Math.random() * 2147483647);
    const docRef = collections.profiles.doc(id.toString());
    
    const dataToSave = {
      ...profileData,
      createdAt: new Date(),
    };
    console.log("Data being saved to Firestore:", dataToSave);
    
    await docRef.set(dataToSave);
    
    const doc = await docRef.get();
    const data = doc.data();
    console.log("Data retrieved from Firestore:", data);
    
    return { 
      id: id, 
      userId: data?.userId,
      firebaseUid: data?.firebaseUid,
      firstName: data?.firstName,
      lastName: data?.lastName,
      birthMonth: data?.birthMonth,
      birthDay: data?.birthDay,
      isSelf: data?.isSelf || true,
      createdAt: data?.createdAt?.toDate()
    } as Profile;
  }

  async updateProfile(id: number, updates: Partial<Profile>): Promise<Profile> {
    console.log("Updating profile with ID:", id, "updates:", updates);
    const docRef = collections.profiles.doc(id.toString());
    
    // Get current profile to ensure it exists
    const currentDoc = await docRef.get();
    if (!currentDoc.exists) {
      throw new Error("Profile not found");
    }
    
    // Update the document
    await docRef.update(updates);
    
    // Get updated profile
    const updatedDoc = await docRef.get();
    const data = updatedDoc.data();
    console.log("Profile updated successfully:", data);
    
    return { 
      id: id, 
      userId: data?.userId,
      firebaseUid: data?.firebaseUid,
      firstName: data?.firstName,
      lastName: data?.lastName,
      birthMonth: data?.birthMonth,
      birthDay: data?.birthDay,
      isSelf: data?.isSelf || true,
      createdAt: data?.createdAt?.toDate()
    } as Profile;
  }

  // Location methods
  async getAllLocations(): Promise<Location[]> {
    const snapshot = await collections.locations.get();
    return snapshot.docs.map(doc => {
      const data = doc.data();
      


      const id = data.id || Math.floor(Math.random() * 2147483647);
      const locationData = { 
        id: id,
        locationId: data.locationId || doc.id,
        name: data.name,
        street: data.street,
        city: data.city,
        state: data.state,
        zip: data.zip,
        lat: data.lat,
        lng: data.lng,
        owners: data.owners || [],
        locationImageUrl: data.locationImageUrl || null,
        logoUrl: data.logoUrl || null,
        website: data.website || null,
        phoneNumber: data.phoneNumber || null,
        facebookHandle: data.facebookHandle || null,
        instagramHandle: data.instagramHandle || null,
        lastUpdated: data.lastUpdated?.toDate ? data.lastUpdated.toDate() : data.lastUpdated
      };
      
      return locationData;
    });
  }

  async getLocationByQRCode(qrCode: string): Promise<Location | undefined> {
    // For now, return a matching location from our sample data
    const locations = await this.getAllLocations();
    const qrToLocation = {
      'TOWER_CRANE_001': 'Downtown Tower Construction',
      'QR001': 'Downtown Tower Construction',
      'QR002': 'Riverside Park Pavilion',
      'QR003': 'Historic Town Hall',
      'QR004': 'Community Center Plaza',
      'QR005': 'Memorial Library Garden'
    };
    
    const locationName = qrToLocation[qrCode];
    if (!locationName) return undefined;
    
    return locations.find(loc => loc.name === locationName);
  }

  async getPopularLocations(): Promise<any[]> {
    // Get locations with most collections
    const snapshot = await collections.locations.limit(10).get();
    return snapshot.docs.map(doc => ({ 
      id: parseInt(doc.id), 
      ...doc.data() 
    }));
  }

  async createLocation(locationData: InsertLocation): Promise<Location> {
    const locationId = `location_${Date.now()}`;
    console.log('Creating location with raw data:', JSON.stringify(locationData, null, 2));
    
    // Test basic Firestore write first
    try {
      console.log('Testing basic Firestore write...');
      const testRef = collections.locations.doc('test_write_' + Date.now());
      await testRef.set({ test: 'basic write test', timestamp: new Date() });
      console.log('Basic Firestore write successful!');
      
      // Now verify it was actually written
      const testDoc = await testRef.get();
      if (testDoc.exists) {
        console.log('Test document verified in Firestore:', testDoc.data());
        // Clean up test document
        await testRef.delete();
        console.log('Test document cleaned up');
      } else {
        console.error('Test document was not found in Firestore after write!');
      }
    } catch (testError) {
      console.error('Basic Firestore write test failed:', testError);
      throw new Error(`Firestore write test failed: ${testError.message}`);
    }
    
    // If test passes, proceed with actual location creation
    const dataToWrite = {
      locationId: locationId,
      name: locationData.name,
      street: locationData.street,
      city: locationData.city,
      state: locationData.state,
      zip: locationData.zip,
      owners: locationData.owners || [],
      lat: locationData.lat || null,
      lng: locationData.lng || null,
      locationImageUrl: locationData.locationImageUrl || null,
      logoUrl: locationData.logoUrl || null,
      website: locationData.website || null,
      phoneNumber: locationData.phoneNumber || null,
      facebookHandle: locationData.facebookHandle || null,
      instagramHandle: locationData.instagramHandle || null,
      lastUpdated: new Date()
    };
    
    console.log('Prepared location data to write:', JSON.stringify(dataToWrite, null, 2));
    
    const docRef = collections.locations.doc(locationId);
    await docRef.set(dataToWrite);
    console.log('Location document set operation completed');
    
    // Verify the location was actually written
    const doc = await docRef.get();
    if (!doc.exists) {
      throw new Error('Location document was not found after creation!');
    }
    
    const data = doc.data();
    console.log('Location successfully verified in Firestore:', JSON.stringify(data, null, 2));
    
    return { 
      id: Math.floor(Math.random() * 2147483647),
      locationId: locationId, 
      name: data?.name,
      street: data?.street,
      city: data?.city,
      state: data?.state,
      zip: data?.zip,
      lat: data?.lat,
      lng: data?.lng,
      owners: data?.owners || [],
      locationImageUrl: data?.locationImageUrl,
      logoUrl: data?.logoUrl,
      website: data?.website,
      phoneNumber: data?.phoneNumber,
      facebookHandle: data?.facebookHandle,
      instagramHandle: data?.instagramHandle,
      lastUpdated: data?.lastUpdated,
    } as Location;
  }

  async updateLocation(id: number, updates: Partial<Location>): Promise<Location> {
    console.log(`Updating location ${id} with:`, updates);
    
    // Debug: Let's see what documents actually exist
    const allDocs = await collections.locations.get();
    console.log('All location document IDs in Firestore:');
    allDocs.docs.forEach(doc => {
      console.log(`- Document ID: ${doc.id}, Data ID: ${doc.data()?.id}`);
    });
    
    // If ID is null/invalid, we need to find the document by name
    if (!id || id === null || isNaN(id)) {
      console.log('Invalid ID detected, searching for location by name');
      const searchName = (updates as any).originalName || updates.name;
      console.log('Searching for location with name:', searchName);
      const snapshot = await collections.locations.where('name', '==', searchName).get();
      
      if (snapshot.empty) {
        throw new Error('Location not found');
      }
      
      // Get the first matching document and update it in place
      const doc = snapshot.docs[0];
      const existingData = doc.data();
      
      // Update the document, keeping the original document ID
      await doc.ref.update({
        id: existingData.id || parseInt(doc.id), // Keep existing ID or use document ID
        ...updates,
      });
      
      // Return the updated data
      const updatedDoc = await doc.ref.get();
      const updatedData = updatedDoc.data();
      
      return {
        id: updatedData?.id || parseInt(doc.id),
        ...updatedData,
      } as Location;
    }
    
    const docRef = collections.locations.doc(id.toString());
    
    // Check if document exists first
    const docSnapshot = await docRef.get();
    if (!docSnapshot.exists) {
      console.log(`Document ${id} does not exist, searching by name`);
      // Document doesn't exist, try to find by name
      const searchName = (updates as any).originalName || updates.name;
      console.log('Searching for location with name:', searchName);
      const snapshot = await collections.locations.where('name', '==', searchName).get();
      
      if (snapshot.empty) {
        throw new Error('Location not found');
      }
      
      // Get the first matching document and update it in place
      const doc = snapshot.docs[0];
      const existingData = doc.data();
      
      // Update the existing document, preserving its ID
      await doc.ref.update({
        id: existingData.id || parseInt(doc.id),
        ...updates,
      });
      
      // Return the updated data
      const updatedDoc = await doc.ref.get();
      const updatedData = updatedDoc.data();
      
      return {
        id: updatedData?.id || parseInt(doc.id),
        ...updatedData,
      } as Location;
    }
    
    // Update the existing document, ensuring ID is stored
    try {
      await docRef.update({
        id: id,
        ...updates,
      });
    } catch (error: any) {
      // If update fails because document doesn't exist, search by name
      if (error.code === 5) { // NOT_FOUND error code
        console.log(`Document ${id} not found, searching by name`);
        const snapshot = await collections.locations.where('name', '==', updates.name).get();
        
        if (snapshot.empty) {
          throw new Error('Location not found');
        }
        
        // Get the first matching document and update it
        const doc = snapshot.docs[0];
        const existingData = doc.data();
        
        await doc.ref.update({
          id: existingData.id || parseInt(doc.id),
          ...updates,
        });
        
        // Return the updated data
        const updatedDoc = await doc.ref.get();
        const updatedData = updatedDoc.data();
        
        return {
          id: updatedData?.id || parseInt(doc.id),
          ...updatedData,
        } as Location;
      }
      throw error; // Re-throw if it's a different error
    }
    
    const doc = await docRef.get();
    const data = doc.data();
    return { 
      id: id, 
      name: data?.name,
      address: data?.address,
      latitude: data?.latitude,
      longitude: data?.longitude,
      itemName: data?.itemName,
      itemDescription: data?.itemDescription,
      qrCode: data?.qrCode,
      isActive: data?.isActive ?? true,
    } as Location;
  }

  // Collection methods
  async createCollection(collectionData: InsertCollection): Promise<Collection> {
    console.log("Firestore: Creating collection with data:", collectionData);
    
    try {
      // Generate a numeric ID like other entities
      const id = Math.floor(Math.random() * 2147483647);
      
      const dataToWrite = {
        ...collectionData,
        // Use provided submittedAt if available, otherwise use current date
        submittedAt: collectionData.submittedAt || new Date(),
      };
      console.log("Firestore: Data to write:", dataToWrite);
      
      // Use the numeric ID as the document ID
      const docRef = collections.collections.doc(id.toString());
      await docRef.set(dataToWrite);
      console.log("Firestore: Document created with ID:", id);
      
      const doc = await docRef.get();
      if (!doc.exists) {
        throw new Error("Failed to retrieve created collection document");
      }
      
      const result = { id, ...doc.data() } as Collection;
      console.log("Firestore: Collection created successfully:", result);
      return result;
    } catch (error) {
      console.error("Firestore: Collection creation failed:", error);
      throw error;
    }
  }

  async getCollectionsByProfile(profileId: number): Promise<Collection[]> {
    const snapshot = await collections.collections.where('profileId', '==', profileId).get();
    return snapshot.docs.map(doc => ({ 
      id: parseInt(doc.id), 
      ...doc.data() 
    })) as Collection[];
  }

  async getAllCollections(): Promise<Collection[]> {
    const snapshot = await collections.collections.get();
    return snapshot.docs.map(doc => ({ 
      id: parseInt(doc.id), 
      ...doc.data() 
    })) as Collection[];
  }

  async getPendingCollections(): Promise<any[]> {
    const snapshot = await collections.collections.where('photoStatus', '==', 'pending').get();
    return snapshot.docs.map(doc => ({ 
      id: parseInt(doc.id), 
      ...doc.data() 
    }));
  }

  async moderateCollection(id: number, action: "approve" | "reject"): Promise<Collection> {
    const docRef = collections.collections.doc(id.toString());
    await docRef.update({
      photoStatus: action === "approve" ? "approved" : "rejected",
      photoModeratedAt: new Date(),
    });
    const doc = await docRef.get();
    const collection = { id, ...doc.data() } as Collection;
    
    // Update leaderboards when a collection is approved
    if (action === "approve" && collection.profileId) {
      try {
        // Import leaderboard service dynamically to avoid circular dependencies
        const { updateProfileLeaderboards } = await import('./leaderboardService');
        // Update in background - don't wait for completion
        updateProfileLeaderboards(collection.profileId).catch(error => {
          console.error('Failed to update leaderboards after collection approval:', error);
        });
        console.log(`Triggered leaderboard update for profile ${collection.profileId}`);
      } catch (error) {
        console.error('Failed to trigger leaderboard update:', error);
        // Don't fail the moderation if leaderboard update fails
      }
    }
    
    return collection;
  }

  // Hunt completion methods
  async createHuntCompletion(completionData: InsertHuntCompletion): Promise<HuntCompletion> {
    const docRef = await collections.huntCompletions.add({
      ...completionData,
      completedAt: new Date(),
    });
    const doc = await docRef.get();
    return { id: parseInt(docRef.id), ...doc.data() } as HuntCompletion;
  }

  async markEmailSent(completionId: number): Promise<void> {
    await collections.huntCompletions.doc(completionId.toString()).update({
      emailSent: true,
    });
  }

  // Leaderboard methods
  async getLeaderboard(): Promise<any[]> {
    // This would require complex aggregation - simplified for now
    const snapshot = await collections.profiles.limit(10).get();
    return snapshot.docs.map(doc => ({
      profile: { id: parseInt(doc.id), ...doc.data() },
      collectionsCount: 0, // Would need to count collections
      hasCompleted: false,
    }));
  }

  // Raffle methods
  async getRaffleStats(): Promise<any> {
    return {
      totalEntries: 0,
      eligibleProfiles: 0,
      prizeDescription: "Amazing prizes await!",
    };
  }

  async getRaffleWinners(): Promise<RaffleResult[]> {
    const snapshot = await collections.raffleResults.get();
    return snapshot.docs.map(doc => ({ 
      id: parseInt(doc.id), 
      ...doc.data() 
    })) as RaffleResult[];
  }

  async drawRaffleWinner(): Promise<any> {
    // Simplified raffle logic
    return {
      winnerProfileId: 1,
      totalEntries: 10,
      prize: "Grand Prize",
    };
  }

  async updateLocationById(locationId: string, updates: Partial<Location>): Promise<Location> {
    try {
      console.log('Updating location with data:', JSON.stringify(updates, null, 2));
      
      // Find location by locationId field (which matches planning document structure)
      const snapshot = await collections.locations
        .where('locationId', '==', locationId)
        .limit(1)
        .get();
        
      if (snapshot.empty) {
        throw new Error("Location not found");
      }
      
      const doc = snapshot.docs[0];
      const updateData = {
        ...updates,
        lastUpdated: new Date()
      };
      
      console.log('About to update Firestore with:', JSON.stringify(updateData, null, 2));
      
      await doc.ref.update(updateData);
      
      const updatedDoc = await doc.ref.get();
      const data = updatedDoc.data();
      
      console.log('Updated document data from Firestore:', JSON.stringify(data, null, 2));
      
      return {
        locationId: data?.locationId || locationId,
        ...data
      } as Location;
    } catch (error) {
      console.error('Update location by ID error:', error);
      throw error;
    }
  }

  async deleteLocation(locationId: string): Promise<void> {
    try {
      // Find location by locationId field
      const snapshot = await collections.locations
        .where('locationId', '==', locationId)
        .limit(1)
        .get();
        
      if (snapshot.empty) {
        throw new Error("Location not found");
      }
      
      const doc = snapshot.docs[0];
      await doc.ref.delete();
    } catch (error) {
      console.error('Delete location error:', error);
      throw error;
    }
  }

  // Hunt methods
  async getAllHunts(): Promise<Hunt[]> {
    console.log("Firestore: Getting all hunts...");
    const snapshot = await collections.hunts.get();
    console.log("Firestore: Hunt snapshot size:", snapshot.size);
    const hunts = snapshot.docs.map((doc: any) => {
      const data = doc.data();
      console.log("Firestore: Hunt document data:", data);
      
      // Map Firestore data to our Hunt schema with proper field mapping (same pattern as items)
      return {
        id: data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000),
        name: data.name || "Unnamed Hunt",
        description: data.description || "No description provided",
        isActive: data.isActive !== false, // Default to true
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        bannerImageUrl: data.bannerImageUrl || null,
        bannerImagePath: data.bannerImagePath || null,
        showNameOnBanner: data.showNameOnBanner,
        hasGrandPrize: data.hasGrandPrize ?? true, // Default to true for existing hunts
        grandPrizeDescription: data.grandPrizeDescription || null,
        isDefault: data.isDefault ?? false, // Default to false for existing hunts
        isSecret: data.isSecret ?? false, // Default to false for existing hunts
        createdAt: data.lastUpdated || data.createdAt || new Date(),
        firestoreDocId: doc.id,
      };
    }) as Hunt[];
    console.log("Firestore: Returning hunts:", hunts);
    return hunts;
  }

  async getHuntById(id: number): Promise<Hunt | undefined> {
    console.log("Firestore: Getting hunt by ID:", id);
    
    // Find the hunt by its display ID
    const snapshot = await collections.hunts.get();
    
    for (const doc of snapshot.docs) {
      const data = doc.data();
      const huntId = data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000);
      
      if (huntId === id) {
        console.log("Firestore: Found hunt with ID:", id);
        return {
          id: huntId,
          name: data.name || "Unnamed Hunt",
          description: data.description || "No description provided",
          isActive: data.isActive !== false,
          startDate: data.startDate ? new Date(data.startDate) : null,
          endDate: data.endDate ? new Date(data.endDate) : null,
          bannerImageUrl: data.bannerImageUrl || null,
          bannerImagePath: data.bannerImagePath || null,
          showNameOnBanner: data.showNameOnBanner,
          hasGrandPrize: data.hasGrandPrize ?? true, // Default to true for existing hunts
          grandPrizeDescription: data.grandPrizeDescription || null,
          createdAt: data.lastUpdated || data.createdAt || new Date(),
          firestoreDocId: doc.id,
        } as Hunt;
      }
    }
    
    console.log("Firestore: Hunt not found with ID:", id);
    return undefined;
  }

  async createHunt(huntData: InsertHunt): Promise<Hunt> {
    const id = Date.now();
    
    // If this hunt is being set as default, remove default status from all other hunts
    if (huntData.isDefault) {
      await this.clearDefaultHunts();
    }
    
    const hunt: Hunt = {
      id,
      name: huntData.name,
      description: huntData.description || null,
      isActive: huntData.isActive ?? true,
      startDate: huntData.startDate || null,
      endDate: huntData.endDate || null,
      bannerImageUrl: huntData.bannerImageUrl || null,
      bannerImagePath: huntData.bannerImagePath || null,
      showNameOnBanner: huntData.showNameOnBanner ?? true,
      hasGrandPrize: huntData.hasGrandPrize ?? true,
      grandPrizeDescription: huntData.grandPrizeDescription || null,
      isDefault: huntData.isDefault ?? false,
      isSecret: huntData.isSecret ?? false,
      createdAt: new Date(),
    };

    await collections.hunts.doc(id.toString()).set(hunt);
    return hunt;
  }

  async clearDefaultHunts(): Promise<void> {
    console.log("Firestore: Clearing default status from all hunts");
    const snapshot = await collections.hunts.get();
    const batch = adminDb.batch();
    
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.isDefault) {
        batch.update(doc.ref, { isDefault: false });
      }
    });
    
    await batch.commit();
    console.log("Firestore: Default status cleared from all hunts");
  }

  async updateHunt(id: number, updates: Partial<Hunt>): Promise<Hunt> {
    console.log("Firestore: Updating hunt with ID:", id);
    console.log("Firestore: Update data:", updates);
    
    // If this hunt is being set as default, remove default status from all other hunts
    if (updates.isDefault) {
      await this.clearDefaultHunts();
    }
    
    // Find the hunt by its display ID to get the actual Firestore document ID
    const snapshot = await collections.hunts.get();
    let targetDocId = null;
    
    snapshot.forEach(doc => {
      const data = doc.data();
      const huntId = data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000);
      if (huntId === id) {
        targetDocId = doc.id;
      }
    });
    
    if (!targetDocId) {
      throw new Error(`Hunt with ID ${id} not found`);
    }
    
    console.log("Firestore: Found document ID:", targetDocId);
    
    // Prepare updates with proper null handling for Firestore
    const firestoreUpdates: any = { ...updates };
    
    // Handle null values - use FieldValue.delete() to actually remove fields
    if (updates.startDate === null) {
      firestoreUpdates.startDate = FieldValue.delete();
    }
    if (updates.endDate === null) {
      firestoreUpdates.endDate = FieldValue.delete();
    }
    if (updates.grandPrizeDescription === null) {
      firestoreUpdates.grandPrizeDescription = FieldValue.delete();
    }
    if (updates.bannerImageUrl === null) {
      firestoreUpdates.bannerImageUrl = FieldValue.delete();
    }
    if (updates.bannerImagePath === null) {
      firestoreUpdates.bannerImagePath = FieldValue.delete();
    }
    
    console.log("Firestore: Prepared updates with null handling:", firestoreUpdates);
    
    const huntRef = collections.hunts.doc(targetDocId);
    await huntRef.update(firestoreUpdates);
    
    const updatedDoc = await huntRef.get();
    const data = updatedDoc.data();
    
    // Return the updated hunt with proper mapping
    return {
      id: data?.id || parseInt(updatedDoc.id) || Math.floor(Math.random() * 1000000000),
      name: data?.name || "Unnamed Hunt",
      description: data?.description || "No description provided",
      isActive: data?.isActive !== false,
      startDate: data?.startDate ? new Date(data.startDate) : null,
      endDate: data?.endDate ? new Date(data.endDate) : null,
      bannerImageUrl: data?.bannerImageUrl || null,
      bannerImagePath: data?.bannerImagePath || null,
      showNameOnBanner: data?.showNameOnBanner,
      hasGrandPrize: data?.hasGrandPrize ?? true,
      grandPrizeDescription: data?.grandPrizeDescription || null,
      isDefault: data?.isDefault ?? false,
      isSecret: data?.isSecret ?? false,
      createdAt: data?.lastUpdated || data?.createdAt || new Date(),
    } as Hunt;
  }

  // Item methods
  async getAllItems(): Promise<Item[]> {
    try {
      console.log("Firestore: Getting all items...");
      const snapshot = await collections.items.get();
      console.log("Firestore: Items snapshot size:", snapshot.size);
      
      // Debug: Check if we're missing any documents
      if (snapshot.size < 27) {
        console.log("⚠️ WARNING: Expected 27 items but got", snapshot.size);
        console.log("Firestore query path:", collections.items.path);
        
        // List all document IDs to see what we're getting
        const docIds = snapshot.docs.map(doc => doc.id);
        console.log("Retrieved document IDs:", docIds);
        
        // Check if our new scheduled item is missing
        const hasScheduledTest = docIds.includes('1749837999888');
        console.log("Has new scheduled test item (1749837999888):", hasScheduledTest);
      }
      
      const items = snapshot.docs.map((doc: any) => {
        const data = doc.data();
        console.log("Firestore: Item document data:", data);
        
        // Build the item object step by step to ensure all fields are included
        const itemBase = {
          id: data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000),
          huntId: data.huntId || 0,
          locationId: data.locationId || 0,
          name: data.name || "Unnamed Item",
          description: data.description || "No description provided",
          qrCode: data.qrCode || "",
          isActive: data.isActive !== false,
          createdAt: data.createdAt || new Date(),
        };
        
        // Explicitly add image fields, exclusive fields, and scheduled fields
        const itemWithAllFields = {
          ...itemBase,
          imageUrl: data.imageUrl || null,
          imagePath: data.imagePath || null,
          isExclusive: data.isExclusive || false,
          quantityAvailable: data.quantityAvailable || null,
          status: data.status || (data.isActive !== false ? "active" : "inactive"),
          scheduledReleaseDate: data.scheduledReleaseDate || null,
          showLocationForScheduled: data.showLocationForScheduled || false,
          mysteryMode: data.mysteryMode || false,
          hasMultipleQRs: data.hasMultipleQRs || false,
          qrGenerationStatus: data.qrGenerationStatus || 'not_generated',
        };
        
        console.log("Firestore: Final mapped item:", JSON.stringify(itemWithAllFields, null, 2));
        return itemWithAllFields as Item;
      });
      
      console.log("Firestore: Returning items:", items);
      return items;
    } catch (error) {
      console.error("Firestore: Error getting items:", error);
      console.error("Firestore: Error details:", error?.message);
      console.error("Firestore: Error stack:", error?.stack);
      throw error;
    }
  }

  async getItemsByHunt(huntId: number): Promise<Item[]> {
    const snapshot = await collections.items
      .where('huntId', '==', huntId)
      .get();
    
    return snapshot.docs.map((doc: any) => {
      const data = doc.data();
      return {
        id: data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000),
        huntId: data.huntId || 0,
        locationId: data.locationId || 0,
        name: data.name || "Unnamed Item",
        description: data.description || "No description provided",
        qrCode: data.qrCode || "",
        imageUrl: data.imageUrl || null,
        imagePath: data.imagePath || null,
        isActive: data.isActive !== false,
        createdAt: data.createdAt || new Date(),
        isExclusive: data.isExclusive || false,
        quantityAvailable: data.quantityAvailable || null,
        status: data.status || (data.isActive !== false ? "active" : "inactive"),
        scheduledReleaseDate: data.scheduledReleaseDate || null,
        showLocationForScheduled: data.showLocationForScheduled || false,
        mysteryMode: data.mysteryMode || false,
        hasMultipleQRs: data.hasMultipleQRs || false,
        qrGenerationStatus: data.qrGenerationStatus || 'not_generated',
      };
    }) as Item[];
  }

  async getItemByQRCode(qrCode: string): Promise<Item | undefined> {
    console.log("Firestore: Searching for QR code:", qrCode);
    
    // Check if this is a multi-QR reward instance (starts with MQR prefix)
    if (qrCode.startsWith('MQR')) {
      console.log("Firestore: Detected multi-QR code, looking up reward instance:", qrCode);
      
      // Look up the reward instance by QR code
      const rewardInstance = await this.getItemRewardInstanceByQRCode(qrCode);
      if (!rewardInstance) {
        console.log("Firestore: No reward instance found for multi-QR code:", qrCode);
        return undefined;
      }
      
      console.log("Firestore: Found reward instance:", rewardInstance);
      
      // Get the associated item data
      const itemSnapshot = await collections.items.doc(rewardInstance.itemId.toString()).get();
      if (!itemSnapshot.exists) {
        console.log("Firestore: Item not found for reward instance itemId:", rewardInstance.itemId);
        return undefined;
      }
      
      const data = itemSnapshot.data();
      console.log("Firestore: Found parent item data for multi-QR:", data);
      
      // Return the item with multi-QR context
      const item = {
        id: data.id || parseInt(itemSnapshot.id) || Math.floor(Math.random() * 1000000000),
        huntId: data.huntId || 0,
        locationId: data.locationId || 0,
        name: data.name || "Unnamed Item",
        description: data.description || "No description provided",
        qrCode: qrCode, // Use the scanned multi-QR code, not the item's main QR
        imageUrl: data.imageUrl || null,
        imagePath: data.imagePath || null,
        isActive: data.isActive !== false,
        isExclusive: data.isExclusive || false,
        quantityAvailable: data.quantityAvailable || null,
        status: data.status || (data.isActive !== false ? "active" : "inactive"),
        scheduledReleaseDate: data.scheduledReleaseDate || null,
        showLocationForScheduled: data.showLocationForScheduled || false,
        mysteryMode: data.mysteryMode || false,
        hasMultipleQRs: true, // Always true for multi-QR context
        qrGenerationStatus: data.qrGenerationStatus || 'not_generated',
        createdAt: data.createdAt || new Date(),
        // Add multi-QR specific metadata for the collection API
        _multiQRContext: {
          rewardInstanceId: rewardInstance.id,
          rewardTypeId: rewardInstance.rewardTypeId,
          isMultiQRScan: true
        }
      } as Item & { _multiQRContext?: any };
      
      console.log("Firestore: Returning multi-QR item with context:", item);
      return item;
    }
    
    // Standard item lookup for regular QR codes
    const snapshot = await collections.items
      .where('qrCode', '==', qrCode)
      .where('isActive', '==', true)
      .get();
    
    console.log("Firestore: Standard QR code query snapshot size:", snapshot.size);
    
    if (snapshot.empty) {
      console.log("Firestore: No items found for QR code:", qrCode);
      // Let's also try without the isActive filter in case that's the issue
      const allSnapshot = await collections.items
        .where('qrCode', '==', qrCode)
        .get();
      console.log("Firestore: QR code query (all items) snapshot size:", allSnapshot.size);
      
      if (!allSnapshot.empty) {
        console.log("Firestore: Found item without isActive filter:", allSnapshot.docs[0].data());
      }
      
      return undefined;
    }
    
    const doc = snapshot.docs[0];
    const data = doc.data();
    console.log("Firestore: Found standard item data:", data);
    
    const item = {
      id: data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000),
      huntId: data.huntId || 0,
      locationId: data.locationId || 0,
      name: data.name || "Unnamed Item",
      description: data.description || "No description provided",
      qrCode: data.qrCode || "",
      imageUrl: data.imageUrl || null,
      imagePath: data.imagePath || null,
      isActive: data.isActive !== false,
      isExclusive: data.isExclusive || false,
      quantityAvailable: data.quantityAvailable || null,
      status: data.status || (data.isActive !== false ? "active" : "inactive"),
      scheduledReleaseDate: data.scheduledReleaseDate || null,
      showLocationForScheduled: data.showLocationForScheduled || false,
      mysteryMode: data.mysteryMode || false,
      hasMultipleQRs: data.hasMultipleQRs || false,
      qrGenerationStatus: data.qrGenerationStatus || 'not_generated',
      createdAt: data.createdAt || new Date(),
    } as Item;
    
    console.log("Firestore: Returning standard item:", item);
    return item;
  }

  async getItem(id: number): Promise<Item | undefined> {
    try {
      console.log("Firestore: Getting item by ID:", id);
      const doc = await collections.items.doc(id.toString()).get();
      if (!doc.exists) return undefined;
      
      const data = doc.data();
      if (!data) return undefined;
      
      const item = {
        id: data.id || parseInt(doc.id),
        huntId: data.huntId || 0,
        locationId: data.locationId || 0,
        name: data.name || "Unnamed Item",
        description: data.description || "No description provided",
        qrCode: data.qrCode || "",
        isActive: data.isActive !== false,
        createdAt: data.createdAt || new Date(),
        imageUrl: data.imageUrl || null,
        imagePath: data.imagePath || null,
        isExclusive: data.isExclusive || false,
        quantityAvailable: data.quantityAvailable || null,
        status: data.status || (data.isActive !== false ? "active" : "inactive"),
        scheduledReleaseDate: data.scheduledReleaseDate || null,
        showLocationForScheduled: data.showLocationForScheduled || false,
        mysteryMode: data.mysteryMode || false,
        hasMultipleQRs: data.hasMultipleQRs || false,
        qrGenerationStatus: data.qrGenerationStatus || 'not_generated',
      } as Item;
      
      console.log("Firestore: Found item:", JSON.stringify(item, null, 2));
      return item;
    } catch (error) {
      console.error("Firestore: Error getting item by ID:", error);
      throw error;
    }
  }

  async createItem(itemData: InsertItem): Promise<Item> {
    const id = Date.now();
    const item: Item = {
      id,
      ...itemData,
      description: itemData.description || null,
      imageUrl: itemData.imageUrl || null,
      imagePath: itemData.imagePath || null,
      isActive: itemData.isActive ?? true,
      isExclusive: itemData.isExclusive ?? false,
      quantityAvailable: itemData.quantityAvailable || null,
      showLocationForScheduled: (itemData as any).showLocationForScheduled || false,
      mysteryMode: (itemData as any).mysteryMode || false,
      createdAt: new Date(),
    };

    await collections.items.doc(id.toString()).set(item);
    return item;
  }

  async updateItem(id: number, updates: Partial<Item>): Promise<Item> {
    try {
      // Find the document with matching ID field
      const querySnapshot = await collections.items.where('id', '==', id).get();
      
      if (querySnapshot.empty) {
        throw new Error(`Item with ID ${id} not found`);
      }
      
      // Process updates - Firestore automatically handles Date to Timestamp conversion
      const processedUpdates = { ...updates };
      
      // Update the first matching document
      const doc = querySnapshot.docs[0];
      await doc.ref.update(processedUpdates);
      
      // Get the updated document
      const updatedDoc = await doc.ref.get();
      const data = updatedDoc.data();
      
      return {
        id: data.id,
        name: data.name,
        description: data.description,
        createdAt: data.createdAt?.toDate() || new Date(),
        huntId: data.huntId,
        locationId: data.locationId,
        qrCode: data.qrCode,
        imageUrl: data.imageUrl,
        imagePath: data.imagePath,
        status: data.status,
        isExclusive: data.isExclusive || false,
        quantityAvailable: data.quantityAvailable || null,
        scheduledReleaseDate: data.scheduledReleaseDate ? 
          (data.scheduledReleaseDate.toDate ? data.scheduledReleaseDate.toDate() : new Date(data.scheduledReleaseDate)) : null,
        showLocationForScheduled: data.showLocationForScheduled || false,
        mysteryMode: data.mysteryMode || false
      } as Item;
    } catch (error) {
      console.error(`Error updating item ${id}:`, error);
      throw error;
    }
  }

  async deleteItem(id: number): Promise<void> {
    try {
      console.log("Firestore: Attempting to delete item with ID:", id);
      
      // Find the document with matching ID field (same logic as updateItem)
      const querySnapshot = await collections.items.where('id', '==', id).get();
      
      if (querySnapshot.empty) {
        console.log("Firestore: No item found with ID:", id);
        throw new Error(`Item with ID ${id} not found`);
      }
      
      // Delete the first matching document
      const doc = querySnapshot.docs[0];
      console.log("Firestore: Found item document, deleting...");
      await doc.ref.delete();
      console.log("Firestore: Item deleted successfully:", id);
    } catch (error) {
      console.error(`Firestore: Error deleting item ${id}:`, error);
      throw error;
    }
  }

  // Raffle entry methods
  async createRaffleEntry(entryData: InsertRaffleEntry): Promise<RaffleEntry> {
    const docRef = await collections.raffleEntries.add({
      ...entryData,
      timestamp: new Date(),
    });
    const doc = await docRef.get();
    return { id: parseInt(docRef.id), ...doc.data() } as RaffleEntry;
  }

  async getRaffleEntriesByHunt(huntId: number): Promise<any[]> {
    try {
      console.log("Fetching raffle entries for huntId:", huntId);
      const snapshot = await collections.raffleEntries.where('huntId', '==', huntId).get();
      console.log("Raffle entries snapshot size for hunt", huntId, ":", snapshot.size);
      
      // Check specifically for Test 6 entry D4JS56G0UdEqYU8C3bx6
      const test6EntryExists = snapshot.docs.some(doc => doc.id === "D4JS56G0UdEqYU8C3bx6");
      console.log("Test 6 entry D4JS56G0UdEqYU8C3bx6 exists in snapshot:", test6EntryExists);
      
      if (test6EntryExists) {
        const test6Doc = snapshot.docs.find(doc => doc.id === "D4JS56G0UdEqYU8C3bx6");
        console.log("Test 6 entry data:", test6Doc?.data());
      }
      
      if (snapshot.empty) {
        console.log("No raffle entries found for huntId:", huntId);
        return [];
      }

      // Get all users upfront to avoid multiple queries
      console.log("Pre-fetching all users for raffle entries...");
      const allUsersSnapshot = await collections.users.get();
      const usersMap = new Map();
      console.log("Raw users snapshot size:", allUsersSnapshot.size);
      
      allUsersSnapshot.docs.forEach(doc => {
        const userData = doc.data();
        console.log("Processing user document:", doc.id, "with data keys:", Object.keys(userData));
        
        if (userData.id) {
          usersMap.set(userData.id, userData);
          console.log("Mapped user by ID field:", userData.id, "email:", userData.email);
        }
        // Also map by document ID as fallback
        usersMap.set(doc.id, userData);
        console.log("Mapped user by doc ID:", doc.id, "email:", userData.email);
      });
      console.log("Pre-fetched users map size:", usersMap.size);
      console.log("Users map keys (first 10):", Array.from(usersMap.keys()).slice(0, 10));
      
      // Get all profiles upfront to avoid multiple queries
      console.log("Pre-fetching all profiles for raffle entries...");
      const allProfilesSnapshot = await collections.profiles.get();
      const profilesMap = new Map();
      console.log("Raw profiles snapshot size:", allProfilesSnapshot.size);
      
      allProfilesSnapshot.docs.forEach(doc => {
        const profileData = doc.data();
        console.log("Processing profile document:", doc.id, "with data keys:", Object.keys(profileData));
        
        if (profileData.id) {
          profilesMap.set(profileData.id, profileData);
          console.log("Mapped profile by ID field:", profileData.id, "userId:", profileData.userId);
        }
        // Also map by document ID as fallback
        profilesMap.set(doc.id, profileData);
        console.log("Mapped profile by doc ID:", doc.id, "userId:", profileData.userId);
      });
      console.log("Pre-fetched profiles map size:", profilesMap.size);
      console.log("Profiles map keys (first 10):", Array.from(profilesMap.keys()).slice(0, 10));
      
      const entries = await Promise.all(snapshot.docs.map(async (doc) => {
        const data = doc.data();
        
        // DEBUG: Log every single raffle entry being processed
        console.log("=== PROCESSING RAFFLE ENTRY ===");
        console.log("Entry ID:", doc.id);
        console.log("Entry data:", JSON.stringify(data, null, 2));
        
        let profileFirstName = '';
        let profileLastName = '';
        let userFirstName = '';
        let userLastName = '';
        let userEmail = '';
        
        if (data.profileId) {
          try {
            console.log("=== RAFFLE ENTRY PROFILE LOOKUP ===");
            console.log("Looking up profile for profileId:", data.profileId, "type:", typeof data.profileId);
            console.log("Trying profilesMap.get with Number:", Number(data.profileId));
            console.log("Trying profilesMap.get with String:", data.profileId.toString());
            
            // Try to find profile in our pre-fetched map
            let profile = profilesMap.get(Number(data.profileId)) || profilesMap.get(data.profileId.toString());
            console.log("Profile found in map:", !!profile);
            
            if (!profile) {
              console.log("Profile not found in map, trying direct query");
              // Fallback to direct query if not in map
              let profileSnapshot = await collections.profiles.doc(data.profileId.toString()).get();
              if (profileSnapshot.exists) {
                profile = profileSnapshot.data();
                console.log("Found profile by direct document query:", profile);
              } else {
                // Try finding by id field
                const profileQuerySnapshot = await collections.profiles
                  .where('id', '==', Number(data.profileId))
                  .get();
                
                if (!profileQuerySnapshot.empty) {
                  profile = profileQuerySnapshot.docs[0].data();
                  console.log("Found profile by id field query:", profile);
                }
              }
            } else {
              console.log("Found profile in pre-fetched map:", profile);
            }
            
            if (profile) {
              profileFirstName = profile.firstName || '';
              profileLastName = profile.lastName || '';
              
              // Get user information
              if (profile.userId) {
                console.log("=== USER LOOKUP ===");
                console.log("Looking up user for userId:", profile.userId, "type:", typeof profile.userId);
                console.log("Trying usersMap.get with Number:", Number(profile.userId));
                console.log("Trying usersMap.get with String:", profile.userId.toString());
                
                // Try multiple formats to find user in pre-fetched map
                let user = usersMap.get(Number(profile.userId)) || 
                          usersMap.get(profile.userId.toString()) ||
                          usersMap.get(String(profile.userId)) ||
                          usersMap.get(parseInt(profile.userId));
                
                console.log("User found in map:", !!user);
                if (user) {
                  console.log("Found user in map with email:", user.email);
                }
                
                if (!user) {
                  console.log("User not found in map, trying all available lookup methods");
                  
                  // Method 1: Try direct document lookup
                  try {
                    let userSnapshot = await collections.users.doc(profile.userId.toString()).get();
                    if (userSnapshot.exists) {
                      user = userSnapshot.data();
                      console.log("Found user by direct document query:", user?.email);
                    }
                  } catch (e) {
                    console.log("Direct document query failed:", e.message);
                  }
                  
                  // Method 2: Try by numeric id field
                  if (!user) {
                    try {
                      const userQuerySnapshot = await collections.users
                        .where('id', '==', Number(profile.userId))
                        .get();
                      
                      if (!userQuerySnapshot.empty) {
                        user = userQuerySnapshot.docs[0].data();
                        console.log("Found user by numeric id field query:", user?.email);
                      }
                    } catch (e) {
                      console.log("Numeric id field query failed:", e.message);
                    }
                  }
                  
                  // Method 3: Try by string id field
                  if (!user) {
                    try {
                      const userQuerySnapshot = await collections.users
                        .where('id', '==', profile.userId.toString())
                        .get();
                      
                      if (!userQuerySnapshot.empty) {
                        user = userQuerySnapshot.docs[0].data();
                        console.log("Found user by string id field query:", user?.email);
                      }
                    } catch (e) {
                      console.log("String id field query failed:", e.message);
                    }
                  }
                  
                  // Method 4: Try scanning all users for a match (last resort)
                  if (!user) {
                    console.log("Scanning all users for matching userId...");
                    for (const [key, userData] of usersMap.entries()) {
                      if (userData.id == profile.userId || key == profile.userId) {
                        user = userData;
                        console.log("Found user by scanning all users:", user?.email);
                        break;
                      }
                    }
                  }
                }
                
                if (user) {
                  userFirstName = user.firstName || '';
                  userLastName = user.lastName || '';
                  userEmail = user.email || '';
                  console.log("=== FINAL USER DATA ===");
                  console.log("Final user email for entry:", userEmail);
                  console.log("Final user firstName:", userFirstName);
                  console.log("Final user lastName:", userLastName);
                } else {
                  console.error("=== USER NOT FOUND ===");
                  console.error("No user found for userId:", profile.userId);
                  console.error("Available user IDs in map:", Array.from(usersMap.keys()).slice(0, 20));
                }
              } else {
                console.warn("Profile has no userId:", profile);
              }
            } else {
              console.warn("No profile found for profileId:", data.profileId);
            }
          } catch (error) {
            console.error("Error fetching profile/user for profileId:", data.profileId, error);
          }
        }

        const submittedDate = data.timestamp && data.timestamp.toDate 
          ? data.timestamp.toDate() 
          : new Date(data.timestamp || Date.now());

        return {
          id: doc.id,
          huntId: data.huntId,
          profileId: data.profileId,
          entryType: data.entryType,
          validated: data.validated || false,
          submittedAt: submittedDate,
          profileFirstName: profileFirstName || 'Unknown',
          profileLastName: profileLastName || 'Profile',
          userFirstName: userFirstName || '',
          userLastName: userLastName || '',
          userEmail: userEmail || 'No email found'
        };
      }));
      
      console.log("Returning", entries.length, "raffle entries for hunt", huntId);
      return entries;
    } catch (error) {
      console.error("Error fetching raffle entries for hunt:", huntId, error);
      throw error;
    }
  }

  async getAllRaffleEntries(): Promise<any[]> {
    try {
      const snapshot = await collections.raffleEntries.get();
      
      // Get all users upfront to avoid multiple queries
      console.log("Pre-fetching all users for raffle entries...");
      const allUsersSnapshot = await collections.users.get();
      const usersMap = new Map();
      console.log("Raw users snapshot size:", allUsersSnapshot.size);
      
      allUsersSnapshot.docs.forEach(doc => {
        const userData = doc.data();
        console.log("Processing user document:", doc.id, "with data keys:", Object.keys(userData));
        
        if (userData.id) {
          usersMap.set(userData.id, userData);
          console.log("Mapped user by ID field:", userData.id, "email:", userData.email);
        }
        // Also map by document ID as fallback
        usersMap.set(doc.id, userData);
        console.log("Mapped user by doc ID:", doc.id, "email:", userData.email);
      });
      console.log("Pre-fetched users map size:", usersMap.size);
      console.log("Users map keys (first 10):", Array.from(usersMap.keys()).slice(0, 10));
      
      // Get all profiles upfront to avoid multiple queries
      console.log("Pre-fetching all profiles for raffle entries...");
      const allProfilesSnapshot = await collections.profiles.get();
      const profilesMap = new Map();
      console.log("Raw profiles snapshot size:", allProfilesSnapshot.size);
      
      allProfilesSnapshot.docs.forEach(doc => {
        const profileData = doc.data();
        console.log("Processing profile document:", doc.id, "with data keys:", Object.keys(profileData));
        
        if (profileData.id) {
          profilesMap.set(profileData.id, profileData);
          console.log("Mapped profile by ID field:", profileData.id, "userId:", profileData.userId);
        }
        // Also map by document ID as fallback
        profilesMap.set(doc.id, profileData);
        console.log("Mapped profile by doc ID:", doc.id, "userId:", profileData.userId);
      });
      console.log("Pre-fetched profiles map size:", profilesMap.size);
      console.log("Profiles map keys (first 10):", Array.from(profilesMap.keys()).slice(0, 10));
      
      const entries = await Promise.all(snapshot.docs.map(async (doc) => {
        const data = doc.data();
        
        // Get profile information
        let profileFirstName = '';
        let profileLastName = '';
        let userFirstName = '';
        let userLastName = '';
        let userEmail = '';
        
        if (data.profileId) {
          try {
            console.log("=== RAFFLE ENTRY PROFILE LOOKUP ===");
            console.log("Looking up profile for profileId:", data.profileId, "type:", typeof data.profileId);
            console.log("Trying profilesMap.get with Number:", Number(data.profileId));
            console.log("Trying profilesMap.get with String:", data.profileId.toString());
            
            // Try to find profile in our pre-fetched map
            let profile = profilesMap.get(Number(data.profileId)) || profilesMap.get(data.profileId.toString());
            console.log("Profile found in map:", !!profile);
            
            if (!profile) {
              console.log("Profile not found in map, trying direct query");
              // Fallback to direct query if not in map
              let profileSnapshot = await collections.profiles.doc(data.profileId.toString()).get();
              if (profileSnapshot.exists) {
                profile = profileSnapshot.data();
                console.log("Found profile by direct document query:", profile);
              } else {
                // Try finding by id field
                const querySnapshot = await collections.profiles
                  .where('id', '==', Number(data.profileId))
                  .get();
                
                if (!querySnapshot.empty) {
                  profile = querySnapshot.docs[0].data();
                  console.log("Found profile by id field query:", profile);
                }
              }
            } else {
              console.log("Found profile in pre-fetched map:", profile);
            }
            
            if (profile) {
              profileFirstName = profile.firstName || '';
              profileLastName = profile.lastName || '';
              
              // Get user information
              if (profile.userId) {
                console.log("=== USER LOOKUP ===");
                console.log("Looking up user for userId:", profile.userId, "type:", typeof profile.userId);
                console.log("Trying usersMap.get with Number:", Number(profile.userId));
                console.log("Trying usersMap.get with String:", profile.userId.toString());
                
                // Try multiple formats to find user in pre-fetched map
                let user = usersMap.get(Number(profile.userId)) || 
                          usersMap.get(profile.userId.toString()) ||
                          usersMap.get(String(profile.userId)) ||
                          usersMap.get(parseInt(profile.userId));
                
                console.log("User found in map:", !!user);
                if (user) {
                  console.log("Found user in map with email:", user.email);
                }
                
                if (!user) {
                  console.log("User not found in map, trying all available lookup methods");
                  
                  // Method 1: Try direct document lookup
                  try {
                    let userSnapshot = await collections.users.doc(profile.userId.toString()).get();
                    if (userSnapshot.exists) {
                      user = userSnapshot.data();
                      console.log("Found user by direct document query:", user?.email);
                    }
                  } catch (e) {
                    console.log("Direct document query failed:", e.message);
                  }
                  
                  // Method 2: Try by numeric id field
                  if (!user) {
                    try {
                      const userQuerySnapshot = await collections.users
                        .where('id', '==', Number(profile.userId))
                        .get();
                      
                      if (!userQuerySnapshot.empty) {
                        user = userQuerySnapshot.docs[0].data();
                        console.log("Found user by numeric id field query:", user?.email);
                      }
                    } catch (e) {
                      console.log("Numeric id field query failed:", e.message);
                    }
                  }
                  
                  // Method 3: Try by string id field
                  if (!user) {
                    try {
                      const userQuerySnapshot = await collections.users
                        .where('id', '==', profile.userId.toString())
                        .get();
                      
                      if (!userQuerySnapshot.empty) {
                        user = userQuerySnapshot.docs[0].data();
                        console.log("Found user by string id field query:", user?.email);
                      }
                    } catch (e) {
                      console.log("String id field query failed:", e.message);
                    }
                  }
                  
                  // Method 4: Try scanning all users for a match (last resort)
                  if (!user) {
                    console.log("Scanning all users for matching userId...");
                    for (const [key, userData] of usersMap.entries()) {
                      if (userData.id == profile.userId || key == profile.userId) {
                        user = userData;
                        console.log("Found user by scanning all users:", user?.email);
                        break;
                      }
                    }
                  }
                }
                
                if (user) {
                  userFirstName = user.firstName || '';
                  userLastName = user.lastName || '';
                  userEmail = user.email || '';
                  console.log("=== FINAL USER DATA ===");
                  console.log("Final user email for entry:", userEmail);
                  console.log("Final user firstName:", userFirstName);
                  console.log("Final user lastName:", userLastName);
                } else {
                  console.error("=== USER NOT FOUND ===");
                  console.error("No user found for userId:", profile.userId);
                  console.error("Available user IDs in map:", Array.from(usersMap.keys()).slice(0, 20));
                }
              } else {
                console.warn("Profile has no userId:", profile);
              }
            } else {
              console.warn("No profile found for profileId:", data.profileId);
            }
          } catch (error) {
            console.error("Error fetching profile/user data for raffle entry:", error);
            console.error("Error details:", error.message, error.stack);
          }
        } else {
          console.warn("Raffle entry has no profileId:", doc.id);
        }
        
        // Convert Firestore timestamp to JavaScript Date
        let submittedDate = new Date();
        if (data.submittedAt && data.submittedAt._seconds) {
          submittedDate = new Date(data.submittedAt._seconds * 1000);
        } else if (data.timestamp && data.timestamp._seconds) {
          submittedDate = new Date(data.timestamp._seconds * 1000);
        } else if (data.submittedAt) {
          submittedDate = data.submittedAt;
        } else if (data.timestamp) {
          submittedDate = data.timestamp;
        }

        return {
          id: doc.id,
          huntId: data.huntId,
          profileId: data.profileId,
          entryType: data.entryType,
          validated: data.validated || false,
          submittedAt: submittedDate,
          profileFirstName: profileFirstName || 'Unknown',
          profileLastName: profileLastName || 'Profile',
          userFirstName: userFirstName || '',
          userLastName: userLastName || '',
          userEmail: userEmail || 'No email found'
        };
      }));
      
      return entries;
    } catch (error) {
      console.error("Error fetching raffle entries:", error);
      throw error;
    }
  }

  async updateRaffleEntry(id: string, updates: Partial<RaffleEntry>): Promise<RaffleEntry> {
    try {
      const entryRef = collections.raffleEntries.doc(id);
      await entryRef.update(updates);
      
      const updatedDoc = await entryRef.get();
      const data = updatedDoc.data();
      
      return {
        id: updatedDoc.id,
        ...data
      } as RaffleEntry;
    } catch (error) {
      console.error("Error updating raffle entry:", error);
      throw error;
    }
  }

  async deleteRaffleEntry(id: string | number): Promise<void> {
    try {
      console.log("=== DELETE RAFFLE ENTRY ===");
      console.log("Target ID:", id, "type:", typeof id);
      
      // Try deleting by document ID first (for string IDs)
      if (typeof id === 'string') {
        try {
          const docRef = collections.raffleEntries.doc(id);
          const doc = await docRef.get();
          if (doc.exists) {
            console.log("Found document by ID, deleting:", id);
            await docRef.delete();
            console.log(`Successfully deleted raffle entry by document ID: ${id}`);
            return;
          } else {
            console.log("Document does not exist with ID:", id);
          }
        } catch (error) {
          console.log("Failed to delete by document ID, trying by field search", error);
        }
      }
      
      // Fall back to finding by ID field
      console.log("Attempting field search for ID:", id);
      const raffleEntriesSnapshot = await collections.raffleEntries
        .where('id', '==', id)
        .get();
      
      console.log("Field search results - empty:", raffleEntriesSnapshot.empty, "size:", raffleEntriesSnapshot.size);
      
      if (raffleEntriesSnapshot.empty) {
        console.log("No documents found with ID field:", id);
        throw new Error(`Raffle entry with ID ${id} not found`);
      }
      
      // Delete the document
      const doc = raffleEntriesSnapshot.docs[0];
      console.log("Found document to delete - doc ID:", doc.id, "data:", doc.data());
      await doc.ref.delete();
      
      console.log(`Successfully deleted raffle entry by field search: ${id}, document ID: ${doc.id}`);
    } catch (error) {
      console.error("Error deleting raffle entry:", error);
      throw error;
    }
  }

  // Analytics methods
  async getDailyCollections(days: number): Promise<any[]> {
    console.log(`=== DAILY COLLECTIONS DEBUG START ===`);
    console.log(`Requested days: ${days}`);

    // Helper function to convert UTC timestamp to Eastern Time date string
    const toEasternDateString = (utcDate: Date): string => {
      // Convert to Eastern Time (UTC-5 standard, UTC-4 daylight)
      const easternDate = new Date(utcDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
      return easternDate.toISOString().split('T')[0];
    };

    // Use Eastern Time for date calculations
    const nowEastern = new Date(new Date().toLocaleString("en-US", {timeZone: "America/New_York"}));
    const endDate = new Date(nowEastern);
    endDate.setHours(23, 59, 59, 999); // End of day in Eastern
    const startDate = new Date(nowEastern);
    startDate.setDate(startDate.getDate() - days + 1); // +1 to include today
    startDate.setHours(0, 0, 0, 0); // Start of day in Eastern

    console.log(`Date range - Start: ${startDate.toISOString()}, End: ${endDate.toISOString()}`);
    console.log(`Current Eastern Time: ${nowEastern.toISOString()}`);

    // First, let's get ALL collections to compare
    const allCollectionsSnapshot = await collections.collections.get();
    console.log(`Total collections in database: ${allCollectionsSnapshot.size}`);

    // Show sample dates from all collections with both UTC and Eastern formatting
    const allDates: string[] = [];
    allCollectionsSnapshot.docs.slice(0, 10).forEach(doc => {
      const data = doc.data();
      const submittedAt = data.submittedAt?.toDate();
      if (submittedAt) {
        const utcDate = submittedAt.toISOString().split('T')[0];
        const easternDate = toEasternDateString(submittedAt);
        allDates.push(`${utcDate} (Eastern: ${easternDate})`);
      }
    });
    console.log(`Sample collection dates from all collections:`, allDates);

    const dailyCounts = new Map<string, number>();
    
    // Initialize all days with 0 using Eastern Time dates
    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().split('T')[0]; // Eastern date string
      dailyCounts.set(dateStr, 0);
    }

    const allKeys = Array.from(dailyCounts.keys()).sort();
    console.log(`Initialized date range keys (${allKeys.length} total):`, allKeys);

    // Query collections from the past X days (using wider UTC range to ensure we catch all Eastern Time collections)
    const utcStartDate = new Date(startDate.getTime() - (6 * 60 * 60 * 1000)); // Start 6 hours earlier in UTC
    const utcEndDate = new Date(endDate.getTime() + (6 * 60 * 60 * 1000)); // End 6 hours later in UTC
    
    const snapshot = await collections.collections
      .where('submittedAt', '>=', utcStartDate)
      .where('submittedAt', '<=', utcEndDate)
      .get();

    console.log(`Collections found in wide UTC date range query: ${snapshot.size}`);

    // Count collections by day using Eastern Time dates
    let processedCount = 0;
    let skippedCount = 0;
    const sampleProcessedDates: string[] = [];
    const sampleSkippedDates: string[] = [];

    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const submittedAt = data.submittedAt?.toDate();
      if (submittedAt) {
        const easternDateStr = toEasternDateString(submittedAt);
        if (dailyCounts.has(easternDateStr)) {
          dailyCounts.set(easternDateStr, (dailyCounts.get(easternDateStr) || 0) + 1);
          processedCount++;
          if (sampleProcessedDates.length < 5) {
            sampleProcessedDates.push(easternDateStr);
          }
        } else {
          skippedCount++;
          if (sampleSkippedDates.length < 5) {
            sampleSkippedDates.push(`${easternDateStr} (${submittedAt.toISOString()})`);
          }
        }
      }
    });

    console.log(`Processed collections: ${processedCount}, Skipped: ${skippedCount}`);
    console.log(`Sample processed dates:`, sampleProcessedDates);
    console.log(`Sample skipped dates:`, sampleSkippedDates);

    const totalFromDaily = Array.from(dailyCounts.values()).reduce((sum, count) => sum + count, 0);
    console.log(`Total collections in daily aggregation: ${totalFromDaily}`);
    console.log(`=== DAILY COLLECTIONS DEBUG END ===`);

    // Convert to array and sort by date
    return Array.from(dailyCounts.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async getAllProfiles(): Promise<Profile[]> {
    try {
      console.log('Firestore: Getting all profiles');
      const snapshot = await collections.profiles.get();
      console.log(`Firestore: Profiles query result - empty: ${snapshot.empty} size: ${snapshot.size}`);
      
      const profiles = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: parseInt(doc.id), // Use doc.id (document ID) instead of data.id
          userId: data.userId,
          firstName: data.firstName,
          lastName: data.lastName,
          birthMonth: data.birthMonth,
          birthDay: data.birthDay,
          isSelf: data.isSelf,
          createdAt: data.createdAt?.toDate() || new Date()
        } as Profile;
      });
      
      console.log(`Firestore: Found ${profiles.length} profiles`);
      return profiles;
    } catch (error: any) {
      console.error('Firestore: Error getting all profiles:', error.message);
      throw error;
    }
  }

  async deleteProfile(id: number): Promise<void> {
    try {
      console.log(`Firestore: Deleting profile ${id}`);
      const docRef = collections.profiles.doc(id.toString());
      const doc = await docRef.get();
      
      if (!doc.exists) {
        console.log(`Firestore: Profile ${id} not found for deletion`);
        return;
      }
      
      await docRef.delete();
      console.log(`Firestore: Profile ${id} deleted successfully`);
    } catch (error: any) {
      console.error(`Firestore: Error deleting profile ${id}:`, error.message);
      throw error;
    }
  }

  // User activity tracking methods
  async updateUserActivity(firebaseUid: string): Promise<void> {
    try {
      const activityRef = adminDb.collection('userActivity').doc(firebaseUid);
      await activityRef.set({
        lastActivity: FieldValue.serverTimestamp(),
        firebaseUid
      }, { merge: true });
    } catch (error: any) {
      console.error(`Error updating user activity for ${firebaseUid}:`, error.message);
      throw error;
    }
  }

  async getActiveUsers(timeWindowMinutes: number = 5): Promise<{firebaseUid: string, lastActivity: Date, email: string}[]> {
    try {
      const cutoffTime = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
      
      // Get activity records from the last timeWindowMinutes
      const activitySnapshot = await adminDb.collection('userActivity')
        .where('lastActivity', '>=', cutoffTime)
        .get();
      
      const activeUsers = [];
      
      for (const doc of activitySnapshot.docs) {
        const activityData = doc.data();
        const firebaseUid = doc.id;
        
        // Get user details
        const user = await this.getUserByFirebaseUid(firebaseUid);
        if (user) {
          activeUsers.push({
            firebaseUid,
            lastActivity: activityData.lastActivity?.toDate() || new Date(),
            email: user.email
          });
        }
      }
      
      return activeUsers.sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
    } catch (error: any) {
      console.error('Error getting active users:', error.message);
      throw error;
    }
  }

  async cleanupInactiveUsers(): Promise<void> {
    try {
      // Remove activity records older than 1 hour
      const cutoffTime = new Date(Date.now() - 60 * 60 * 1000);
      
      const oldActivitySnapshot = await adminDb.collection('userActivity')
        .where('lastActivity', '<', cutoffTime)
        .get();
      
      const batch = adminDb.batch();
      oldActivitySnapshot.docs.forEach((doc: any) => {
        batch.delete(doc.ref);
      });
      
      await batch.commit();
      console.log(`Cleaned up ${oldActivitySnapshot.size} inactive user activity records`);
    } catch (error: any) {
      console.error('Error cleaning up inactive users:', error.message);
      throw error;
    }
  }

  async deleteCollection(id: string | number): Promise<void> {
    try {
      console.log(`Firestore: Deleting collection ${id}`);
      
      // If id is a string (Firestore document ID), delete directly
      if (typeof id === 'string') {
        const docRef = adminDb.collection('collections').doc(id);
        const doc = await docRef.get();
        
        if (!doc.exists) {
          console.log(`Firestore: Collection document ${id} not found for deletion`);
          return;
        }
        
        await docRef.delete();
        console.log(`Firestore: Collection ${id} deleted successfully`);
      } else {
        // Legacy support for numeric IDs (if needed)
        const snapshot = await adminDb.collection('collections').where('id', '==', id).get();
        
        if (snapshot.empty) {
          console.log(`Firestore: Collection ${id} not found for deletion`);
          return;
        }
        
        const doc = snapshot.docs[0];
        await doc.ref.delete();
        console.log(`Firestore: Collection ${id} deleted successfully`);
      }
    } catch (error: any) {
      console.error(`Firestore: Error deleting collection ${id}:`, error.message);
      throw error;
    }
  }

  async getCollectionsWithDetails(): Promise<any[]> {
    try {
      console.log('Firestore: Fetching collections with detailed information...');
      
      // Get all collections
      const collectionsSnapshot = await adminDb.collection('collections').get();
      console.log(`Found ${collectionsSnapshot.size} collections`);
      
      const detailedCollections = [];
      
      for (const collectionDoc of collectionsSnapshot.docs) {
        const collectionData = collectionDoc.data();
        
        try {
          // Add the document ID to the collection data
          const collectionId = collectionDoc.id;
          collectionData.id = collectionId;
          
          console.log(`Processing collection: ${JSON.stringify(collectionData, null, 2)}`);
          
          // Get profile information using document ID
          const profileDoc = await adminDb.collection('profiles').doc(collectionData.profileId.toString()).get();
          
          if (!profileDoc.exists) {
            console.log(`Profile ${collectionData.profileId} not found for collection ${collectionData.id}`);
            continue;
          }
          
          const profileData = profileDoc.data();
          if (!profileData) {
            console.log(`Profile data is empty for profile ${collectionData.profileId}`);
            continue;
          }
          console.log(`Found profile: ${JSON.stringify(profileData, null, 2)}`);
          
          // Get user information using document ID
          const userDoc = await adminDb.collection('users').doc(profileData.userId.toString()).get();
          
          if (!userDoc.exists) {
            console.log(`User ${profileData.userId} not found for profile ${collectionData.profileId}`);
            continue;
          }
          
          const userData = userDoc.data();
          if (!userData) {
            console.log(`User data is empty for user ${profileData.userId}`);
            continue;
          }
          console.log(`Found user: ${userData.email}`);
          
          // Get item information using document ID
          const itemDoc = await adminDb.collection('items').doc(collectionData.itemId.toString()).get();
          
          if (!itemDoc.exists) {
            console.log(`Item ${collectionData.itemId} not found for collection ${collectionData.id}`);
            continue;
          }
          
          const itemData = itemDoc.data();
          if (!itemData) {
            console.log(`Item data is empty for item ${collectionData.itemId}`);
            continue;
          }
          console.log(`Found item: ${itemData.name}`);
          
          // Get location information using locationId
          const locationDoc = await adminDb.collection('locations').doc(itemData.locationId.toString()).get();
          
          let locationName = 'Unknown Location';
          if (locationDoc.exists) {
            const locationData = locationDoc.data();
            if (locationData) {
              locationName = locationData.name || 'Unknown Location';
              console.log(`Found location: ${locationName}`);
            }
          } else {
            console.log(`Location ${itemData.locationId} not found for item ${itemData.id}`);
          }
          
          // Combine all the information
          const detailedCollection = {
            id: collectionData.id,
            profileId: collectionData.profileId,
            itemId: collectionData.itemId,
            photoUrl: collectionData.photoUrl || null,
            photoStatus: collectionData.photoStatus || 'pending',
            submittedAt: collectionData.submittedAt?.toDate()?.toISOString() || new Date().toISOString(),
            profileName: `${profileData.firstName || ''} ${profileData.lastName || ''}`.trim(),
            userEmail: userData.email || 'Unknown Email',
            itemName: itemData.name || 'Unknown Item',
            locationName: locationName
          };
          
          console.log(`Successfully processed collection: ${JSON.stringify(detailedCollection, null, 2)}`);
          detailedCollections.push(detailedCollection);
          
        } catch (error: any) {
          console.error(`Error processing collection ${collectionData.id}:`, error.message);
          // Continue with next collection instead of failing completely
          continue;
        }
      }
      
      console.log(`Firestore: Returning ${detailedCollections.length} detailed collections`);
      return detailedCollections;
      
    } catch (error: any) {
      console.error('Firestore: Error fetching collections with details:', error.message);
      throw error;
    }
  }

  // Referral methods
  async generateReferralCode(userId: number): Promise<string> {
    try {
      // Check if user already has a referral code
      const userDoc = await collections.users.doc(userId.toString()).get();
      const userData = userDoc.data();
      
      if (userData?.referralCode) {
        return userData.referralCode;
      }
      
      // Generate a unique referral code
      let referralCode: string;
      let isUnique = false;
      
      while (!isUnique) {
        referralCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        
        // Check if this code already exists
        const existingSnapshot = await collections.users
          .where('referralCode', '==', referralCode)
          .limit(1)
          .get();
        
        if (existingSnapshot.empty) {
          isUnique = true;
        }
      }
      
      // Update user with referral code
      await collections.users.doc(userId.toString()).update({
        referralCode: referralCode!
      });
      
      return referralCode!;
    } catch (error) {
      console.error("Error generating referral code:", error);
      throw error;
    }
  }

  async getUserByReferralCode(referralCode: string): Promise<User | undefined> {
    try {
      console.log("Firestore: Looking up user by referral code:", referralCode);
      const snapshot = await collections.users
        .where('referralCode', '==', referralCode)
        .limit(1)
        .get();
      
      if (snapshot.empty) {
        console.log("Firestore: No user found with referral code:", referralCode);
        return undefined;
      }
      
      const doc = snapshot.docs[0];
      const data = doc.data();
      
      return {
        id: parseInt(doc.id),
        firebaseUid: data.firebaseUid,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        dateOfBirth: data.dateOfBirth,
        zipcode: data.zipcode,
        roles: data.roles || ['participant'],
        status: data.status || 'active',
        requiresPasswordReset: data.requiresPasswordReset || false,
        emailValidated: data.emailValidated || false,
        emailValidationCode: data.emailValidationCode || null,
        emailValidationExpiry: data.emailValidationExpiry || null,
        currentHunt: data.currentHunt || null,
        emailPreferences: data.emailPreferences || {},
        referralCode: data.referralCode || null,
        createdAt: data.createdAt?.toDate()
      } as User;
    } catch (error) {
      console.error("Error looking up user by referral code:", error);
      throw error;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    try {
      console.log("Firestore: Looking up user by email:", email);
      const snapshot = await collections.users
        .where('email', '==', email)
        .limit(1)
        .get();
      
      if (snapshot.empty) {
        console.log("Firestore: No user found with email:", email);
        return undefined;
      }
      
      const doc = snapshot.docs[0];
      const data = doc.data();
      
      return {
        id: parseInt(doc.id),
        firebaseUid: data.firebaseUid,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        dateOfBirth: data.dateOfBirth,
        zipcode: data.zipcode,
        roles: data.roles || ['participant'],
        status: data.status || 'active',
        requiresPasswordReset: data.requiresPasswordReset || false,
        emailValidated: data.emailValidated || false,
        emailValidationCode: data.emailValidationCode || null,
        emailValidationExpiry: data.emailValidationExpiry || null,
        currentHunt: data.currentHunt || null,
        emailPreferences: data.emailPreferences || {},
        referralCode: data.referralCode || null,
        createdAt: data.createdAt?.toDate()
      } as User;
    } catch (error) {
      console.error("Error looking up user by email:", error);
      throw error;
    }
  }

  async createReferral(referral: InsertReferral): Promise<Referral> {
    try {
      console.log("Firestore: Creating referral:", referral);
      
      const docRef = await collections.referrals.add({
        ...referral,
        createdAt: FieldValue.serverTimestamp()
      });
      
      const doc = await docRef.get();
      const data = doc.data();
      
      return {
        id: parseInt(doc.id),
        referrerUserId: data?.referrerUserId,
        referredUserId: data?.referredUserId,
        status: data?.status || 'pending',
        createdAt: data?.createdAt?.toDate(),
        completedAt: data?.completedAt?.toDate() || null,
        expiresAt: data?.expiresAt?.toDate()
      } as Referral;
    } catch (error) {
      console.error("Error creating referral:", error);
      throw error;
    }
  }

  async completeReferral(referredUserId: number): Promise<void> {
    try {
      console.log("=== FIRESTORE: COMPLETING REFERRAL ===");
      console.log("Firestore: Completing referral for user:", referredUserId);
      
      // Find pending referral for this user
      const snapshot = await collections.referrals
        .where('referredUserId', '==', referredUserId)
        .where('status', '==', 'pending')
        .limit(1)
        .get();
      
      console.log("Firestore: Referral query result - empty:", snapshot.empty, "size:", snapshot.size);
      
      if (snapshot.empty) {
        console.log("Firestore: No pending referral found for user:", referredUserId);
        return;
      }
      
      const referralDoc = snapshot.docs[0];
      const referralData = referralDoc.data();
      console.log("Firestore: Found referral data:", referralData);
      
      // Check if referral hasn't expired
      const now = new Date();
      const expiresAt = referralData.expiresAt?.toDate();
      
      if (expiresAt && now > expiresAt) {
        console.log("Firestore: Referral has expired, marking as expired");
        await referralDoc.ref.update({
          status: 'expired'
        });
        return;
      }
      
      console.log("Firestore: Marking referral as completed");
      // Mark referral as completed
      await referralDoc.ref.update({
        status: 'completed',
        completedAt: FieldValue.serverTimestamp()
      });
      
      // Add bonus raffle entry for the referrer
      const referrerUserId = referralData.referrerUserId;
      console.log("Firestore: Getting referrer user data for userId:", referrerUserId);
      
      // Get referrer user to find their current hunt
      const referrerDoc = await collections.users.doc(referrerUserId.toString()).get();
      const referrerData = referrerDoc.data();
      console.log("Firestore: Referrer user data:", referrerData);
      
      if (referrerData && referrerData.currentHunt) {
        console.log("Firestore: Referrer has currentHunt:", referrerData.currentHunt);
        
        // Check if the hunt has grand prizes enabled before creating raffle entry
        const huntDoc = await collections.hunts.doc(referrerData.currentHunt.toString()).get();
        const huntData = huntDoc.data();
        
        if (huntData && huntData.hasGrandPrize) {
          console.log("Firestore: Hunt has grand prize enabled, proceeding with raffle entry creation");
          
          // Get referrer's profiles and find the first one
          const profilesSnapshot = await collections.profiles
            .where('userId', '==', referrerUserId)
            .get();
          
          console.log("Firestore: Profiles query result - empty:", profilesSnapshot.empty, "size:", profilesSnapshot.size);
          
          if (!profilesSnapshot.empty) {
            // Sort profiles by createdAt and get the first one
            const profiles = profilesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            profiles.sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis());
            const profileData = profiles[0];
            console.log("Firestore: First profile data:", profileData);
            
            console.log("Firestore: Creating raffle entry with data:", {
              profileId: profileData.id,
              huntId: referrerData.currentHunt,
              entryType: 'referral',
              validated: true
            });
            
            // Create bonus raffle entry with huntId
            const raffleEntryRef = await collections.raffleEntries.add({
              profileId: profileData.id,
              huntId: referrerData.currentHunt,
              entryType: 'referral',
              validated: true,
              timestamp: FieldValue.serverTimestamp()
            });
            
            console.log("Firestore: Successfully added raffle entry with ID:", raffleEntryRef.id);
            console.log("Firestore: Added bonus raffle entry for referrer profile:", profileData.id, "in hunt:", referrerData.currentHunt);
          } else {
            console.log("Firestore: No profiles found for referrer userId:", referrerUserId);
          }
        } else {
          console.log("Firestore: Skipping raffle entry creation - Grand prize disabled for hunt:", referrerData.currentHunt);
        }
      } else {
        console.log("Firestore: Referrer has no current hunt, cannot create raffle entry");
        console.log("Firestore: Referrer data exists:", !!referrerData);
        console.log("Firestore: Referrer currentHunt:", referrerData?.currentHunt);
      }
      
      console.log("Firestore: Successfully completed referral for user:", referredUserId);
      console.log("=== FIRESTORE: REFERRAL COMPLETION END ===");
    } catch (error) {
      console.error("Error completing referral:", error);
      console.error("Referral completion error stack:", (error as any)?.stack);
      throw error;
    }
  }

  async expireOldReferrals(): Promise<void> {
    try {
      console.log("Firestore: Expiring old referrals");
      
      const now = new Date();
      const snapshot = await collections.referrals
        .where('status', '==', 'pending')
        .where('expiresAt', '<', now)
        .get();
      
      const batch = adminDb.batch();
      snapshot.docs.forEach(doc => {
        batch.update(doc.ref, { status: 'expired' });
      });
      
      await batch.commit();
      console.log(`Firestore: Expired ${snapshot.size} old referrals`);
    } catch (error) {
      console.error("Error expiring old referrals:", error);
      throw error;
    }
  }

  async getReferralStats(userId: number): Promise<{pending: number, completed: number}> {
    try {
      console.log("Firestore: Getting referral stats for user:", userId);
      
      const snapshot = await collections.referrals
        .where('referrerUserId', '==', userId)
        .get();
      
      let pending = 0;
      let completed = 0;
      
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.status === 'pending') {
          pending++;
        } else if (data.status === 'completed') {
          completed++;
        }
      });
      
      console.log(`Firestore: Found ${pending} pending and ${completed} completed referrals for user ${userId}`);
      return { pending, completed };
    } catch (error) {
      console.error("Error getting referral stats:", error);
      throw error;
    }
  }

  async getAllReferrals(): Promise<any[]> {
    try {
      console.log("Firestore: Getting all referrals with user emails");
      
      const snapshot = await collections.referrals.orderBy('createdAt', 'desc').get();
      const referrals = [];
      
      for (const doc of snapshot.docs) {
        const referralData = { id: doc.id, ...doc.data() };
        
        // Get referrer user email
        const referrerDoc = await collections.users.doc(referralData.referrerUserId.toString()).get();
        const referrerEmail = referrerDoc.exists ? referrerDoc.data()?.email : 'Unknown';
        
        // Get referred user email
        const referredDoc = await collections.users.doc(referralData.referredUserId.toString()).get();
        const referredEmail = referredDoc.exists ? referredDoc.data()?.email : 'Unknown';
        
        referrals.push({
          ...referralData,
          referrerEmail,
          referredEmail,
          createdAt: referralData.createdAt?.toDate ? referralData.createdAt.toDate() : new Date(referralData.createdAt)
        });
      }
      
      console.log(`Firestore: Retrieved ${referrals.length} referrals with user emails`);
      return referrals;
    } catch (error) {
      console.error("Error getting all referrals:", error);
      throw error;
    }
  }

  async getAdminReferralStats(): Promise<{totalPending: number, totalCompleted: number, totalReferrals: number, totalReferralsToday: number}> {
    try {
      console.log("Firestore: Getting admin referral stats");
      
      const snapshot = await collections.referrals.get();
      
      let totalPending = 0;
      let totalCompleted = 0;
      let totalReferralsToday = 0;
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        
        if (data.status === 'pending') {
          totalPending++;
        } else if (data.status === 'completed') {
          totalCompleted++;
        }
        
        // Check if created today (Eastern Time)
        const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
        const easternCreatedAt = new Date(createdAt.toLocaleString("en-US", {timeZone: "America/New_York"}));
        const easternToday = new Date(today.toLocaleString("en-US", {timeZone: "America/New_York"}));
        
        if (easternCreatedAt >= easternToday) {
          totalReferralsToday++;
        }
      });
      
      const totalReferrals = snapshot.size;
      
      console.log(`Firestore: Admin stats - Total: ${totalReferrals}, Pending: ${totalPending}, Completed: ${totalCompleted}, Today: ${totalReferralsToday}`);
      
      return {
        totalPending,
        totalCompleted,
        totalReferrals,
        totalReferralsToday
      };
    } catch (error) {
      console.error("Error getting admin referral stats:", error);
      throw error;
    }
  }

  // Grand Prize Winner methods
  async createGrandPrizeWinner(winnerData: InsertGrandPrizeWinner): Promise<GrandPrizeWinner> {
    try {
      console.log("Creating grand prize winner with data:", winnerData);
      
      // Generate a numeric ID for consistency with our schema
      const numericId = Date.now();
      
      const dataToStore = {
        ...winnerData,
        id: numericId, // Store the numeric ID in the document
        selectionTimestamp: new Date(),
        createdAt: new Date(),
      };
      
      const docRef = await collections.grandPrizeWinners.add(dataToStore);
      console.log("Document created with Firestore ID:", docRef.id, "and numeric ID:", numericId);
      
      const doc = await docRef.get();
      const data = doc.data();
      console.log("Document data:", data);
      
      const result = { 
        id: numericId,
        ...data,
        selectionTimestamp: data?.selectionTimestamp?.toDate() || new Date(),
        createdAt: data?.createdAt?.toDate() || new Date(),
      } as GrandPrizeWinner;
      
      console.log("Returning grand prize winner:", result);
      return result;
    } catch (error) {
      console.error("Error creating grand prize winner:", error);
      throw error;
    }
  }

  async getGrandPrizeWinnersByHunt(huntId: number): Promise<GrandPrizeWinner[]> {
    try {
      const snapshot = await collections.grandPrizeWinners.where('huntId', '==', huntId).get();
      const winners = [];
      
      for (const doc of snapshot.docs) {
        const data = doc.data();
        const winner = { 
          id: data.id || Date.now(), // Use stored ID or generate one
          ...data,
          selectionTimestamp: data.selectionTimestamp?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
        } as GrandPrizeWinner;
        
        // Enrich with profile and user information
        try {
          const profile = await this.getProfile(winner.profileId);
          const user = profile ? await this.getUser(profile.userId) : null;
          
          if (profile && user) {
            (winner as any).profileFirstName = profile.firstName;
            (winner as any).profileLastName = profile.lastName;
            (winner as any).userEmail = user.email;
          }
        } catch (enrichError) {
          console.error("Error enriching winner data:", enrichError);
          // Continue without enrichment
        }
        
        winners.push(winner);
      }
      
      return winners;
    } catch (error) {
      console.error("Error getting grand prize winners by hunt:", error);
      return [];
    }
  }

  async getAllGrandPrizeWinners(): Promise<GrandPrizeWinner[]> {
    try {
      const snapshot = await collections.grandPrizeWinners.get();
      const winners = [];
      
      for (const doc of snapshot.docs) {
        const data = doc.data();
        const winner = { 
          id: data.id || Date.now(), // Use stored ID or generate one
          ...data,
          selectionTimestamp: data.selectionTimestamp?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
        } as GrandPrizeWinner;
        
        // Enrich with profile and user information
        try {
          const profile = await this.getProfile(winner.profileId);
          const user = profile ? await this.getUser(profile.userId) : null;
          
          if (profile && user) {
            (winner as any).profileFirstName = profile.firstName;
            (winner as any).profileLastName = profile.lastName;
            (winner as any).userEmail = user.email;
          }
        } catch (enrichError) {
          console.error("Error enriching winner data:", enrichError);
          // Continue without enrichment
        }
        
        winners.push(winner);
      }
      
      return winners;
    } catch (error) {
      console.error("Error getting all grand prize winners:", error);
      return [];
    }
  }

  async deleteGrandPrizeWinner(winnerId: number): Promise<void> {
    try {
      const snapshot = await collections.grandPrizeWinners.where('id', '==', winnerId).get();
      
      if (snapshot.empty) {
        console.log(`No grand prize winner found with ID: ${winnerId}`);
        return;
      }
      
      const batch = collections.grandPrizeWinners.firestore.batch();
      snapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
      });
      
      await batch.commit();
      console.log(`Successfully deleted grand prize winner with ID: ${winnerId}`);
    } catch (error) {
      console.error("Error deleting grand prize winner:", error);
      throw error;
    }
  }

  async selectGrandPrizeWinner(huntId: number, selectedBy: number): Promise<{
    winner: GrandPrizeWinner | null;
    eligibleEntries: any[];
    totalEligibleEntries: number;
  }> {
    console.log("Selecting grand prize winner for hunt:", huntId);
    
    // Get all raffle entries for this hunt
    const raffleEntries = await this.getRaffleEntriesByHunt(huntId);
    console.log("All raffle entries for hunt:", raffleEntries.length);
    
    // Filter for validated entries only
    const validatedEntries = raffleEntries.filter(entry => entry.validated === true);
    console.log("Validated raffle entries:", validatedEntries.length);
    
    // Group by profileId to determine eligibility
    const profileEntries = new Map();
    validatedEntries.forEach(entry => {
      if (!profileEntries.has(entry.profileId)) {
        profileEntries.set(entry.profileId, []);
      }
      profileEntries.get(entry.profileId).push(entry);
    });
    
    // Find profiles that have validated collection_complete entries (eligible profiles)
    const eligibleProfiles = new Map();
    const eligibleEntries = [];
    
    for (const [profileId, entries] of profileEntries) {
      const hasValidatedCompletion = entries.some(entry => 
        entry.entryType === 'collection_complete' && entry.validated === true
      );
      
      if (hasValidatedCompletion) {
        eligibleProfiles.set(profileId, entries);
        // Add ALL validated entries for eligible profiles to the drawing pool
        eligibleEntries.push(...entries);
      }
    }
    
    console.log("Eligible profiles:", eligibleProfiles.size);
    console.log("Total eligible entries in drawing pool:", eligibleEntries.length);
    
    if (eligibleEntries.length === 0) {
      return {
        winner: null,
        eligibleEntries: [],
        totalEligibleEntries: 0
      };
    }
    
    // Randomly select from eligible entries
    const randomIndex = Math.floor(Math.random() * eligibleEntries.length);
    const winningEntry = eligibleEntries[randomIndex];
    
    console.log("Winning entry selected:", winningEntry);
    
    // Get profile and user information for the winner
    const winnerProfile = await this.getProfile(winningEntry.profileId);
    const winnerUser = winnerProfile ? await this.getUser(winnerProfile.userId) : null;
    
    if (!winnerProfile || !winnerUser) {
      throw new Error("Winner profile or user not found");
    }
    
    // Create grand prize winner record
    const winnerData: InsertGrandPrizeWinner = {
      huntId,
      userId: winnerUser.id,
      profileId: winnerProfile.id,
      winningRaffleEntryId: winningEntry.id,
      totalEligibleEntries: eligibleEntries.length,
      selectedBy
    };
    
    const winner = await this.createGrandPrizeWinner(winnerData);
    
    return {
      winner,
      eligibleEntries,
      totalEligibleEntries: eligibleEntries.length
    };
  }

  // Menu Links methods
  async getAllMenuLinks(): Promise<MenuLink[]> {
    try {
      const snapshot = await collections.menuLinks.orderBy('order', 'asc').get();
      const links: MenuLink[] = [];
      
      snapshot.forEach(doc => {
        const data = doc.data();
        links.push({
          id: data.id,
          text: data.text,
          url: data.url,
          order: data.order,
          isActive: data.isActive
        } as MenuLink);
      });
      
      return links;
    } catch (error) {
      console.error("Error getting menu links:", error);
      return [];
    }
  }

  async createMenuLink(linkData: InsertMenuLink): Promise<MenuLink> {
    try {
      const id = Date.now();
      const dataToWrite = {
        id,
        ...linkData,
      };
      
      const docRef = collections.menuLinks.doc(id.toString());
      await docRef.set(dataToWrite);
      
      return { id, ...linkData } as MenuLink;
    } catch (error) {
      console.error("Error creating menu link:", error);
      throw error;
    }
  }

  async updateMenuLink(id: number, updates: Partial<InsertMenuLink>): Promise<MenuLink> {
    try {
      const querySnapshot = await collections.menuLinks.where('id', '==', id).get();
      
      if (querySnapshot.empty) {
        throw new Error(`Menu link with ID ${id} not found`);
      }
      
      const doc = querySnapshot.docs[0];
      await doc.ref.update(updates);
      
      const updatedDoc = await doc.ref.get();
      const data = updatedDoc.data();
      
      return {
        id: data!.id,
        text: data!.text,
        url: data!.url,
        order: data!.order,
        isActive: data!.isActive
      } as MenuLink;
    } catch (error) {
      console.error(`Error updating menu link ${id}:`, error);
      throw error;
    }
  }

  async deleteMenuLink(id: number): Promise<void> {
    try {
      const querySnapshot = await collections.menuLinks.where('id', '==', id).get();
      
      if (querySnapshot.empty) {
        throw new Error(`Menu link with ID ${id} not found`);
      }
      
      const doc = querySnapshot.docs[0];
      await doc.ref.delete();
    } catch (error) {
      console.error(`Error deleting menu link ${id}:`, error);
      throw error;
    }
  }

  async reorderMenuLinks(linkIds: number[]): Promise<void> {
    try {
      const batch = adminDb.batch();
      
      for (let i = 0; i < linkIds.length; i++) {
        const linkId = linkIds[i];
        const querySnapshot = await collections.menuLinks.where('id', '==', linkId).get();
        
        if (!querySnapshot.empty) {
          const doc = querySnapshot.docs[0];
          batch.update(doc.ref, { order: i + 1 });
        }
      }
      
      await batch.commit();
    } catch (error) {
      console.error("Error reordering menu links:", error);
      throw error;
    }
  }

  // Partnership inquiry methods
  async createPartnershipInquiry(inquiry: InsertPartnershipInquiry): Promise<PartnershipInquiry> {
    try {
      console.log("Firestore: Creating partnership inquiry:", inquiry);
      
      const numericId = Date.now();
      const dataToStore = {
        ...inquiry,
        id: numericId,
        status: 'pending',
        createdAt: new Date(),
      };
      
      const docRef = await collections.partnershipInquiries.add(dataToStore);
      console.log("Partnership inquiry created with ID:", numericId);
      
      const doc = await docRef.get();
      const data = doc.data();
      
      return {
        id: numericId,
        ...data,
        createdAt: data?.createdAt?.toDate() || new Date(),
      } as PartnershipInquiry;
    } catch (error) {
      console.error("Error creating partnership inquiry:", error);
      throw error;
    }
  }

  async getAllPartnershipInquiries(): Promise<PartnershipInquiry[]> {
    try {
      console.log("Firestore: Getting all partnership inquiries");
      const snapshot = await collections.partnershipInquiries.orderBy('createdAt', 'desc').get();
      
      const inquiries: PartnershipInquiry[] = [];
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        inquiries.push({
          id: data.id,
          name: data.name,
          phone: data.phone,
          email: data.email,
          businessName: data.businessName,
          street: data.street,
          city: data.city,
          state: data.state,
          zip: data.zip,
          website: data.website,
          facebookHandle: data.facebookHandle,
          instagramHandle: data.instagramHandle,
          partnershipReason: data.partnershipReason,
          promotionStrategy: data.promotionStrategy,
          status: data.status || 'new',
          notes: (data.notes || []).map((note: any) => ({
            ...note,
            createdAt: note.createdAt?.toDate ? note.createdAt.toDate() : new Date(note.createdAt)
          })),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate(),
        });
      });
      
      console.log(`Firestore: Retrieved ${inquiries.length} partnership inquiries`);
      return inquiries;
    } catch (error) {
      console.error("Error getting partnership inquiries:", error);
      throw error;
    }
  }

  async updatePartnershipInquiry(id: string, updates: Partial<PartnershipInquiry>): Promise<PartnershipInquiry> {
    try {
      const numericId = parseInt(id);
      const querySnapshot = await collections.partnershipInquiries.where('id', '==', numericId).get();
      
      if (querySnapshot.empty) {
        throw new Error(`Partnership inquiry with ID ${id} not found`);
      }
      
      const doc = querySnapshot.docs[0];
      await doc.ref.update({
        ...updates,
        updatedAt: new Date(),
      });
      
      const updatedDoc = await doc.ref.get();
      const data = updatedDoc.data();
      
      return {
        id: numericId,
        ...data,
        createdAt: data?.createdAt?.toDate() || new Date(),
        updatedAt: data?.updatedAt?.toDate() || new Date(),
      } as PartnershipInquiry;
    } catch (error) {
      console.error(`Error updating partnership inquiry ${id}:`, error);
      throw error;
    }
  }

  async addPartnershipInquiryNote(id: string, note: { content: string; createdBy: string }): Promise<PartnershipInquiry> {
    try {
      const numericId = parseInt(id);
      const querySnapshot = await collections.partnershipInquiries.where('id', '==', numericId).get();
      
      if (querySnapshot.empty) {
        throw new Error(`Partnership inquiry with ID ${id} not found`);
      }
      
      const doc = querySnapshot.docs[0];
      const currentData = doc.data();
      
      // Create new note with timestamp and ID
      const newNote = {
        id: Date.now().toString(),
        content: note.content,
        createdBy: note.createdBy,
        createdAt: new Date(),
      };
      
      // Add note to existing notes array
      const currentNotes = currentData.notes || [];
      const updatedNotes = [...currentNotes, newNote];
      
      await doc.ref.update({
        notes: updatedNotes,
        updatedAt: new Date(),
      });
      
      const updatedDoc = await doc.ref.get();
      const data = updatedDoc.data();
      
      // Convert notes timestamps to Date objects
      const processedNotes = (data?.notes || []).map((note: any) => ({
        ...note,
        createdAt: note.createdAt?.toDate ? note.createdAt.toDate() : new Date(note.createdAt)
      }));
      
      return {
        id: numericId,
        ...data,
        notes: processedNotes,
        createdAt: data?.createdAt?.toDate() || new Date(),
        updatedAt: data?.updatedAt?.toDate() || new Date(),
      } as PartnershipInquiry;
    } catch (error) {
      console.error(`Error adding note to partnership inquiry ${id}:`, error);
      throw error;
    }
  }

  // Platform statistics methods
  async getPlatformStats(): Promise<{ totalProfiles: number; totalCollections: number; uniqueZipCodes: number }> {
    try {
      // Get total profiles count
      const profilesSnapshot = await collections.profiles.get();
      const totalProfiles = profilesSnapshot.size;

      // Get total collections count
      const collectionsSnapshot = await collections.collections.get();
      const totalCollections = collectionsSnapshot.size;

      // Get unique zip codes from users
      const usersSnapshot = await collections.users.get();
      const zipCodes = new Set<string>();
      
      usersSnapshot.docs.forEach(doc => {
        const userData = doc.data();
        if (userData?.zipcode) {
          zipCodes.add(userData.zipcode);
        }
      });
      
      const uniqueZipCodes = zipCodes.size;

      console.log("Platform stats:", { totalProfiles, totalCollections, uniqueZipCodes });
      return { totalProfiles, totalCollections, uniqueZipCodes };
    } catch (error) {
      console.error("Error fetching platform stats:", error);
      throw error;
    }
  }

  // Multi-QR Reward system methods
  async createItemRewardType(rewardType: any): Promise<any> {
    try {
      const id = Math.floor(Math.random() * 2147483647);
      const docRef = collections.itemRewardTypes.doc(id.toString());
      
      // Validate that the item exists
      const itemRef = collections.items.doc(rewardType.itemId.toString());
      const itemDoc = await itemRef.get();
      if (!itemDoc.exists) {
        throw new Error(`Item with ID ${rewardType.itemId} does not exist`);
      }
      
      await docRef.set({
        ...rewardType,
        id,
        createdAt: new Date(),
      });

      const doc = await docRef.get();
      return { id, ...doc.data() } as any;
    } catch (error) {
      console.error("Error creating item reward type:", error);
      throw error;
    }
  }

  async getItemRewardTypes(itemId: number): Promise<any[]> {
    try {
      const snapshot = await collections.itemRewardTypes
        .where('itemId', '==', itemId)
        .get();
      
      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: parseInt(doc.id),
          ...data,
          createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
          updatedAt: data?.updatedAt?.toDate?.() || data?.updatedAt,
          expiresAt: data?.expiresAt?.toDate?.() || data?.expiresAt
        };
      });
    } catch (error) {
      console.error("Error getting item reward types:", error);
      throw error;
    }
  }

  async updateItemRewardType(id: number, updates: any): Promise<any> {
    try {
      const docRef = collections.itemRewardTypes.doc(id.toString());
      await docRef.update(updates);
      
      const doc = await docRef.get();
      return { id, ...doc.data() } as any;
    } catch (error) {
      console.error("Error updating item reward type:", error);
      throw error;
    }
  }

  async deleteItemRewardType(id: number): Promise<void> {
    try {
      // Check if any instances exist
      const instancesSnapshot = await collections.itemRewardInstances
        .where('rewardTypeId', '==', id)
        .limit(1)
        .get();
      
      if (!instancesSnapshot.empty) {
        throw new Error('Cannot delete reward type: reward instances exist');
      }
      
      await collections.itemRewardTypes.doc(id.toString()).delete();
    } catch (error) {
      console.error("Error deleting item reward type:", error);
      throw error;
    }
  }

  async createItemRewardInstance(rewardInstance: any): Promise<any> {
    try {
      const id = Math.floor(Math.random() * 2147483647);
      const docRef = collections.itemRewardInstances.doc(id.toString());
      
      // Validate that rewardType exists and belongs to same item
      const rewardTypeRef = collections.itemRewardTypes.doc(rewardInstance.rewardTypeId.toString());
      const rewardTypeDoc = await rewardTypeRef.get();
      if (!rewardTypeDoc.exists) {
        throw new Error(`Reward type with ID ${rewardInstance.rewardTypeId} does not exist`);
      }
      
      const rewardTypeData = rewardTypeDoc.data();
      if (rewardTypeData?.itemId !== rewardInstance.itemId) {
        throw new Error('Reward type does not belong to the specified item');
      }
      
      await docRef.set({
        ...rewardInstance,
        id,
        createdAt: new Date(),
        claimedBy: null,
        claimedAt: null,
        redeemedBy: null,
        redeemedAt: null,
      });

      const doc = await docRef.get();
      return { id, ...doc.data() } as any;
    } catch (error) {
      console.error("Error creating item reward instance:", error);
      throw error;
    }
  }

  async getItemRewardInstances(itemId: number): Promise<any[]> {
    try {
      const snapshot = await collections.itemRewardInstances
        .where('itemId', '==', itemId)
        .get();
      
      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: parseInt(doc.id),
          ...data,
          createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
          claimedAt: data?.claimedAt?.toDate?.() || data?.claimedAt,
          redeemedAt: data?.redeemedAt?.toDate?.() || data?.redeemedAt
        };
      });
    } catch (error) {
      console.error("Error getting item reward instances:", error);
      throw error;
    }
  }

  async getItemRewardInstanceByQRCode(qrCode: string): Promise<any | undefined> {
    try {
      const snapshot = await collections.itemRewardInstances
        .where('qrCode', '==', qrCode)
        .where('status', '==', 'active')
        .limit(1)
        .get();
      
      if (snapshot.empty) return undefined;
      
      const doc = snapshot.docs[0];
      const data = doc.data();
      return {
        id: parseInt(doc.id),
        ...data,
        createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
        claimedAt: data?.claimedAt?.toDate?.() || data?.claimedAt,
        redeemedAt: data?.redeemedAt?.toDate?.() || data?.redeemedAt
      } as any;
    } catch (error) {
      console.error("Error getting item reward instance by QR code:", error);
      throw error;
    }
  }

  async claimRewardInstance(instanceId: number, profileId: number): Promise<any> {
    try {
      return await adminDb.runTransaction(async (transaction) => {
        const docRef = collections.itemRewardInstances.doc(instanceId.toString());
        const doc = await transaction.get(docRef);
        
        if (!doc.exists) {
          throw new Error('Reward instance not found');
        }
        
        const data = doc.data();
        if (data?.status !== 'active') {
          throw new Error('Reward instance is not active');
        }
        
        if (data?.claimedBy !== null) {
          throw new Error('Reward instance already claimed');
        }
        
        // Check expiry if rewardType has one
        if (data?.rewardTypeId) {
          const rewardTypeRef = collections.itemRewardTypes.doc(data.rewardTypeId.toString());
          const rewardTypeDoc = await transaction.get(rewardTypeRef);
          const rewardTypeData = rewardTypeDoc.data();
          
          if (rewardTypeData?.expiresAt && new Date() > rewardTypeData.expiresAt.toDate()) {
            throw new Error('Reward type has expired');
          }
        }
        
        transaction.update(docRef, {
          claimedBy: profileId,
          claimedAt: FieldValue.serverTimestamp(),
        });
        
        return { id: instanceId, ...data, claimedBy: profileId, claimedAt: new Date() };
      });
    } catch (error) {
      console.error("Error claiming reward instance:", error);
      throw error;
    }
  }

  async createMultiQRCollection(data: {
    profileId: number;
    itemId: number;
    qrCode: string;
    photoUrl?: string | null;
    photoStatus?: string;
  }): Promise<any> {
    console.log('Firestore: Creating multi-QR collection with transaction:', data);
    
    try {
      return await adminDb.runTransaction(async (transaction) => {
        // 1. Check if profile has already collected this item (atomic constraint)
        const guardDocId = `${data.itemId}_${data.profileId}`;
        const guardRef = collections.collectionsGuards.doc(guardDocId);
        const guardDoc = await transaction.get(guardRef);
        
        if (guardDoc.exists) {
          console.log('Profile has already collected this item - returning existing collection');
          // Make operation idempotent: return existing collection details
          const guardData = guardDoc.data();
          const existingCollectionRef = collections.collections.doc(guardData?.collectionId?.toString());
          const existingCollectionDoc = await transaction.get(existingCollectionRef);
          
          if (existingCollectionDoc.exists) {
            const existingRewardRef = collections.itemRewardInstances.doc(guardData?.rewardInstanceId?.toString());
            const existingRewardDoc = await transaction.get(existingRewardRef);
            
            return {
              ...existingCollectionDoc.data(),
              rewardInstance: existingRewardDoc.exists ? {
                id: guardData.rewardInstanceId,
                ...existingRewardDoc.data()
              } : null
            };
          } else {
            throw new Error('ALREADY_COLLECTED: This profile has already collected this item');
          }
        }
        
        // 2. Verify qrCode→itemId consistency by looking up the reward instance
        const rewardInstanceSnapshot = await collections.itemRewardInstances
          .where('qrCode', '==', data.qrCode)
          .limit(1)
          .get();
        
        if (rewardInstanceSnapshot.empty) {
          console.log('No reward instance found for QR code:', data.qrCode);
          throw new Error('INVALID_QR_CODE: QR code not found in reward instances');
        }
        
        const rewardInstanceDoc = rewardInstanceSnapshot.docs[0];
        const rewardInstanceData = rewardInstanceDoc.data();
        
        // Critical security check: ensure qrCode belongs to the claimed item
        if (rewardInstanceData.itemId !== data.itemId) {
          console.log(`QR code mismatch: qrCode ${data.qrCode} belongs to item ${rewardInstanceData.itemId}, not ${data.itemId}`);
          throw new Error('INVALID_QR_CODE: QR code does not belong to this item');
        }
        
        // 2. Get unclaimed reward instances for this item
        const instancesSnapshot = await collections.itemRewardInstances
          .where('itemId', '==', data.itemId)
          .where('status', '==', 'active')
          .where('claimedBy', '==', null)
          .get();
        
        if (instancesSnapshot.empty) {
          console.log('No unclaimed rewards available for item:', data.itemId);
          throw new Error('NO_REWARDS_AVAILABLE: All rewards for this item have been claimed');
        }
        
        // 3. Filter out expired instances
        const now = new Date();
        const availableInstances = [];
        
        for (const doc of instancesSnapshot.docs) {
          const instanceData = doc.data();
          
          // Check expiry if rewardType has one
          if (instanceData?.rewardTypeId) {
            const rewardTypeRef = collections.itemRewardTypes.doc(instanceData.rewardTypeId.toString());
            const rewardTypeDoc = await transaction.get(rewardTypeRef);
            const rewardTypeData = rewardTypeDoc.data();
            
            if (rewardTypeData?.expiresAt && now > rewardTypeData.expiresAt.toDate()) {
              continue; // Skip expired instance
            }
          }
          
          availableInstances.push({ doc, data: instanceData });
        }
        
        if (availableInstances.length === 0) {
          console.log('No non-expired rewards available for item:', data.itemId);
          throw new Error('NO_REWARDS_AVAILABLE: All available rewards have expired');
        }
        
        // 4. Randomly select one of the available instances
        const randomIndex = Math.floor(Math.random() * availableInstances.length);
        const selectedInstance = availableInstances[randomIndex];
        const selectedInstanceDoc = selectedInstance.doc;
        const selectedInstanceData = selectedInstance.data;
        
        console.log('Selected reward instance:', selectedInstanceDoc.id, 'from', availableInstances.length, 'available');
        
        // 5. Atomically claim the selected reward instance
        transaction.update(selectedInstanceDoc.ref, {
          claimedBy: data.profileId,
          claimedAt: FieldValue.serverTimestamp()
        });
        
        // 7. Create the collection with the specific reward instance
        const collectionId = Date.now() + Math.floor(Math.random() * 1000);
        const collectionRef = collections.collections.doc(collectionId.toString());
        
        const collectionData = {
          id: collectionId,
          profileId: data.profileId,
          itemId: data.itemId,
          photoUrl: data.photoUrl || null,
          photoStatus: data.photoStatus || 'approved',
          rewardInstanceId: parseInt(selectedInstanceDoc.id),
          qrCode: data.qrCode,
          createdAt: FieldValue.serverTimestamp()
        };
        
        transaction.set(collectionRef, collectionData);
        
        // 8. Create the guard document to prevent double collection
        transaction.set(guardRef, {
          itemId: data.itemId,
          profileId: data.profileId,
          rewardInstanceId: parseInt(selectedInstanceDoc.id),
          collectionId: collectionId,
          createdAt: FieldValue.serverTimestamp()
        });
        
        console.log('Multi-QR collection created successfully with reward:', selectedInstanceDoc.id);
        
        return {
          ...collectionData,
          createdAt: new Date(),
          rewardInstance: {
            ...selectedInstanceData,
            id: parseInt(selectedInstanceDoc.id),
            claimedBy: data.profileId,
            claimedAt: new Date()
          }
        };
      });
    } catch (error) {
      console.error("Error creating multi-QR collection:", error);
      throw error;
    }
  }

  async markRewardInstanceRedeemed(instanceId: number, redeemedBy: string): Promise<any> {
    try {
      return await adminDb.runTransaction(async (transaction) => {
        const docRef = collections.itemRewardInstances.doc(instanceId.toString());
        const doc = await transaction.get(docRef);
        
        if (!doc.exists) {
          throw new Error('Reward instance not found');
        }
        
        const data = doc.data();
        if (data?.status !== 'active') {
          throw new Error('Reward instance is not active');
        }
        
        if (data?.claimedBy === null) {
          throw new Error('Reward instance has not been claimed yet');
        }
        
        if (data?.redeemedBy !== null) {
          throw new Error('Reward instance already redeemed');
        }
        
        transaction.update(docRef, {
          redeemedBy,
          redeemedAt: FieldValue.serverTimestamp(),
        });
        
        return { id: instanceId, ...data, redeemedBy, redeemedAt: new Date() };
      });
    } catch (error) {
      console.error("Error marking reward instance as redeemed:", error);
      throw error;
    }
  }

  async updateItemRewardInstance(id: number, updates: any): Promise<any> {
    try {
      const docRef = collections.itemRewardInstances.doc(id.toString());
      
      // Don't allow updating claim/redeem fields directly - use specific methods
      const sanitizedUpdates = { ...updates };
      delete sanitizedUpdates.claimedBy;
      delete sanitizedUpdates.claimedAt;
      delete sanitizedUpdates.redeemedBy;
      delete sanitizedUpdates.redeemedAt;
      
      await docRef.update(sanitizedUpdates);
      
      const doc = await docRef.get();
      return { id, ...doc.data() } as any;
    } catch (error) {
      console.error("Error updating item reward instance:", error);
      throw error;
    }
  }

  async getUnclaimedRewardInstances(itemId: number, rewardTypeId?: number): Promise<any[]> {
    try {
      let query = collections.itemRewardInstances
        .where('itemId', '==', itemId)
        .where('claimedBy', '==', null)
        .where('status', '==', 'active');
      
      if (rewardTypeId) {
        query = query.where('rewardTypeId', '==', rewardTypeId);
      }
      
      const snapshot = await query.get();
      const instances = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: parseInt(doc.id),
          ...data,
          createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
          claimedAt: data?.claimedAt?.toDate?.() || data?.claimedAt,
          redeemedAt: data?.redeemedAt?.toDate?.() || data?.redeemedAt
        };
      });
      
      // Filter out expired rewards
      const now = new Date();
      const validInstances = [];
      
      for (const instance of instances) {
        // Check if rewardType has expired
        if (instance.rewardTypeId) {
          const rewardTypeRef = collections.itemRewardTypes.doc(instance.rewardTypeId.toString());
          const rewardTypeDoc = await rewardTypeRef.get();
          const rewardTypeData = rewardTypeDoc.data();
          
          if (rewardTypeData?.expiresAt && now > rewardTypeData.expiresAt.toDate()) {
            continue; // Skip expired rewards
          }
        }
        
        validInstances.push(instance);
      }
      
      return validInstances;
    } catch (error) {
      console.error("Error getting unclaimed reward instances:", error);
      throw error;
    }
  }

  // Admin reward management methods
  async getAllRewardTypes(): Promise<ItemRewardType[]> {
    try {
      const snapshot = await collections.itemRewardTypes.get();
      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: parseInt(doc.id),
          ...data,
          createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
          updatedAt: data?.updatedAt?.toDate?.() || data?.updatedAt,
          expiresAt: data?.expiresAt?.toDate?.() || data?.expiresAt
        } as ItemRewardType;
      });
    } catch (error) {
      console.error("Error getting all reward types:", error);
      throw error;
    }
  }

  async createRewardType(rewardType: InsertItemRewardType): Promise<ItemRewardType> {
    try {
      const id = Date.now();
      const docRef = collections.itemRewardTypes.doc(id.toString());
      
      const rewardTypeData = {
        ...rewardType,
        id,
        createdAt: FieldValue.serverTimestamp()
      };
      
      await docRef.set(rewardTypeData);
      
      return {
        ...rewardTypeData,
        id,
        createdAt: new Date()
      } as ItemRewardType;
    } catch (error) {
      console.error("Error creating reward type:", error);
      throw error;
    }
  }

  async updateRewardType(id: number, updates: Partial<ItemRewardType>): Promise<ItemRewardType> {
    try {
      const docRef = collections.itemRewardTypes.doc(id.toString());
      const doc = await docRef.get();
      
      if (!doc.exists) {
        throw new Error(`Reward type with ID ${id} not found`);
      }
      
      const updatedData = {
        ...updates,
        updatedAt: FieldValue.serverTimestamp()
      };
      
      await docRef.update(updatedData);
      
      const updatedDoc = await docRef.get();
      const data = updatedDoc.data();
      return {
        id,
        ...data,
        createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
        updatedAt: data?.updatedAt?.toDate?.() || data?.updatedAt,
        expiresAt: data?.expiresAt?.toDate?.() || data?.expiresAt
      } as ItemRewardType;
    } catch (error) {
      console.error("Error updating reward type:", error);
      throw error;
    }
  }

  async deleteRewardType(id: number): Promise<void> {
    try {
      // Check if there are any instances using this reward type
      const instancesSnapshot = await collections.itemRewardInstances
        .where('rewardTypeId', '==', id)
        .limit(1)
        .get();
      
      if (!instancesSnapshot.empty) {
        throw new Error("Cannot delete reward type that has existing instances");
      }
      
      await collections.itemRewardTypes.doc(id.toString()).delete();
    } catch (error) {
      console.error("Error deleting reward type:", error);
      throw error;
    }
  }

  async getAllRewardInstances(): Promise<ItemRewardInstance[]> {
    try {
      const snapshot = await collections.itemRewardInstances.get();
      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: parseInt(doc.id),
          ...data,
          createdAt: data?.createdAt?.toDate?.() || data?.createdAt,
          claimedAt: data?.claimedAt?.toDate?.() || data?.claimedAt,
          redeemedAt: data?.redeemedAt?.toDate?.() || data?.redeemedAt
        } as ItemRewardInstance;
      });
    } catch (error) {
      console.error("Error getting all reward instances:", error);
      throw error;
    }
  }

  async createBulkRewardInstances(itemId: number, rewardTypeId: number, quantity: number): Promise<ItemRewardInstance[]> {
    try {
      const instances: ItemRewardInstance[] = [];
      const batch = adminDb.batch();
      
      // Verify reward type exists
      const rewardTypeDoc = await collections.itemRewardTypes.doc(rewardTypeId.toString()).get();
      if (!rewardTypeDoc.exists) {
        throw new Error(`Reward type with ID ${rewardTypeId} not found`);
      }
      
      // Verify item exists
      const itemDoc = await collections.items.doc(itemId.toString()).get();
      if (!itemDoc.exists) {
        throw new Error(`Item with ID ${itemId} not found`);
      }
      
      for (let i = 0; i < quantity; i++) {
        // Use timestamp + counter for unique sequential IDs
        const id = Date.now() + i;
        const qrCode = await this.generateQRCode();
        
        const instanceData = {
          id,
          itemId,
          rewardTypeId,
          qrCode,
          status: 'available',
          claimedBy: null,
          claimedAt: null,
          redeemedBy: null,
          redeemedAt: null,
          createdAt: FieldValue.serverTimestamp()
        };
        
        const docRef = collections.itemRewardInstances.doc(id.toString());
        batch.set(docRef, instanceData);
        
        instances.push({
          ...instanceData,
          createdAt: new Date()
        } as ItemRewardInstance);
      }
      
      await batch.commit();
      return instances;
    } catch (error) {
      console.error("Error creating bulk reward instances:", error);
      throw error;
    }
  }

  async deleteRewardInstance(id: number): Promise<void> {
    try {
      const doc = await collections.itemRewardInstances.doc(id.toString()).get();
      if (!doc.exists) {
        throw new Error(`Reward instance with ID ${id} not found`);
      }
      
      const data = doc.data();
      if (data?.status === 'claimed' || data?.status === 'redeemed') {
        throw new Error("Cannot delete claimed or redeemed reward instances");
      }
      
      await collections.itemRewardInstances.doc(id.toString()).delete();
    } catch (error) {
      console.error("Error deleting reward instance:", error);
      throw error;
    }
  }

  async exportRewardQRCodes(status?: string, itemId?: number): Promise<Buffer> {
    try {
      // This is a placeholder - in a real implementation, you'd generate QR codes
      // and zip them into a file. For now, we'll return a simple buffer.
      let query: any = collections.itemRewardInstances;
      
      if (status) {
        query = query.where('status', '==', status);
      }
      if (itemId) {
        query = query.where('itemId', '==', itemId);
      }
      
      const snapshot = await query.get();
      const instances = snapshot.docs.map(doc => doc.data());
      
      // Create a simple CSV for now (in production, you'd create actual QR codes)
      const csvContent = 'QR Code,Item ID,Reward Type ID,Status\n' +
        instances.map(instance => 
          `${instance.qrCode},${instance.itemId},${instance.rewardTypeId},${instance.status}`
        ).join('\n');
      
      return Buffer.from(csvContent, 'utf-8');
    } catch (error) {
      console.error("Error exporting QR codes:", error);
      throw error;
    }
  }

  async getRewardAnalytics(timeRange: number, huntId?: number): Promise<any> {
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - (timeRange * 24 * 60 * 60 * 1000));
      
      // Get all reward instances
      let instancesQuery: any = collections.itemRewardInstances;
      if (huntId) {
        // First get items for the hunt, then filter instances
        const itemsSnapshot = await collections.items.where('huntId', '==', huntId).get();
        const itemIds = itemsSnapshot.docs.map(doc => parseInt(doc.id));
        
        if (itemIds.length > 0) {
          instancesQuery = instancesQuery.where('itemId', 'in', itemIds.slice(0, 10)); // Firestore limit
        }
      }
      
      const instancesSnapshot = await instancesQuery.get();
      const instances = instancesSnapshot.docs.map(doc => doc.data());
      
      // Calculate analytics
      const totalInstances = instances.length;
      const claimedInstances = instances.filter(i => i.status === 'claimed').length;
      const redeemedInstances = instances.filter(i => i.status === 'redeemed').length;
      const availableInstances = instances.filter(i => i.status === 'available').length;
      
      // Recent activity (within time range)
      const recentClaimed = instances.filter(i => 
        i.claimedAt && new Date(i.claimedAt.toDate()) >= startDate
      ).length;
      
      const recentRedeemed = instances.filter(i => 
        i.redeemedAt && new Date(i.redeemedAt.toDate()) >= startDate
      ).length;
      
      return {
        total: totalInstances,
        claimed: claimedInstances,
        redeemed: redeemedInstances,
        available: availableInstances,
        recentClaimed,
        recentRedeemed,
        claimRate: totalInstances > 0 ? (claimedInstances / totalInstances) * 100 : 0,
        redemptionRate: claimedInstances > 0 ? (redeemedInstances / claimedInstances) * 100 : 0
      };
    } catch (error) {
      console.error("Error getting reward analytics:", error);
      throw error;
    }
  }

  async exportRewardAnalytics(timeRange: number, huntId?: number): Promise<string> {
    try {
      const analytics = await this.getRewardAnalytics(timeRange, huntId);
      
      // Create CSV export
      const csvContent = [
        'Metric,Value',
        `Total Instances,${analytics.total}`,
        `Claimed Instances,${analytics.claimed}`,
        `Redeemed Instances,${analytics.redeemed}`,
        `Available Instances,${analytics.available}`,
        `Recent Claims (${timeRange} days),${analytics.recentClaimed}`,
        `Recent Redemptions (${timeRange} days),${analytics.recentRedeemed}`,
        `Claim Rate,${analytics.claimRate.toFixed(2)}%`,
        `Redemption Rate,${analytics.redemptionRate.toFixed(2)}%`
      ].join('\n');
      
      return csvContent;
    } catch (error) {
      console.error("Error exporting reward analytics:", error);
      throw error;
    }
  }

  private async generateQRCode(): Promise<string> {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
    let attempts = 0;
    const maxAttempts = 25; // Increased max attempts for better reliability
    
    while (attempts < maxAttempts) {
      let result = 'QR';
      
      // Use high-precision timestamp + random counter for better uniqueness
      const timestamp = Date.now().toString(36).slice(-4).toUpperCase();
      const randomSeed = Math.floor(Math.random() * 1000).toString(36).toUpperCase();
      result += timestamp + randomSeed;
      
      // Add more random characters for remaining length (increased entropy)
      for (let i = 0; i < 4; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      
      // Comprehensive collision detection with batch queries for efficiency
      try {
        console.log(`Generating QR code attempt ${attempts + 1}: ${result}`);
        
        // Use Promise.all for parallel collision checks (faster)
        const [instancesCheck, itemsCheck] = await Promise.all([
          collections.itemRewardInstances
            .where('qrCode', '==', result)
            .limit(1)
            .get(),
          collections.items
            .where('qrCode', '==', result)  
            .limit(1)
            .get()
        ]);
        
        // Check both collections for uniqueness
        if (instancesCheck.empty && itemsCheck.empty) {
          console.log(`Successfully generated unique QR code: ${result} after ${attempts + 1} attempts`);
          return result; // No collision found, return the unique QR code
        }
        
        // Log collision details for debugging
        if (!instancesCheck.empty) {
          console.log(`QR code collision with reward instance: ${result}`);
        }
        if (!itemsCheck.empty) {
          console.log(`QR code collision with regular item: ${result}`);
        }
        
      } catch (error) {
        console.error('Error checking QR code uniqueness on attempt', attempts + 1, ':', error);
        
        // On database errors, fall back to generated code if we're past halfway point
        if (attempts > maxAttempts / 2) {
          console.warn('Database check failed, using generated QR code as fallback:', result);
          return result;
        }
      }
      
      attempts++;
      
      // Add small delay between attempts to avoid overwhelming the database
      if (attempts > 5) {
        await new Promise(resolve => setTimeout(resolve, 10 * attempts)); // Exponential backoff
      }
    }
    
    // If we couldn't generate a unique code after max attempts, throw detailed error
    const errorMsg = `Failed to generate unique QR code after ${maxAttempts} attempts. This may indicate high collision rate or database issues.`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }
}