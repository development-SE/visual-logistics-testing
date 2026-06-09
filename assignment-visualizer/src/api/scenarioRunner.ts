import axios from 'axios';
import type { AssignmentMapQuery } from './logisticsDebugApi';

// 1. Axios Configuration & Logging (No Silent Failures)
const api = axios.create({
  baseURL: 'http://localhost:8080'
});

api.interceptors.request.use((req) => {
  console.log('[API Request]', req.url);
  return req;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    console.error('[API Error]', err.response?.data || err.message);
    return Promise.reject(err);
  }
);

// 2. The Authentication Step (Using JWT from Frontend)
let isAuthenticatedAsAdmin = false;

const ensureAdminAuth = async (log: (msg: string) => void = console.log) => {
  if (isAuthenticatedAsAdmin) return;
  log('Retrieving JWT token from localStorage...');
  
  const savedToken = localStorage.getItem('debug_token');
  if (!savedToken) {
    const errorMsg = '[CRITICAL] No debug_token found in localStorage. Please login first in the visualizer.';
    console.error(errorMsg);
    throw new Error(errorMsg);
  }
  
  // Inject this token into the api instance headers
  api.defaults.headers.common['Authorization'] = 'Bearer ' + savedToken;
  isAuthenticatedAsAdmin = true;
  log('Admin token successfully retrieved and applied.');
};

export interface SeedFormState {
  cityScope: string;
  numberOfCouriers: number;
  numberOfOrders: number;
  courierType: 'EMPLOYEE' | 'CONTRACTOR' | 'MIXED';
  orderStatus: 'READY' | 'ASSIGNMENT_PENDING' | 'ASSIGNED';
}

// 3. The Seeding Step (Sequential Execution)
export const executeRealCouriersSeed = async (form: SeedFormState, query: AssignmentMapQuery, log: (msg: string) => void) => {
  await ensureAdminAuth(log);

  try {
    log(`Starting sequential seeding process for ${form.numberOfCouriers} courier(s)...`);
    
    for (let i = 0; i < form.numberOfCouriers; i++) {
      // Step A. Create a Mock Courier Auth User
      log(`Step A: Creating Mock Courier Auth User (${i + 1}/${form.numberOfCouriers})`);
      const courierEmail = `courier${Date.now()}_${i}@test.com`;
      const courierPassword = 'Password123!';
      const { data: authData } = await api.post('/api/v1/auth/register', {
        email: courierEmail,
        password: courierPassword,
        firstName: 'John',
        lastName: 'Courier',
        role: 'COURIER'
      });
      const capturedId = authData.data?.userId || authData.userId || authData.id;
      log(`Courier Auth User created with ID: ${capturedId}`);

      // Step B. Verification is now handled automatically by the PostgreSQL trigger in auth_db
      // Step C. Create the Courier Profile
      log(`Step C: Creating Courier Profile (${i + 1}/${form.numberOfCouriers})`);
      let typeToUse = 'CONTRACTOR';
      if (form.courierType === 'EMPLOYEE') typeToUse = 'EMPLOYEE';
      else if (form.courierType === 'MIXED') typeToUse = Math.random() > 0.5 ? 'EMPLOYEE' : 'CONTRACTOR';

      const isMorning = Math.random() > 0.5;
      const transportTypes = ['BIKE', 'CAR', 'FOOT'];
      const randomTransport = transportTypes[Math.floor(Math.random() * transportTypes.length)];
      
      const profilePayload: any = {
        userId: capturedId,
        courierType: typeToUse,
        employmentStatus: 'ACTIVE',
        transportType: randomTransport,
        isVerified: true,
        canTakeOrders: true,
        maxActiveOrders: 10
      };

      if (typeToUse === 'EMPLOYEE') {
        profilePayload.companyId = "00000000-0000-0000-0000-000000000001";
        const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
        profilePayload.schedules = weekdays.map(day => ({ 
          weekday: day, 
          startTime: "08:00:00", 
          endTime: "23:00:00", 
          timezone: "Asia/Almaty", 
          active: true 
        }));
      }

      const profileResponse = await api.post('/api/v1/couriers', profilePayload);
      const courierProfileId = profileResponse.data?.data?.id || profileResponse.data?.id;
      log(`Courier profile created successfully with ID: ${courierProfileId}`);

      // Step D. Update Courier Location via standard REST API
      log(`Step D: Updating Courier Location (${i + 1}/${form.numberOfCouriers})`);
      const { data: courierLogin } = await api.post('/api/v1/auth/login', {
        email: courierEmail,
        password: courierPassword,
      });
      const courierToken = courierLogin.data?.token || courierLogin.token || courierLogin.accessToken || courierLogin.data?.accessToken;
      
      // Randomize slightly around Astana Hub (radius ~2km)
      const randomLat = 51.169392 + (Math.random() - 0.5) * 0.04;
      const randomLng = 71.449074 + (Math.random() - 0.5) * 0.04;

      // Use the courier's own token to update their location via standard endpoint
      await axios.put(`http://localhost:8080/api/v1/logistics/couriers/me/location`, {
        latitude: parseFloat(randomLat.toFixed(6)),
        longitude: parseFloat(randomLng.toFixed(6)),
        isOnline: true
      }, {
        headers: {
          'Authorization': `Bearer ${courierToken}`
        }
      });
      log(`Courier location updated (${randomLat.toFixed(4)}, ${randomLng.toFixed(4)}) via /me/location.`);

      // Save to localStorage so AssignmentSimulatorPage can keep them alive
      const existingStr = localStorage.getItem('seeded_couriers_live') || '[]';
      const existing = JSON.parse(existingStr);
      existing.push({
        id: courierProfileId || capturedId, // Use the profile ID so that simulation syncing matches properly!
        token: courierToken,
        lat: randomLat,
        lng: randomLng
      });
      localStorage.setItem('seeded_couriers_live', JSON.stringify(existing));
    }
    
    
  } catch (error: any) {
    console.error('[Seeding Error]', error.response?.data || error.message);
    throw error;
  }
};

