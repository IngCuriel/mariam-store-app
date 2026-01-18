
import axios from "axios";
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const API_URL = 'https://mariam-pos-web-api.onrender.com';
//const API_URL = 'http://localhost:4000';  
const axiosClient = axios.create({
  baseURL: API_URL+"/api", // 👈 Cambia por tu endpoint real
});

// Helper para storage: usar localStorage en web, SecureStore en móvil
const getToken = async () => {
  if (Platform.OS === 'web') {
    return localStorage.getItem('auth_token');
  }
  return await SecureStore.getItemAsync('auth_token');
};

const removeToken = async () => {
  if (Platform.OS === 'web') {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    return;
  }
  await SecureStore.deleteItemAsync('auth_token');
  await SecureStore.deleteItemAsync('auth_user');
};

axiosClient.interceptors.request.use(async (config) => {
  try {
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.error('Error obteniendo token:', error);
  }
  return config;
});

// Interceptor para manejar errores de autenticación
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token inválido o expirado, limpiar autenticación
      try {
        await removeToken();
      } catch (e) {
        console.error('Error limpiando autenticación:', e);
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
