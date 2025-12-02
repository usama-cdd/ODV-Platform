// Storage adapter to migrate from Firebase Storage to Supabase Storage
import { supabase } from '../../src/config/supabase';

// Firebase-compatible reference object
class StorageReference {
  constructor(path) {
    this.path = path;
    this.fullPath = path;
  }

  async putFile(filePath, metadata = {}) {
    try {
      // Read file as blob for Supabase upload
      const response = await fetch(filePath);
      const blob = await response.blob();

      // Extract bucket and path from Firebase path format
      const pathParts = this.path.split('/');
      const bucket = pathParts[0] || 'uploads';
      const fileName = pathParts.slice(1).join('/') || `file_${Date.now()}`;

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(fileName, blob, {
          contentType: metadata.contentType || 'application/octet-stream',
          upsert: true
        });

      if (error) throw error;

      return {
        state: 'success',
        metadata: {
          fullPath: `${bucket}/${fileName}`,
          name: fileName,
          bucket,
          contentType: metadata.contentType
        },
        ref: this
      };
    } catch (error) {
      console.error('Storage upload error:', error);
      return {
        state: 'error',
        error
      };
    }
  }

  async getDownloadURL() {
    try {
      const pathParts = this.path.split('/');
      const bucket = pathParts[0] || 'uploads';
      const fileName = pathParts.slice(1).join('/');

      const { data } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

      return data.publicUrl;
    } catch (error) {
      console.error('Storage download URL error:', error);
      throw error;
    }
  }

  async delete() {
    try {
      const pathParts = this.path.split('/');
      const bucket = pathParts[0] || 'uploads';
      const fileName = pathParts.slice(1).join('/');

      const { error } = await supabase.storage
        .from(bucket)
        .remove([fileName]);

      if (error) throw error;
    } catch (error) {
      console.error('Storage delete error:', error);
      throw error;
    }
  }

  child(childPath) {
    return new StorageReference(`${this.path}/${childPath}`);
  }
}

// Storage adapter factory
const storageAdapter = () => ({
  ref: (path) => new StorageReference(path)
});

// Firebase-compatible functions for direct import
export const ref = (storage, path) => {
  return new StorageReference(path);
};

export const uploadBytes = async (ref, blob, metadata = {}) => {
  try {
    const pathParts = ref.path.split('/');
    const bucket = pathParts[0] || 'uploads';
    const fileName = pathParts.slice(1).join('/') || `file_${Date.now()}`;

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(fileName, blob, {
        contentType: metadata.contentType || blob.type || 'application/octet-stream',
        upsert: true
      });

    if (error) throw error;

    return {
      metadata: {
        fullPath: `${bucket}/${fileName}`,
        name: fileName,
        bucket,
        contentType: metadata.contentType || blob.type,
        size: blob.size
      },
      ref: ref
    };
  } catch (error) {
    console.error('Upload bytes error:', error);
    throw error;
  }
};

export const getDownloadURL = async (ref) => {
  try {
    const pathParts = ref.path.split('/');
    const bucket = pathParts[0] || 'uploads';
    const fileName = pathParts.slice(1).join('/');

    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(fileName);

    return data.publicUrl;
  } catch (error) {
    console.error('Get download URL error:', error);
    throw error;
  }
};

// Create a default storage instance
const storage = storageAdapter();

export { storage };
export default storageAdapter;