export const executeRealOrdersSeed = async (form: SeedFormState, query: AssignmentMapQuery, log: (msg: string) => void) => {
  await ensureAdminAuth(log);
  
  try {
    log(`Starting sequential seeding process for ${form.numberOfOrders} order(s)...`);

    const parcelSizes = ['SMALL', 'MEDIUM', 'LARGE'];
    const serviceTypes = ['STANDARD', 'EXPRESS', 'SCHEDULED'];

    for (let i = 0; i < form.numberOfOrders; i++) {
      const randomParcelSize = parcelSizes[Math.floor(Math.random() * parcelSizes.length)];
      const randomServiceType = serviceTypes[Math.floor(Math.random() * serviceTypes.length)];
      
      const pLat = 51.170000 + (Math.random() - 0.5) * 0.02;
      const pLng = 71.450000 + (Math.random() - 0.5) * 0.02;
      const dLat = 51.175000 + (Math.random() - 0.5) * 0.02;
      const dLng = 71.455000 + (Math.random() - 0.5) * 0.02;

      // Create a Mock Order
      log(`Creating Mock Order (${i + 1}/${form.numberOfOrders})`);
      await api.post('/api/v1/orders', {
        pickupAddress: { type: 'USER', city: 'Astana', street: 'Astana Hub', house: '1', latitude: parseFloat(pLat.toFixed(6)), longitude: parseFloat(pLng.toFixed(6)) },
        deliveryAddress: { type: 'USER', city: 'Astana', street: 'Expo', house: '2', latitude: parseFloat(dLat.toFixed(6)), longitude: parseFloat(dLng.toFixed(6)) },
        pickupInfo: { name: 'Sender', surname: 'Test', phone: '+77700000001' },
        recipientInfo: { name: 'Recipient', surname: 'Test', phone: '+77700000002' },
        items: [{ itemId: `mock-${Date.now()}`, name: `Mock Package ${i}`, quantity: 1, price: 1500.0 }],
        parcelSize: randomParcelSize, 
        serviceType: randomServiceType, 
        comment: `Mock seeded order ${i}`
      });
      log(`Mock order ${i + 1} created successfully.`);
    }

  } catch (error: any) {
    console.error('[Seeding Error]', error.response?.data || error.message);
    throw error;
  }
};
