
import axios from "axios";
const API_URL = 'https://mariam-pos-web-api.onrender.com';
//const API_URL = 'http://localhost:4000';  
const axiosClient = axios.create({
  baseURL: API_URL+"/api", // 👈 Cambia por tu endpoint real
});

axiosClient.interceptors.request.use((config) => {
  const token = '';
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default axiosClient;
