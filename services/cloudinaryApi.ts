import api from '@/app/api/api';

export interface CloudinarySignature {
  signature: string;
  timestamp: number;
  cloud_name: string;
  api_key: string;
  folder: string;
  resource_type: string;
}

/**
 * Obtiene la signature de Cloudinary para upload seguro
 */
export const getCloudinarySignature = async (): Promise<CloudinarySignature> => {
  const response = await api.post('/cloudinary/signature');
  return response.data;
};

/**
 * Sube una imagen directamente a Cloudinary
 * @param imageUri - URI de la imagen (file://)
 * @param onProgress - Callback para progreso de upload
 */
export const uploadImageToCloudinary = async (
  imageUri: string,
  onProgress?: (progress: number) => void
): Promise<string> => {
  try {
    // 1. Obtener signature del backend
    const signatureData = await getCloudinarySignature();

    // 2. Preparar FormData para Cloudinary
    const formData = new FormData();
    
    // Para React Native, necesitamos crear el objeto file correctamente
    const filename = imageUri.split('/').pop() || `receipt_${Date.now()}.jpg`;
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';
    
    // En React Native, FormData acepta objetos con uri, type, name
    formData.append('file', {
      uri: imageUri,
      type,
      name: filename,
    } as any);
    
    // Agregar parámetros
    // IMPORTANTE: Cloudinary ignora resource_type=image cuando se usa el endpoint /image/upload
    // Por lo tanto, NO lo enviamos en el FormData para evitar problemas de firma
    formData.append('api_key', signatureData.api_key);
    formData.append('folder', signatureData.folder);
    // Solo enviar resource_type si NO es 'image' (el valor por defecto)
    if (signatureData.resource_type && signatureData.resource_type !== 'image') {
      formData.append('resource_type', signatureData.resource_type);
    }
    formData.append('signature', signatureData.signature);
    formData.append('timestamp', signatureData.timestamp.toString());
    
    // Debug: mostrar parámetros enviados (solo en desarrollo)
    if (__DEV__) {
      console.log('📤 Cloudinary upload params:', {
        api_key: signatureData.api_key,
        folder: signatureData.folder,
        resource_type: signatureData.resource_type,
        signature: signatureData.signature.substring(0, 10) + '...',
        timestamp: signatureData.timestamp,
      });
    }

    // 3. Subir a Cloudinary
    const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${signatureData.cloud_name}/image/upload`;
    
    const response = await fetch(cloudinaryUrl, {
      method: 'POST',
      body: formData,
      // No establecer Content-Type, fetch lo hará automáticamente con el boundary correcto
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: { message: 'Error desconocido' } }));
      throw new Error(errorData.error?.message || `Error subiendo imagen: ${response.status}`);
    }

    const result = await response.json();
    
    // Retornar URL segura de la imagen
    return result.secure_url;
  } catch (error: any) {
    console.error('Error subiendo imagen a Cloudinary:', error);
    throw error;
  }
};

