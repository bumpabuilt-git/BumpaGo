import { collections, adminDb, FieldValue, Timestamp } from "./firestore";
import type { IStorage } from "../storage";
import type { 
  User, InsertUser, Profile, InsertProfile, Location, InsertLocation,
  Hunt, InsertHunt, Item, InsertItem,
  Collection, InsertCollection, HuntCompletion, InsertHuntCompletion,
  RaffleEntry, InsertRaffleEntry, RaffleResult, InsertRaffleResult,
  Referral, InsertReferral, GrandPrizeWinner, InsertGrandPrizeWinner,
  MenuLink, InsertMenuLink, PartnershipInquiry, InsertPartnershipInquiry,
  RewardType, InsertRewardType, RewardInstance, InsertRewardInstance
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
    
    // Use a smaller numeric ID that fits within 32-bit integer limits
    const id = Math.floor(Math.random() * 2147483647);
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
      // Check for existing collection with same profileId + itemId (prevents duplicates)
      console.log("Firestore: Checking for duplicate collections...");
      
      const duplicateCheck = await collections.collections
        .where('profileId', '==', collectionData.profileId)
        .where('itemId', '==', collectionData.itemId)
        .limit(1)
        .get();
      
      if (!duplicateCheck.empty) {
        // Duplicate found - return the existing collection instead of creating a new one
        const existingDoc = duplicateCheck.docs[0];
        const existingCollection = { 
          id: parseInt(existingDoc.id), 
          ...existingDoc.data() 
        } as Collection;
        console.log("Firestore: Duplicate collection detected, returning existing collection:", existingCollection.id);
        return existingCollection;
      }
      
      console.log("Firestore: No duplicate found, proceeding with creation");
      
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
      
      const result = { id, ...dataToWrite } as Collection;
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

  async getCollectionsByFirebaseUid(firebaseUid: string): Promise<Collection[]> {
    console.log("Firestore: Getting collections for Firebase UID:", firebaseUid);
    
    // First get the user to retrieve their user ID
    const user = await this.getUserByFirebaseUid(firebaseUid);
    if (!user) {
      console.log("Firestore: No user found for Firebase UID:", firebaseUid);
      return [];
    }
    
    // Get all profiles for this user
    const profilesSnapshot = await collections.profiles
      .where('userId', '==', user.id)
      .get();
    
    const profileIds = profilesSnapshot.docs.map(doc => {
      const data = doc.data();
      return data.id || parseInt(doc.id);
    });
    
    console.log(`Firestore: Found ${profileIds.length} profiles for user ${user.id}:`, profileIds);
    
    if (profileIds.length === 0) {
      console.log("Firestore: No profiles found for user");
      return [];
    }
    
    // Firestore 'in' query supports up to 10 values (most users have 1-3 profiles)
    if (profileIds.length > 10) {
      console.warn(`User has ${profileIds.length} profiles, which exceeds Firestore 'in' query limit of 10. Fetching in batches.`);
      
      // Split into batches of 10
      const batches: Promise<Collection[]>[] = [];
      for (let i = 0; i < profileIds.length; i += 10) {
        const batchIds = profileIds.slice(i, i + 10);
        const batchPromise = collections.collections
          .where('profileId', 'in', batchIds)
          .get()
          .then(snapshot => 
            snapshot.docs.map(doc => ({ 
              id: parseInt(doc.id), 
              ...doc.data() 
            })) as Collection[]
          );
        batches.push(batchPromise);
      }
      
      const results = await Promise.all(batches);
      const allCollections = results.flat();
      console.log(`Firestore: Retrieved ${allCollections.length} collections across ${batches.length} batches`);
      return allCollections;
    }
    
    // Single query for users with <= 10 profiles
    const snapshot = await collections.collections
      .where('profileId', 'in', profileIds)
      .get();
    
    const userCollections = snapshot.docs.map(doc => ({ 
      id: parseInt(doc.id), 
      ...doc.data() 
    })) as Collection[];
    
    console.log(`Firestore: Retrieved ${userCollections.length} collections for ${profileIds.length} profiles`);
    return userCollections;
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
  async getScheduledItems(): Promise<Item[]> {
    try {
      console.log("Firestore: Getting scheduled items only...");
      const snapshot = await collections.items
        .where('status', '==', 'scheduled')
        .get();
      console.log("Firestore: Scheduled items snapshot size:", snapshot.size);
      
      const items = snapshot.docs.map((doc: any) => {
        const data = doc.data();
        
        return {
          id: data.id || parseInt(doc.id) || Math.floor(Math.random() * 1000000000),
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
          hasReward: data.hasReward || false,
        } as Item;
      });
      
      return items;
    } catch (error) {
      console.error("Firestore: Error getting scheduled items:", error);
      throw error;
    }
  }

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
          hasReward: data.hasReward || false,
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
        hasReward: data.hasReward || false,
      };
    }) as Item[];
  }

  async getItemByQRCode(qrCode: string): Promise<Item | undefined> {
    console.log("Firestore: Searching for QR code:", qrCode);
    
    const snapshot = await collections.items
      .where('qrCode', '==', qrCode)
      .where('isActive', '==', true)
      .get();
    
    console.log("Firestore: QR code query snapshot size:", snapshot.size);
    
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
    console.log("Firestore: Found item data:", data);
    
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
      createdAt: data.createdAt || new Date(),
      status: data.status || (data.isActive !== false ? "active" : "inactive"),
      scheduledReleaseDate: data.scheduledReleaseDate || null,
      showLocationForScheduled: data.showLocationForScheduled || false,
      mysteryMode: data.mysteryMode || false,
      hasReward: data.hasReward || false,
    } as Item;
    
    console.log("Firestore: Returning item:", item);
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
        hasReward: data.hasReward || false,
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

  async getCollectionsWithDetails(huntId?: number, itemId?: number): Promise<any[]> {
    try {
      console.log('Firestore: Fetching collections with detailed information...', { huntId, itemId });
      
      // Build query with filters
      let collectionsQuery: any = adminDb.collection('collections');
      
      let collectionDocs: any[] = [];
      
      // If itemId is provided, filter directly on collections
      if (itemId) {
        console.log(`Filtering collections by itemId: ${itemId}`);
        const snapshot = await collectionsQuery.where('itemId', '==', itemId).get();
        collectionDocs = snapshot.docs;
      } 
      // If only huntId is provided, we need to get items for that hunt first
      else if (huntId) {
        console.log(`Finding items for huntId: ${huntId}`);
        const itemsSnapshot = await adminDb.collection('items').where('huntId', '==', huntId).get();
        const itemIds = itemsSnapshot.docs.map(doc => doc.data().id);
        console.log(`Found ${itemIds.length} items for hunt ${huntId}`);
        
        if (itemIds.length === 0) {
          console.log('No items found for this hunt, returning empty array');
          return [];
        }
        
        // Firestore has a limit of 10 items for 'in' queries, batch if necessary
        if (itemIds.length <= 10) {
          const snapshot = await collectionsQuery.where('itemId', 'in', itemIds).get();
          collectionDocs = snapshot.docs;
        } else {
          console.log(`More than 10 items (${itemIds.length}), batching queries...`);
          const allDocs: any[] = [];
          for (let i = 0; i < itemIds.length; i += 10) {
            const batchItemIds = itemIds.slice(i, i + 10);
            const batchSnapshot = await adminDb.collection('collections').where('itemId', 'in', batchItemIds).get();
            allDocs.push(...batchSnapshot.docs);
          }
          collectionDocs = allDocs;
          console.log(`Batched queries complete: ${collectionDocs.length} total collections`);
        }
      } else {
        // No filters - get all collections (only if both huntId and itemId are undefined)
        const snapshot = await collectionsQuery.get();
        collectionDocs = snapshot.docs;
      }
      
      console.log(`Found ${collectionDocs.length} collections after filtering`);
      
      const detailedCollections = [];
      
      for (const collectionDoc of collectionDocs) {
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
            huntId: itemData.huntId, // Include huntId for filtering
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

  // Reward Type methods
  async getAllRewardTypes(): Promise<RewardType[]> {
    try {
      const snapshot = await collections.reward_types.get();
      const rewardTypes: RewardType[] = [];

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data) {
          rewardTypes.push({
            id: parseInt(doc.id),
            itemId: data.itemId,
            name: data.name,
            description: data.description,
            quantityAvailable: data.quantityAvailable,
            expirationDate: data.expirationDate ? data.expirationDate.toDate().toLocaleDateString('en-CA') : null,
            isActive: data.isActive !== false,
            createdAt: data.createdAt?.toDate() || new Date(),
          } as RewardType);
        }
      });

      console.log(`Firestore: Retrieved ${rewardTypes.length} reward types`);
      return rewardTypes;
    } catch (error) {
      console.error("Error fetching reward types:", error);
      throw error;
    }
  }

  async getRewardType(id: number): Promise<RewardType | undefined> {
    try {
      const doc = await collections.reward_types.doc(id.toString()).get();
      if (!doc.exists) return undefined;

      const data = doc.data();
      if (!data) return undefined;

      return {
        id,
        itemId: data.itemId,
        name: data.name,
        description: data.description,
        quantityAvailable: data.quantityAvailable,
        expirationDate: data.expirationDate ? data.expirationDate.toDate().toLocaleDateString('en-CA') : null,
        isActive: data.isActive !== false,
        createdAt: data.createdAt?.toDate() || new Date(),
      } as RewardType;
    } catch (error) {
      console.error(`Error fetching reward type ${id}:`, error);
      throw error;
    }
  }

  async getRewardTypesByItem(itemId: number): Promise<RewardType[]> {
    try {
      const snapshot = await collections.reward_types
        .where('itemId', '==', itemId)
        .get();

      const rewardTypes: RewardType[] = [];
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data) {
          rewardTypes.push({
            id: parseInt(doc.id),
            itemId: data.itemId,
            name: data.name,
            description: data.description,
            quantityAvailable: data.quantityAvailable,
            expirationDate: data.expirationDate ? data.expirationDate.toDate().toLocaleDateString('en-CA') : null,
            isActive: data.isActive !== false,
            createdAt: data.createdAt?.toDate() || new Date(),
          } as RewardType);
        }
      });

      console.log(`Firestore: Retrieved ${rewardTypes.length} reward types for item ${itemId}`);
      return rewardTypes;
    } catch (error) {
      console.error(`Error fetching reward types for item ${itemId}:`, error);
      throw error;
    }
  }

  async createRewardType(rewardType: InsertRewardType): Promise<RewardType> {
    try {
      const id = Math.floor(Math.random() * 1000000000);
      const docData = {
        ...rewardType,
        createdAt: FieldValue.serverTimestamp(),
        expirationDate: rewardType.expirationDate ? Timestamp.fromDate(new Date(rewardType.expirationDate)) : null,
      };

      await collections.reward_types.doc(id.toString()).set(docData);

      const result = {
        id,
        ...rewardType,
        createdAt: new Date(),
        expirationDate: rewardType.expirationDate ? new Date(rewardType.expirationDate) : null,
      } as RewardType;

      console.log("Firestore: Created reward type:", result);
      return result;
    } catch (error) {
      console.error("Error creating reward type:", error);
      throw error;
    }
  }

  async updateRewardType(id: number, updates: Partial<RewardType>): Promise<RewardType> {
    try {
      const updateData: any = { ...updates };
      
      // Convert expirationDate to Timestamp if provided
      if (updates.expirationDate) {
        updateData.expirationDate = Timestamp.fromDate(new Date(updates.expirationDate));
      }

      // Remove fields that shouldn't be updated
      delete updateData.id;
      delete updateData.createdAt;

      await collections.reward_types.doc(id.toString()).update(updateData);

      const updated = await this.getRewardType(id);
      if (!updated) throw new Error(`Reward type ${id} not found after update`);

      console.log("Firestore: Updated reward type:", updated);
      return updated;
    } catch (error) {
      console.error(`Error updating reward type ${id}:`, error);
      throw error;
    }
  }

  async deleteRewardType(id: number): Promise<void> {
    try {
      await collections.reward_types.doc(id.toString()).delete();
      console.log(`Firestore: Deleted reward type ${id}`);
    } catch (error) {
      console.error(`Error deleting reward type ${id}:`, error);
      throw error;
    }
  }

  // Reward Instance methods
  private generateRandomSuffix(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  async getRewardInstancesByItem(itemId: number): Promise<RewardInstance[]> {
    try {
      // Remove orderBy to avoid requiring a composite index
      const snapshot = await collections.reward_instances
        .where('itemId', '==', itemId)
        .get();

      const instances: RewardInstance[] = [];
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data) {
          instances.push({
            id: parseInt(doc.id),
            itemId: data.itemId,
            rewardTypeId: data.rewardTypeId,
            codeSuffix: data.codeSuffix,
            qrCodeFull: data.qrCodeFull,
            status: data.status,
            userId: data.userId || null,
            profileId: data.profileId || null,
            batchId: data.batchId || null,
            expirationDate: data.expirationDate?.toDate() || null,
            createdAt: data.createdAt?.toDate() || new Date(),
            claimedAt: data.claimedAt?.toDate() || null,
            firstScannedAt: data.firstScannedAt?.toDate() || null,
          });
        }
      });

      // Sort in memory by createdAt descending
      instances.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      console.log(`Firestore: Found ${instances.length} reward instances for item ${itemId}`);
      return instances;
    } catch (error) {
      console.error(`Error fetching reward instances for item ${itemId}:`, error);
      throw error;
    }
  }

  async getRewardInstancesByRewardType(rewardTypeId: number): Promise<RewardInstance[]> {
    try {
      const snapshot = await collections.reward_instances
        .where('rewardTypeId', '==', rewardTypeId)
        .orderBy('createdAt', 'desc')
        .get();

      const instances: RewardInstance[] = [];
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data) {
          instances.push({
            id: parseInt(doc.id),
            itemId: data.itemId,
            rewardTypeId: data.rewardTypeId,
            codeSuffix: data.codeSuffix,
            qrCodeFull: data.qrCodeFull,
            status: data.status,
            userId: data.userId || null,
            profileId: data.profileId || null,
            batchId: data.batchId || null,
            expirationDate: data.expirationDate?.toDate() || null,
            createdAt: data.createdAt?.toDate() || new Date(),
            claimedAt: data.claimedAt?.toDate() || null,
            firstScannedAt: data.firstScannedAt?.toDate() || null,
          });
        }
      });

      console.log(`Firestore: Found ${instances.length} reward instances for reward type ${rewardTypeId}`);
      return instances;
    } catch (error) {
      console.error(`Error fetching reward instances for reward type ${rewardTypeId}:`, error);
      throw error;
    }
  }

  async getRewardInstanceByQR(qrCode: string): Promise<RewardInstance | undefined> {
    try {
      console.log(`Firestore: Getting reward instance by QR code: ${qrCode}`);
      
      const querySnapshot = await collections.reward_instances
        .where('qrCodeFull', '==', qrCode)
        .limit(1)
        .get();
      
      if (querySnapshot.empty) {
        console.log(`Firestore: No reward instance found for QR code: ${qrCode}`);
        return undefined;
      }
      
      const doc = querySnapshot.docs[0];
      const data = doc.data();
      
      const mappedInstance = {
        id: parseInt(doc.id),
        itemId: data.itemId,
        rewardTypeId: data.rewardTypeId,
        codeSuffix: data.codeSuffix,
        qrCodeFull: data.qrCodeFull,
        status: data.status,
        userId: data.userId || null,
        profileId: data.profileId || null,
        batchId: data.batchId || null,
        createdAt: data.createdAt ? data.createdAt.toDate() : new Date(),
        claimedAt: data.claimedAt ? data.claimedAt.toDate() : null,
        firstScannedAt: data.firstScannedAt ? data.firstScannedAt.toDate() : null,
      };
      
      console.log(`Firestore: Found reward instance:`, mappedInstance);
      return mappedInstance as RewardInstance;
    } catch (error) {
      console.error('Firestore: Error getting reward instance by QR:', error);
      throw error;
    }
  }

  async generateRewardInstances(itemId: number, rewardTypeId: number, quantity: number, batchId?: string): Promise<RewardInstance[]> {
    try {
      // Get the item to get its QR code
      const item = await this.getItem(itemId);
      if (!item) throw new Error(`Item ${itemId} not found`);

      // Get the reward type for expiration date
      const rewardType = await this.getRewardType(rewardTypeId);
      if (!rewardType) throw new Error(`Reward type ${rewardTypeId} not found`);

      console.log(`Firestore: Generating ${quantity} reward instances for item ${itemId}, reward type ${rewardTypeId}`);

      const instances: RewardInstance[] = [];
      const batch = adminDb.batch();

      for (let i = 0; i < quantity; i++) {
        const id = Math.floor(Math.random() * 1000000000);
        const codeSuffix = this.generateRandomSuffix();
        const qrCodeFull = `${item.qrCode}-R-${codeSuffix}`;

        const docData = {
          itemId,
          rewardTypeId,
          codeSuffix,
          qrCodeFull,
          status: 'unclaimed',
          userId: null,
          profileId: null,
          batchId: batchId || null,
          createdAt: FieldValue.serverTimestamp(),
          claimedAt: null,
        };

        batch.set(collections.reward_instances.doc(id.toString()), docData);

        instances.push({
          id,
          itemId,
          rewardTypeId,
          codeSuffix,
          qrCodeFull,
          status: 'unclaimed',
          userId: null,
          profileId: null,
          batchId: batchId || null,
          createdAt: new Date(),
          claimedAt: null,
        });
      }

      await batch.commit();
      console.log(`Firestore: Successfully generated ${quantity} reward instances`);
      return instances;
    } catch (error) {
      console.error(`Error generating reward instances:`, error);
      throw error;
    }
  }

  async deleteRewardInstance(id: number): Promise<void> {
    try {
      await collections.reward_instances.doc(id.toString()).delete();
      console.log(`Firestore: Deleted reward instance ${id}`);
    } catch (error) {
      console.error(`Error deleting reward instance ${id}:`, error);
      throw error;
    }
  }

  async updateRewardInstanceFirstScan(qrCode: string): Promise<RewardInstance | undefined> {
    try {
      console.log(`Firestore: Updating first scan timestamp for reward QR: ${qrCode}`);
      
      const querySnapshot = await collections.reward_instances
        .where('qrCodeFull', '==', qrCode)
        .limit(1)
        .get();
      
      if (querySnapshot.empty) {
        console.log(`Firestore: No reward instance found for QR code: ${qrCode}`);
        return undefined;
      }
      
      const doc = querySnapshot.docs[0];
      const data = doc.data();
      
      // Only update if firstScannedAt is not already set
      if (!data.firstScannedAt) {
        await doc.ref.update({
          firstScannedAt: FieldValue.serverTimestamp()
        });
        console.log(`Firestore: Updated first scan timestamp for reward instance: ${doc.id}`);
        
        // Return the updated instance
        const updatedData = { ...data, firstScannedAt: new Date() };
        return {
          id: parseInt(doc.id),
          itemId: updatedData.itemId,
          rewardTypeId: updatedData.rewardTypeId,
          codeSuffix: updatedData.codeSuffix,
          qrCodeFull: updatedData.qrCodeFull,
          status: updatedData.status,
          userId: updatedData.userId || null,
          profileId: updatedData.profileId || null,
          batchId: updatedData.batchId || null,
          expirationDate: updatedData.expirationDate?.toDate() || null,
          createdAt: updatedData.createdAt?.toDate() || new Date(),
          claimedAt: updatedData.claimedAt?.toDate() || null,
          firstScannedAt: updatedData.firstScannedAt
        };
      } else {
        console.log(`Firestore: First scan already recorded for reward instance: ${doc.id}`);
        // Return the existing instance without updating
        return {
          id: parseInt(doc.id),
          itemId: data.itemId,
          rewardTypeId: data.rewardTypeId,
          codeSuffix: data.codeSuffix,
          qrCodeFull: data.qrCodeFull,
          status: data.status,
          userId: data.userId || null,
          profileId: data.profileId || null,
          batchId: data.batchId || null,
          expirationDate: data.expirationDate?.toDate() || null,
          createdAt: data.createdAt?.toDate() || new Date(),
          claimedAt: data.claimedAt?.toDate() || null,
          firstScannedAt: data.firstScannedAt?.toDate() || null
        };
      }
    } catch (error) {
      console.error(`Error updating first scan timestamp for reward QR ${qrCode}:`, error);
      throw error;
    }
  }

  async claimRewardInstance(qrCode: string, userId: number, profileId: number): Promise<RewardInstance | undefined> {
    try {
      console.log(`Firestore: Claiming reward instance for QR code: ${qrCode}, userId: ${userId}, profileId: ${profileId}`);
      
      const querySnapshot = await collections.reward_instances
        .where('qrCodeFull', '==', qrCode)
        .limit(1)
        .get();
      
      if (querySnapshot.empty) {
        console.log(`Firestore: No reward instance found for QR code: ${qrCode}`);
        return undefined;
      }
      
      const doc = querySnapshot.docs[0];
      const currentData = doc.data();
      
      // Check if already claimed
      if (currentData.status === 'claimed') {
        console.log(`Firestore: Reward instance already claimed for QR code: ${qrCode}`);
        return undefined;
      }
      
      // Update the reward instance with claiming information
      await doc.ref.update({
        status: 'claimed',
        userId: userId,
        profileId: profileId,
        claimedAt: FieldValue.serverTimestamp()
      });
      
      // Get the updated document and return the mapped instance
      const updatedDoc = await doc.ref.get();
      const updatedData = updatedDoc.data();
      
      if (!updatedData) {
        throw new Error('Failed to retrieve updated reward instance');
      }
      
      const mappedInstance = {
        id: parseInt(updatedDoc.id),
        itemId: updatedData.itemId,
        rewardTypeId: updatedData.rewardTypeId,
        codeSuffix: updatedData.codeSuffix,
        qrCodeFull: updatedData.qrCodeFull,
        status: updatedData.status,
        userId: updatedData.userId || null,
        profileId: updatedData.profileId || null,
        batchId: updatedData.batchId || null,
        expirationDate: updatedData.expirationDate ? updatedData.expirationDate.toDate() : null,
        createdAt: updatedData.createdAt ? updatedData.createdAt.toDate() : new Date(),
        claimedAt: updatedData.claimedAt ? updatedData.claimedAt.toDate() : null,
        firstScannedAt: updatedData.firstScannedAt ? updatedData.firstScannedAt.toDate() : null,
      };
      
      console.log(`Firestore: Successfully claimed reward instance:`, mappedInstance);
      return mappedInstance as RewardInstance;
    } catch (error) {
      console.error('Firestore: Error claiming reward instance:', error);
      throw error;
    }
  }

  async getUserClaimedRewards(userId: number): Promise<Array<{
    id: number;
    qrCodeFull: string;
    status: string;
    claimedAt: Date | null;
    expirationDate: Date | null;
    rewardName: string;
    rewardDescription: string;
    itemName: string;
    profileName: string;
  }>> {
    try {
      console.log(`Firestore: Getting claimed rewards for user ${userId}`);
      
      // Get all claimed reward instances for this user
      const rewardInstancesSnapshot = await collections.reward_instances
        .where('userId', '==', userId)
        .where('status', '==', 'claimed')
        .get();


      const claimedRewards = [];

      for (const instanceDoc of rewardInstancesSnapshot.docs) {
        const instanceData = instanceDoc.data();
        
        // Get reward type information
        const rewardTypeDoc = await collections.reward_types.doc(instanceData.rewardTypeId.toString()).get();
        const rewardTypeData = rewardTypeDoc.data();
        
        // Get item information
        const itemDoc = await collections.items.doc(instanceData.itemId.toString()).get();
        const itemData = itemDoc.data();
        
        // Get profile information
        const profileDoc = await collections.profiles.doc(instanceData.profileId.toString()).get();
        const profileData = profileDoc.data();

        if (rewardTypeData && itemData && profileData) {
          claimedRewards.push({
            id: parseInt(instanceDoc.id),
            qrCodeFull: instanceData.qrCodeFull,
            status: instanceData.status,
            claimedAt: instanceData.claimedAt?.toDate() || null,
            expirationDate: rewardTypeData.expirationDate?.toDate() || null,
            rewardName: rewardTypeData.name,
            rewardDescription: rewardTypeData.description,
            itemName: itemData.name,
            profileName: `${profileData.firstName} ${profileData.lastName}`,
          });
        }
      }

      // Sort by claimed date in memory (most recent first)
      claimedRewards.sort((a, b) => {
        if (!a.claimedAt && !b.claimedAt) return 0;
        if (!a.claimedAt) return 1;
        if (!b.claimedAt) return -1;
        return b.claimedAt.getTime() - a.claimedAt.getTime();
      });

      console.log(`Firestore: Retrieved ${claimedRewards.length} claimed rewards for user ${userId}`);
      return claimedRewards;
    } catch (error) {
      console.error(`Error fetching claimed rewards for user ${userId}:`, error);
      throw error;
    }
  }

  async getUserClaimedRewardsByFirebaseUid(firebaseUid: string): Promise<Array<{
    id: number;
    qrCodeFull: string;
    status: string;
    claimedAt: Date | null;
    expirationDate: Date | null;
    rewardName: string;
    rewardDescription: string;
    itemName: string;
    profileName: string;
  }>> {
    try {
      console.log(`Firestore: Getting claimed rewards for Firebase UID ${firebaseUid}`);
      
      // Get all claimed reward instances for this Firebase UID
      const rewardInstancesSnapshot = await collections.reward_instances
        .where('userId', '==', firebaseUid)
        .where('status', '==', 'claimed')
        .get();


      const claimedRewards = [];

      for (const instanceDoc of rewardInstancesSnapshot.docs) {
        const instanceData = instanceDoc.data();
        
        // Get reward type information
        const rewardTypeDoc = await collections.reward_types.doc(instanceData.rewardTypeId.toString()).get();
        const rewardTypeData = rewardTypeDoc.data();
        
        // Get item information
        const itemDoc = await collections.items.doc(instanceData.itemId.toString()).get();
        const itemData = itemDoc.data();
        
        // Get profile information
        const profileDoc = await collections.profiles.doc(instanceData.profileId.toString()).get();
        const profileData = profileDoc.data();

        if (rewardTypeData && itemData && profileData) {
          claimedRewards.push({
            id: parseInt(instanceDoc.id),
            qrCodeFull: instanceData.qrCodeFull,
            status: instanceData.status,
            claimedAt: instanceData.claimedAt?.toDate() || null,
            expirationDate: rewardTypeData.expirationDate?.toDate() || null,
            rewardName: rewardTypeData.name,
            rewardDescription: rewardTypeData.description,
            itemName: itemData.name,
            profileName: `${profileData.firstName} ${profileData.lastName}`,
          });
        }
      }

      // Sort by claimed date in memory (most recent first)
      claimedRewards.sort((a, b) => {
        if (!a.claimedAt && !b.claimedAt) return 0;
        if (!a.claimedAt) return 1;
        if (!b.claimedAt) return -1;
        return b.claimedAt.getTime() - a.claimedAt.getTime();
      });

      console.log(`Firestore: Retrieved ${claimedRewards.length} claimed rewards for Firebase UID ${firebaseUid}`);
      return claimedRewards;
    } catch (error) {
      console.error(`Firestore: Error getting claimed rewards for Firebase UID ${firebaseUid}:`, error);
      throw error;
    }
  }

  // Get all reward instances with user information for admin redeem functionality
  async getAllRewardInstancesWithUserInfo(): Promise<Array<{
    id: number;
    qrCodeFull: string;
    status: string;
    claimedAt: Date | null;
    expirationDate: Date | null;
    rewardName: string;
    rewardDescription: string;
    itemName: string;
    profileName: string;
    userEmail: string;
    userId: number;
    profileId: number;
  }>> {
    try {
      console.log(`Firestore: Getting claimed and redeemed reward instances with user info for admin`);
      
      // Get claimed and redeemed reward instances for admin redeem page
      const rewardInstancesSnapshot = await collections.reward_instances
        .where('status', 'in', ['claimed', 'redeemed'])
        .get();
      
      console.log(`Firestore: Found ${rewardInstancesSnapshot.size} claimed/redeemed reward instance documents`);
      
      if (rewardInstancesSnapshot.empty) {
        console.log(`Firestore: No reward instances found`);
        return [];
      }

      // Get all users, profiles, reward types, and items for efficient lookup
      const [usersSnapshot, profilesSnapshot, rewardTypesSnapshot, itemsSnapshot] = await Promise.all([
        collections.users.get(),
        collections.profiles.get(),
        collections.reward_types.get(),
        collections.items.get()
      ]);

      // Create lookup maps
      const usersMap = new Map();
      usersSnapshot.docs.forEach(doc => {
        const userData = doc.data();
        const userId = parseInt(doc.id);
        if (userId) {
          usersMap.set(userId, {
            id: userId,
            ...userData
          });
        }
      });

      const profilesMap = new Map();
      profilesSnapshot.docs.forEach(doc => {
        const profileData = doc.data();
        const profileId = parseInt(doc.id);
        if (profileId) {
          profilesMap.set(profileId, {
            id: profileId,
            ...profileData
          });
        }
      });

      const rewardTypesMap = new Map();
      rewardTypesSnapshot.docs.forEach(doc => {
        const rewardTypeData = doc.data();
        const rewardTypeId = parseInt(doc.id);
        rewardTypesMap.set(rewardTypeId, {
          id: rewardTypeId,
          ...rewardTypeData
        });
      });

      const itemsMap = new Map();
      itemsSnapshot.docs.forEach(doc => {
        const itemData = doc.data();
        if (itemData.id) {
          itemsMap.set(itemData.id, itemData);
        }
      });

      console.log(`Firestore: Created itemsMap with ${itemsMap.size} items, rewardTypesMap with ${rewardTypesMap.size} reward types`);
      console.log(`Firestore: Looking for itemId 1757638232899 in itemsMap:`, itemsMap.has(1757638232899));

      const results = [];
      
      for (const doc of rewardInstancesSnapshot.docs) {
        const rewardInstanceData = doc.data();
        console.log(`Firestore: Processing reward instance doc ${doc.id}:`, {
          itemId: rewardInstanceData.itemId,
          rewardTypeId: rewardInstanceData.rewardTypeId,
          status: rewardInstanceData.status,
          userId: rewardInstanceData.userId,
          profileId: rewardInstanceData.profileId,
          allFields: Object.keys(rewardInstanceData)
        });
        
        // Get reward type and item information
        const rewardType = rewardTypesMap.get(rewardInstanceData.rewardTypeId);
        const item = itemsMap.get(rewardInstanceData.itemId);
        
        if (!rewardType || !item) {
          console.log(`Firestore: Skipping reward instance - missing rewardType: ${!!rewardType}, item: ${!!item}`);
          continue;
        }

        // For unclaimed rewards, we don't have user/profile info yet
        let profileName = "Not claimed";
        let userEmail = "Not claimed";
        let userId = null;
        let profileId = null;

        // If reward is claimed or redeemed, get user/profile info
        if (rewardInstanceData.profileId && rewardInstanceData.status !== 'unclaimed') {
          const profile = profilesMap.get(rewardInstanceData.profileId);
          if (profile) {
            const user = usersMap.get(profile.userId);
            if (user) {
              profileName = `${profile.firstName} ${profile.lastName}`;
              userEmail = user.email;
              userId = user.id;
              profileId = profile.id;
            }
          }
        } else if (rewardInstanceData.userId && rewardInstanceData.status !== 'unclaimed') {
          // Alternative lookup using Firebase UID stored in reward instance
          const firebaseUid = rewardInstanceData.userId;
          let foundUser = null;
          
          // Find user by Firebase UID
          for (const [, userData] of usersMap) {
            if (userData.firebaseUid === firebaseUid) {
              foundUser = userData;
              break;
            }
          }
          
          if (foundUser && rewardInstanceData.profileId) {
            const profile = profilesMap.get(rewardInstanceData.profileId);
            if (profile) {
              profileName = `${profile.firstName} ${profile.lastName}`;
              userEmail = foundUser.email;
              userId = foundUser.id;
              profileId = profile.id;
            }
          }
        }

        results.push({
          id: parseInt(doc.id),
          qrCodeFull: rewardInstanceData.qrCodeFull,
          status: rewardInstanceData.status,
          claimedAt: rewardInstanceData.claimedAt ? rewardInstanceData.claimedAt.toDate() : null,
          expirationDate: rewardType.expirationDate ? rewardType.expirationDate.toDate() : null,
          rewardName: rewardType.name,
          rewardDescription: rewardType.description,
          itemName: item.name,
          profileName: profileName,
          userEmail: userEmail,
          userId: userId,
          profileId: profileId,
        });
      }

      console.log(`Firestore: Retrieved ${results.length} reward instances with user info`);
      return results;
    } catch (error: any) {
      console.error(`Firestore: Error getting all reward instances with user info:`, error);
      throw error;
    }
  }

  // Redeem a reward instance (admin action)
  async redeemRewardInstance(id: number, adminUserId: number): Promise<RewardInstance | undefined> {
    try {
      console.log(`Firestore: Redeeming reward instance ${id} by admin ${adminUserId}`);
      
      // Get the document by its document ID (not by a field called 'id')
      const docRef = collections.reward_instances.doc(id.toString());
      const doc = await docRef.get();
      
      if (!doc.exists) {
        console.log(`Firestore: No reward instance found with ID: ${id}`);
        return undefined;
      }
      
      const currentData = doc.data();
      
      // Check if it's already redeemed
      if (currentData.status === 'redeemed') {
        console.log(`Firestore: Reward instance ${id} is already redeemed`);
        return undefined;
      }
      
      // Check if it's claimed
      if (currentData.status !== 'claimed') {
        console.log(`Firestore: Reward instance ${id} is not claimed (status: ${currentData.status})`);
        return undefined;
      }
      
      // Update the reward instance status to redeemed
      const updateData = {
        status: 'redeemed',
        redeemedAt: new Date(),
        redeemedBy: adminUserId
      };
      
      await doc.ref.update(updateData);
      
      // Get the updated document
      const updatedDoc = await doc.ref.get();
      const updatedData = updatedDoc.data();
      
      console.log(`Firestore: Successfully redeemed reward instance ${id}`);
      
      return {
        id: updatedData.id,
        itemId: updatedData.itemId,
        rewardTypeId: updatedData.rewardTypeId,
        codeSuffix: updatedData.codeSuffix,
        qrCodeFull: updatedData.qrCodeFull,
        status: updatedData.status,
        userId: updatedData.userId,
        profileId: updatedData.profileId,
        batchId: updatedData.batchId,
        expirationDate: updatedData.expirationDate ? updatedData.expirationDate.toDate() : null,
        createdAt: updatedData.createdAt ? updatedData.createdAt.toDate() : new Date(),
        claimedAt: updatedData.claimedAt ? updatedData.claimedAt.toDate() : null,
        firstScannedAt: updatedData.firstScannedAt ? updatedData.firstScannedAt.toDate() : null,
        redeemedAt: updatedData.redeemedAt ? updatedData.redeemedAt.toDate() : null,
        redeemedBy: updatedData.redeemedBy || null,
      } as RewardInstance;
    } catch (error: any) {
      console.error(`Firestore: Error redeeming reward instance ${id}:`, error);
      throw error;
    }
  }

  async getRewardInstanceStats(itemId: number): Promise<{
    totalInstances: number;
    unclaimedInstances: number;
    claimedInstances: number;
    voidInstances: number;
  }> {
    try {
      const snapshot = await collections.reward_instances
        .where('itemId', '==', itemId)
        .get();

      let totalInstances = 0;
      let unclaimedInstances = 0;
      let claimedInstances = 0;
      let voidInstances = 0;

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data) {
          totalInstances++;
          switch (data.status) {
            case 'unclaimed':
              unclaimedInstances++;
              break;
            case 'claimed':
              claimedInstances++;
              break;
            case 'void':
              voidInstances++;
              break;
          }
        }
      });

      return {
        totalInstances,
        unclaimedInstances,
        claimedInstances,
        voidInstances,
      };
    } catch (error) {
      console.error(`Error fetching reward instance stats for item ${itemId}:`, error);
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
}