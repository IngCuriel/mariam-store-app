import api from '@/app/api/api';

export interface User {
  id: number;
  email: string;
  name: string;
  phone?: string;
  role: 'ADMIN' | 'CLIENTE';
  createdAt: string;
}

export interface LoginResponse {
  message: string;
  user: User;
  token: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name: string;
  phone?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

// Registrar nuevo usuario
export const register = async (data: RegisterData): Promise<LoginResponse> => {
  const response = await api.post('/auth/register', data);
  return response.data;
};

// Iniciar sesión
export const login = async (data: LoginData): Promise<LoginResponse> => {
  const response = await api.post('/auth/login', data);
  return response.data;
};

// Verificar token
export const verifyToken = async (token: string): Promise<{ user: User; valid: boolean }> => {
  const response = await api.get('/auth/verify', {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  return response.data;
};

// Obtener perfil del usuario
export const getProfile = async (token: string): Promise<User> => {
  const response = await api.get('/auth/profile', {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  return response.data;
};

