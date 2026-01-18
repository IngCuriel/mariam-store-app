import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { User, login, register, verifyToken, LoginData, RegisterData } from '@/services/authApi';

// Helper para storage: usar localStorage en web, SecureStore en móvil
const storage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    return await SecureStore.getItemAsync(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (data: LoginData) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Cargar token y usuario al iniciar
  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const storedToken = await storage.getItem(TOKEN_KEY);
      const storedUser = await storage.getItem(USER_KEY);
      
      // Bypass para web: no verificar token, solo cargar desde storage
      if (Platform.OS === 'web') {
        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        }
        setLoading(false);
        return;
      }
      
      // Comportamiento normal para móvil
      if (storedToken && storedUser) {
        // Verificar que el token sigue siendo válido
        try {
          const { user: verifiedUser, valid } = await verifyToken(storedToken);
          if (valid) {
            setToken(storedToken);
            setUser(verifiedUser);
          } else {
            // Token inválido, limpiar
            await clearStoredAuth();
          }
        } catch (error) {
          // Token inválido, limpiar
          await clearStoredAuth();
        }
      }
    } catch (error) {
      console.error('Error cargando autenticación:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveAuth = async (newToken: string, newUser: User) => {
    try {
      await storage.setItem(TOKEN_KEY, newToken);
      await storage.setItem(USER_KEY, JSON.stringify(newUser));
      setToken(newToken);
      setUser(newUser);
    } catch (error) {
      console.error('Error guardando autenticación:', error);
      throw error;
    }
  };

  const clearStoredAuth = async () => {
    try {
      await storage.removeItem(TOKEN_KEY);
      await storage.removeItem(USER_KEY);
      setToken(null);
      setUser(null);
    } catch (error) {
      console.error('Error limpiando autenticación:', error);
    }
  };

  const handleLogin = async (data: LoginData) => {
    // Bypass para web: no validar nada, crear usuario mock
    if (Platform.OS === 'web') {
      const mockUser: User = {
        id: 1,
        email: data.email || 'admin@mariamstore.com',
        name: 'Administrador',
        role: 'ADMIN',
        createdAt: new Date().toISOString(),
      };
      const mockToken = 'mock-token-web-' + Date.now();
      await saveAuth(mockToken, mockUser);
      return;
    }
    
    // Comportamiento normal para móvil
    const response = await login(data);
    await saveAuth(response.token, response.user);
  };

  const handleRegister = async (data: RegisterData) => {
    // Bypass para web: no validar nada, crear usuario mock
    if (Platform.OS === 'web') {
      const mockUser: User = {
        id: 1,
        email: data.email,
        name: data.name,
        phone: data.phone,
        role: 'CLIENTE',
        createdAt: new Date().toISOString(),
      };
      const mockToken = 'mock-token-web-' + Date.now();
      await saveAuth(mockToken, mockUser);
      return;
    }
    
    // Comportamiento normal para móvil
    const response = await register(data);
    await saveAuth(response.token, response.user);
  };

  const handleLogout = async () => {
    await clearStoredAuth();
  };

  const handleRefreshUser = async () => {
    if (token) {
      // Bypass para web: no verificar token
      if (Platform.OS === 'web') {
        const storedUser = await storage.getItem(USER_KEY);
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
        return;
      }
      
      // Comportamiento normal para móvil
      try {
        const { user: verifiedUser } = await verifyToken(token);
        await storage.setItem(USER_KEY, JSON.stringify(verifiedUser));
        setUser(verifiedUser);
      } catch (error) {
        console.error('Error refrescando usuario:', error);
        await clearStoredAuth();
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user && !!token,
        isAdmin: user?.role === 'ADMIN',
        login: handleLogin,
        register: handleRegister,
        logout: handleLogout,
        refreshUser: handleRefreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

