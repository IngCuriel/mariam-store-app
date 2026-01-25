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
 * @param folder - Carpeta donde se guardará la imagen (opcional)
 */
export const getCloudinarySignature = async (folder?: string): Promise<CloudinarySignature> => {
  const response = await api.post('/cloudinary/signature', folder ? { folder } : {});
  return response.data;
};

/**
 * Sube una imagen directamente a Cloudinary
 * @param imageUri - URI de la imagen (file://)
 * @param onProgress - Callback para progreso de upload
 */
export const uploadImageToCloudinary = async (
  imageUri: string,
  folder?: string,
  onProgress?: (progress: number) => void
): Promise<string> => {
  try {
    // 1. Obtener signature del backend
    const signatureData = await getCloudinarySignature(folder);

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
    // IMPORTANTE: Cloudinary requiere que TODOS los parámetros enviados en el FormData
    // (excepto 'file') estén incluidos en la firma
    // El orden de los parámetros en la firma debe ser alfabético
    // api_key DEBE estar en la firma si se envía en el FormData
    formData.append('api_key', signatureData.api_key);
    formData.append('folder', signatureData.folder);
    // NO enviar resource_type si es 'image' (valor por defecto para /image/upload)
    // Solo enviar si es diferente de 'image'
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
      const errorText = await response.text();
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { error: { message: errorText || `Error ${response.status}` } };
      }
      
      // Log detallado del error para debugging
      if (__DEV__) {
        console.error('❌ Cloudinary upload error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData,
          url: cloudinaryUrl,
        });
      }
      
      throw new Error(errorData.error?.message || `Error subiendo imagen: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    // Retornar URL segura de la imagen
    return result.secure_url;
  } catch (error: any) {
    console.error('Error subiendo comprobante:', error);
    // Re-lanzar el error con un mensaje más claro
    if (error.message) {
      throw error;
    }
    throw new Error('No se pudo subir la imagen. Por favor, intenta nuevamente.');
  }
};

