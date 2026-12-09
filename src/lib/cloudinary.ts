const CLOUDINARY_CLOUD_NAME = 'vvudyl5l';
const CLOUDINARY_UPLOAD_PRESET = 'batamseken_upload';
const CLOUDINARY_ENDPOINT = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

interface CloudinaryUploadResponse {
  secure_url?: string;
  error?: {
    message?: string;
  };
}

export async function uploadToCloudinary(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(CLOUDINARY_ENDPOINT, {
    method: 'POST',
    body: formData,
  });

  const data = (await response.json()) as CloudinaryUploadResponse;

  if (!response.ok || !data.secure_url) {
    throw new Error(
      data.error?.message || 'Gagal mengunggah gambar ke Cloudinary.'
    );
  }

  return data.secure_url;
}
