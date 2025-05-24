import { collections } from "./firestore";

export async function initializeFirestoreData() {
  try {
    // Check if data already exists
    const locationsSnapshot = await collections.locations.limit(1).get();
    if (!locationsSnapshot.empty) {
      console.log("Firestore data already initialized");
      return;
    }

    console.log("Initializing Firestore with sample data...");

    // Create a sample hunt
    const huntRef = await collections.hunts.add({
      huntId: "june_2025_ct",
      name: "June 2025 Ice Cream Hunt",
      startDate: "2025-06-01",
      endDate: "2025-06-30",
      huntImageUrl: "https://via.placeholder.com/400x200?text=Ice+Cream+Hunt",
      completionBadge: "https://via.placeholder.com/100x100?text=Badge",
      completionBanner: "https://via.placeholder.com/600x200?text=Completion+Banner",
      moderators: [],
      lastUpdated: new Date(),
    });

    // Create sample locations
    const locations = [
      {
        name: "Downtown Tower Construction",
        address: {
          street: "123 Main St",
          city: "Somers",
          state: "CT",
          zip: "06071"
        },
        lat: 41.9852,
        lng: -72.4468,
        huntIds: ["june_2025_ct"],
        owners: [],
        locationImageUrl: "https://via.placeholder.com/300x200?text=Construction+Site",
        logoUrl: "",
        facebookHandle: "",
        instagramHandle: "",
        lastUpdated: new Date(),
      },
      {
        name: "Riverside Park Pavilion",
        address: {
          street: "456 River Rd",
          city: "Somers",
          state: "CT",
          zip: "06071"
        },
        lat: 41.9900,
        lng: -72.4500,
        huntIds: ["june_2025_ct"],
        owners: [],
        locationImageUrl: "https://via.placeholder.com/300x200?text=Park+Pavilion",
        logoUrl: "",
        facebookHandle: "",
        instagramHandle: "",
        lastUpdated: new Date(),
      },
      {
        name: "Historic Town Hall",
        address: {
          street: "789 Center St",
          city: "Somers",
          state: "CT",
          zip: "06071"
        },
        lat: 41.9800,
        lng: -72.4400,
        huntIds: ["june_2025_ct"],
        owners: [],
        locationImageUrl: "https://via.placeholder.com/300x200?text=Town+Hall",
        logoUrl: "",
        facebookHandle: "",
        instagramHandle: "",
        lastUpdated: new Date(),
      },
      {
        name: "Community Center Plaza",
        address: {
          street: "321 Community Dr",
          city: "Somers",
          state: "CT",
          zip: "06071"
        },
        lat: 41.9750,
        lng: -72.4350,
        huntIds: ["june_2025_ct"],
        owners: [],
        locationImageUrl: "https://via.placeholder.com/300x200?text=Community+Center",
        logoUrl: "",
        facebookHandle: "",
        instagramHandle: "",
        lastUpdated: new Date(),
      },
      {
        name: "Memorial Library Garden",
        address: {
          street: "654 Library Ln",
          city: "Somers",
          state: "CT",
          zip: "06071"
        },
        lat: 41.9880,
        lng: -72.4520,
        huntIds: ["june_2025_ct"],
        owners: [],
        locationImageUrl: "https://via.placeholder.com/300x200?text=Library+Garden",
        logoUrl: "",
        facebookHandle: "",
        instagramHandle: "",
        lastUpdated: new Date(),
      }
    ];

    const locationRefs = [];
    for (const location of locations) {
      const id = Math.floor(Math.random() * 2147483647);
      const ref = collections.locations.doc(id.toString());
      await ref.set(location);
      locationRefs.push({ id: id.toString(), ...ref });
    }

    // Create sample items for each location
    const items = [
      {
        huntId: "june_2025_ct",
        locationId: locationRefs[0].id,
        name: "Construction Crane",
        description: "Mini construction crane collectible",
        collectibleType: "mini",
        colorImageUrl: "https://via.placeholder.com/150x150?text=Crane",
        grayscaleImageUrl: "https://via.placeholder.com/150x150?text=Crane+BW",
        qrCodeId: "QR001",
        isExclusive: false,
        quantityAvailable: 100,
        status: "published",
        lastUpdated: new Date(),
      },
      {
        huntId: "june_2025_ct",
        locationId: locationRefs[1].id,
        name: "Park Pavilion",
        description: "Mini pavilion model",
        collectibleType: "mini",
        colorImageUrl: "https://via.placeholder.com/150x150?text=Pavilion",
        grayscaleImageUrl: "https://via.placeholder.com/150x150?text=Pavilion+BW",
        qrCodeId: "QR002",
        isExclusive: false,
        quantityAvailable: 100,
        status: "published",
        lastUpdated: new Date(),
      },
      {
        huntId: "june_2025_ct",
        locationId: locationRefs[2].id,
        name: "Town Hall Bell",
        description: "Mini town hall bell replica",
        collectibleType: "mini",
        colorImageUrl: "https://via.placeholder.com/150x150?text=Bell",
        grayscaleImageUrl: "https://via.placeholder.com/150x150?text=Bell+BW",
        qrCodeId: "QR003",
        isExclusive: true,
        quantityAvailable: 50,
        status: "published",
        lastUpdated: new Date(),
      },
      {
        huntId: "june_2025_ct",
        locationId: locationRefs[3].id,
        name: "Community Badge",
        description: "Special community center badge",
        collectibleType: "badge",
        colorImageUrl: "https://via.placeholder.com/150x150?text=Badge",
        grayscaleImageUrl: "https://via.placeholder.com/150x150?text=Badge+BW",
        qrCodeId: "QR004",
        isExclusive: false,
        quantityAvailable: 75,
        status: "published",
        lastUpdated: new Date(),
      },
      {
        huntId: "june_2025_ct",
        locationId: locationRefs[4].id,
        name: "Library Owl",
        description: "Wise library owl figurine",
        collectibleType: "mini",
        colorImageUrl: "https://via.placeholder.com/150x150?text=Owl",
        grayscaleImageUrl: "https://via.placeholder.com/150x150?text=Owl+BW",
        qrCodeId: "QR005",
        isExclusive: true,
        quantityAvailable: 25,
        status: "published",
        lastUpdated: new Date(),
      }
    ];

    for (const item of items) {
      await collections.items.add(item);
    }

    console.log("Firestore initialization complete!");
    console.log(`Created ${locations.length} locations and ${items.length} items`);

  } catch (error) {
    console.error("Error initializing Firestore:", error);
  }
}