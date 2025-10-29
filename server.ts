import express, { Request, Response, NextFunction } from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { RideService } from './rideService.js';
import { TrackingService } from './trackingService.js';
import { RideMatchingService } from './rideMatching.js';

// Secret key for JWT signing and encryption
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

// In-memory user store (replace with DB in production)
interface User {
  id: string;
  username: string;
  passwordHash: string;
  email: string;
  socialProvider?: string;
  profile?: {
    name?: string;
    rating?: number;
    reviews?: string[];
  };
  isAdmin?: boolean;
}
const users: Map<string, User> = new Map();

// In-memory ride store (replace with DB in production)
interface Ride {
  id: string;
  driverId: string;
  passengers: string[];
  route: {
    start: { lat: number; lng: number };
    end: { lat: number; lng: number };
    waypoints?: { lat: number; lng: number }[];
  };
  schedule: Date;
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
  price: number;
}
const rides: Map<string, Ride> = new Map();

// Initialize services
const rideService = new RideService();
const trackingService = new TrackingService();
const rideMatchingService = new RideMatchingService();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Middleware: Authenticate JWT token and attach user to request
interface AuthRequest extends Request {
  user?: User;
}
function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Missing token' });

  jwt.verify(token, JWT_SECRET, (err, userPayload) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    const payload = userPayload as { id: string };
    const user = users.get(payload.id);
    if (!user) return res.status(403).json({ error: 'User not found' });
    req.user = user;
    next();
  });
}

// Utility: Generate JWT token
function generateToken(user: User) {
  return jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '12h' });
}

// Utility: Hash password
async function hashPassword(password: string) {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
}

// Utility: Verify password
async function verifyPassword(password: string, hash: string) {
  return await bcrypt.compare(password, hash);
}

// --- Authentication Routes ---

// Register new user
app.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    // Check if username or email already exists
    for (const user of users.values()) {
      if (user.username === username) {
        return res.status(409).json({ error: 'Username already taken' });
      }
      if (user.email === email) {
        return res.status(409).json({ error: 'Email already registered' });
      }
    }
    const passwordHash = await hashPassword(password);
    const id = `user_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const newUser: User = { id, username, email, passwordHash, profile: { rating: 0, reviews: [] } };
    users.set(id, newUser);
    const token = generateToken(newUser);
    res.status(201).json({ token, user: { id, username, email, profile: newUser.profile } });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login user
app.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Missing username or password' });
    const user = Array.from(users.values()).find(u => u.username === username);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = generateToken(user);
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, profile: user.profile } });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Placeholder: Social login (Google, Facebook, etc.)
app.post('/auth/social-login', (req: Request, res: Response) => {
  // This is a stub for social login integration
  // Expected input: { provider: 'google'|'facebook', token: string }
  // Validate token with provider, get user info, create or fetch user, return JWT
  res.status(501).json({ error: 'Social login not implemented yet' });
});

// --- Ride Management Routes ---

// Create a new ride (driver)
app.post('/rides', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const { route, schedule, price } = req.body;
    if (!route || !route.start || !route.end || !schedule || !price) {
      return res.status(400).json({ error: 'Missing ride details' });
    }
    const rideId = `ride_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const newRide: Ride = {
      id: rideId,
      driverId: user.id,
      passengers: [],
      route,
      schedule: new Date(schedule),
      status: 'scheduled',
      price,
    };
    rides.set(rideId, newRide);
    res.status(201).json({ ride: newRide });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Join a ride as passenger
