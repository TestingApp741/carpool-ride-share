import React, { useEffect, useState, createContext, useContext, ReactNode } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform, LogBox } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import auth, { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import messaging from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Screens (placeholders for actual implementations)
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import HomeScreen from './screens/HomeScreen';
import RideDetailsScreen from './screens/RideDetailsScreen';
import CreateRideScreen from './screens/CreateRideScreen';
import MessagesScreen from './screens/MessagesScreen';
import ChatScreen from './screens/ChatScreen';
import ProfileScreen from './screens/ProfileScreen';
import AdminDashboardScreen from './screens/AdminDashboardScreen';

// Types
type User = FirebaseAuthTypes.User | null;

interface AuthContextProps {
  user: User;
  initializing: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

interface Ride {
  id: string;
  driverId: string;
  passengers: string[];
  route: string[];
  schedule: string; // ISO string
  preferences: Record<string, any>;
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
}

interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  timestamp: number;
  read: boolean;
}

interface RideContextProps {
  rides: Ride[];
  createRide: (ride: Omit<Ride, 'id' | 'status'>) => Promise<void>;
  joinRide: (rideId: string) => Promise<void>;
  leaveRide: (rideId: string) => Promise<void>;
  refreshRides: () => Promise<void>;
}

interface MessagingContextProps {
  messages: Message[];
  sendMessage: (receiverId: string, content: string) => Promise<void>;
  refreshMessages: () => Promise<void>;
}

// Contexts
const AuthContext = createContext<AuthContextProps | undefined>(undefined);
const RideContext = createContext<RideContextProps | undefined>(undefined);
const MessagingContext = createContext<MessagingContextProps | undefined>(undefined);

// Custom hooks for contexts
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const useRide = () => {
  const context = useContext(RideContext);
  if (!context) throw new Error('useRide must be used within RideProvider');
  return context;
};

export const useMessaging = () => {
  const context = useContext(MessagingContext);
  if (!context) throw new Error('useMessaging must be used within MessagingProvider');
  return context;
};

// AuthProvider
const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
      offlineAccess: false,
    });

    const subscriber = auth().onAuthStateChanged((usr) => {
      setUser(usr);
      if (initializing) setInitializing(false);
    });

    return subscriber; // unsubscribe on unmount
  }, [initializing]);

  const signInWithGoogle = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const { idToken } = await GoogleSignin.signIn();
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      await auth().signInWithCredential(googleCredential);
    } catch (error) {
      console.error('Google Sign-In error:', error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await auth().signOut();
      await GoogleSignin.signOut();
      setUser(null);
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, initializing, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

// RideProvider
const RideProvider = ({ children }: { children: ReactNode }) => {
  const [rides, setRides] = useState<Ride[]>([]);

  // Placeholder: Replace with real backend integration
  const fetchRides = async (): Promise<Ride[]> => {
    try {
      const stored = await AsyncStorage.getItem('rides');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  };

  const saveRides = async (newRides: Ride[]) => {
    try {
      await AsyncStorage.setItem('rides', JSON.stringify(newRides));
    } catch (e) {
      console.error('Failed to save rides:', e);
    }
  };

  const refreshRides = async () => {
    const data = await fetchRides();
    setRides(data);
  };

  const createRide = async (ride: Omit<Ride, 'id' | 'status'>) => {
    const newRide: Ride = {
      ...ride,
      id: `ride_${Date.now()}`,
      status: 'scheduled',
    };
    const updatedRides = [...rides, newRide];
    setRides(updatedRides);
    await saveRides(updatedRides);
  };

  const joinRide = async (rideId: string) => {
    const updatedRides = rides.map((r) =>
      r.id === rideId && !r.passengers.includes(auth().currentUser?.uid || '')
        ? { ...r, passengers: [...r.passengers, auth().currentUser!.uid] }
        : r
    );
    setRides(updatedRides);
    await saveRides(updatedRides);
  };

  const leaveRide = async (rideId: string) => {
    const updatedRides = rides.map((r) =>
      r.id === rideId
        ? { ...r, passengers: r.passengers.filter((p) => p !== auth().currentUser?.uid) }
        : r
    );
    setRides(updatedRides);
    await saveRides(updatedRides);
  };

  useEffect(() => {
    refreshRides();
  }, []);

  return (
    <RideContext.Provider value={{ rides, createRide, joinRide, leaveRide, refreshRides }}>
      {children}
    </RideContext.Provider>
  );
};

// MessagingProvider
const MessagingProvider = ({ children }: { children: ReactNode }) => {
  const [messages, setMessages] = useState<Message[]>([]);

  // Placeholder: Replace with real backend integration
  const fetchMessages = async (): Promise<Message[]> => {
    try {
      const stored = await AsyncStorage.getItem('messages');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  };

  const saveMessages = async (newMessages: Message[]) => {
    try {
      await AsyncStorage.setItem('messages', JSON.stringify(newMessages));
    } catch (e) {
      console.error('Failed to save messages:', e);
    }
  };

  const refreshMessages = async () => {
    const data = await fetchMessages();
    setMessages(data);
  };

  const sendMessage = async (receiverId: string, content: string) => {
    const newMessage: Message = {
      id: `msg_${Date.now()}`,
      senderId: auth().currentUser?.uid || '',
      receiverId,
      content,
      timestamp: Date.now(),
      read: false,
    };
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    await saveMessages(updatedMessages);
  };

  useEffect(() => {
    refreshMessages();

    // Setup push notification listener for new messages
    const unsubscribe = messaging().onMessage(async (remoteMessage) => {
      if (remoteMessage.data?.type === 'chat_message') {
        refreshMessages();
      }
    });

    return unsubscribe;
  }, []);

  return (
    <MessagingContext.Provider value={{ messages, sendMessage, refreshMessages }}>
      {children}
    </MessagingContext.Provider>
  );
};

// Navigation stacks
const Stack = createNativeStackNavigator();

const AuthStack = () => (
  <Stack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="Register" component={RegisterScreen} />
  </Stack.Navigator>
);

const RideStack = () => (
  <Stack.Navigator initialRouteName="Home">
    <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Carpool Home' }} />
    <Stack.Screen name="RideDetails" component={RideDetailsScreen} options={{ title: 'Ride Details' }} />
    <Stack.Screen name="CreateRide" component={CreateRideScreen} options={{ title: 'Create Ride' }} />
  </Stack.Navigator>
);

const MessagingStack = () => (
  <Stack.Navigator initialRouteName="Messages">
    <Stack.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages' }} />
    <Stack.Screen name="Chat" component={ChatScreen} options={{ title: 'Chat' }} />
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator initialRouteName="Profile">
    <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
  </Stack.Navigator>
);

const AdminStack = () => (
  <Stack.Navigator initialRouteName="AdminDashboard">
    <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: 'Admin Dashboard' }} />
  </Stack.Navigator>
);

// Main App Navigator
const AppNavigator = () => {
  const { user } = useAuth();

  // Simple role check for admin (placeholder)
  const isAdmin = user?.email?.endsWith('@admin.carpoolapp.com');

  if (!user) {
    return <AuthStack />;
  }

  if (isAdmin) {
    return <AdminStack />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="RideStack" component={RideStack} />
      <Stack.Screen name="MessagingStack" component={MessagingStack} />
      <Stack.Screen name="ProfileStack" component={ProfileStack} />
    </Stack.Navigator>
  );
};

// Error Boundary for critical flows
class ErrorBoundary extends React.Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.centered}>
          <View>
            <ActivityIndicator size="large" color="#ff0000" />
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

// Main App component
const App = () => {
  const navigationRef = useNavigationContainerRef();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Ignore some non-critical warnings for cleaner logs
    LogBox.ignoreLogs([
      'Setting a timer',
      'AsyncStorage has been extracted',
    ]);

    // Request permission for push notifications
    const requestPermission = async () => {
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;
      if (enabled) {
        console.log('Push notification permission granted.');
      }
    };
    requestPermission();

    setIsReady(true);
  }, []);

  if (!isReady) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <RideProvider>
          <MessagingProvider>
            <NavigationContainer
              ref={navigationRef}
              theme={Platform.OS === 'ios' ? DefaultTheme : DarkTheme}
            >
              <AppNavigator />
            </NavigationContainer>
          </MessagingProvider>
        </RideProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default App;