app.post('/rides/:rideId/join', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const rideId = req.params.rideId;
    const ride = rides.get(rideId);
    if (!ride) return res.status(404).json({ error: 'Ride not found' });
    if (ride.status !== 'scheduled') return res.status(400).json({ error: 'Cannot join ride at this stage' });
    if (ride.passengers.includes(user.id)) return res.status(400).json({ error: 'Already joined' });
    ride.passengers.push(user.id);
    res.json({ ride });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get rides for user (driver or passenger)
app.get('/rides', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const userRides = Array.from(rides.values()).filter(
      r => r.driverId === user.id || r.passengers.includes(user.id)
    );
    res.json({ rides: userRides });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Cancel a ride (driver only)
app.post('/rides/:rideId/cancel', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const rideId = req.params.rideId;
    const ride = rides.get(rideId);
    if (!ride) return res.status(404).json({ error: 'Ride not found' });
    if (ride.driverId !== user.id) return res.status(403).json({ error: 'Not authorized' });
    if (ride.status !== 'scheduled') return res.status(400).json({ error: 'Cannot cancel ride at this stage' });
    ride.status = 'cancelled';
    res.json({ ride });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Ride Matching Endpoint ---

// Find matching rides for a user based on location and schedule
app.post('/rides/match', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const { location, desiredSchedule } = req.body;
    if (!location || !location.lat || !location.lng || !desiredSchedule) {
      return res.status(400).json({ error: 'Missing location or schedule' });
    }
    const matches = rideMatchingService.findMatches(location, new Date(desiredSchedule), Array.from(rides.values()));
    res.json({ matches });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Tracking Endpoint ---

// Update user location (for driver or passenger)
app.post('/tracking/update', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const { lat, lng, rideId } = req.body;
    if (!lat || !lng || !rideId) return res.status(400).json({ error: 'Missing tracking data' });
    trackingService.updateLocation(user.id, rideId, { lat, lng });
    res.json({ status: 'Location updated' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current locations of ride participants
app.get('/tracking/:rideId', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const rideId = req.params.rideId;
    const locations = trackingService.getLocations(rideId);
    res.json({ locations });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Payment Processing Stub ---

// Process payment for a ride (stub)
app.post('/payments/process', authenticateToken, (req: AuthRequest, res: Response) => {
  // This is a placeholder for payment integration
  // Expected input: { rideId: string, paymentMethod: string, amount: number }
  res.status(501).json({ error: 'Payment processing not implemented yet' });
});

// --- User Profile ---

// Get user profile
app.get('/users/me', authenticateToken, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  res.json({ user: { id: user.id, username: user.username, email: user.email, profile: user.profile } });
});

// Update user profile
app.put('/users/me', authenticateToken, (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const { profile } = req.body;
    if (!profile) return res.status(400).json({ error: 'Missing profile data' });
    user.profile = { ...user.profile, ...profile };
    users.set(user.id, user);
    res.json({ user: { id: user.id, username: user.username, email: user.email, profile: user.profile } });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Admin Endpoints ---

// Middleware: Admin check
function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: 'Admin access required' });
  next();
}

// Get all users (admin only)
app.get('/admin/users', authenticateToken, requireAdmin, (req: AuthRequest, res: Response) => {
  res.json({ users: Array.from(users.values()).map(u => ({ id: u.id, username: u.username, email: u.email, isAdmin: u.isAdmin })) });
});

// Get all rides (admin only)
app.get('/admin/rides', authenticateToken, requireAdmin, (req: AuthRequest, res: Response) => {
  res.json({ rides: Array.from(rides.values()) });
});

// Resolve dispute (admin only, stub)
app.post('/admin/disputes/resolve', authenticateToken, requireAdmin, (req: AuthRequest, res: Response) => {
  // Stub for dispute resolution
  res.status(501).json({ error: 'Dispute resolution not implemented yet' });
});

// Generate reports (admin only, stub)
app.get('/admin/reports', authenticateToken, requireAdmin, (req: AuthRequest, res: Response) => {
  // Stub for generating reports
  res.status(501).json({ error: 'Reports generation not implemented yet' });
});

// --- Health Check ---
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// --- Error Handling Middleware ---
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// --- Server Singleton ---
class Server {
  private static instance: Server;
  private app = app;
  private port = process.env.PORT || 3000;

  private constructor() {}

  public static getInstance(): Server {
    if (!Server.instance) {
      Server.instance = new Server();
    }
    return Server.instance;
  }

  public start() {
    this.app.listen(this.port, () => {
      console.log(`Server running on port ${this.port}`);
    });
  }
}

export default Server.getInstance();