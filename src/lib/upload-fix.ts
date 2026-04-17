/**
 * Fixed upload function for Supabase storage
 */
import { createClient } from '@supabase/supabase-js';

export async function fixedUpload(file: File, contentId: string) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const bucketName = process.env.NEXT_PUBLIC_SUPABASE_PDF_BUCKET || '';
    
    if (!bucketName) {
      return { success: false, error: 'Bucket name not configured' };
    }
    
    console.log('Using bucket:', bucketName);
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Generate filename with timestamp to avoid conflicts
    const fileExt = file.name.split('.').pop() || 'pdf';
    const timestamp = Date.now();
    const fileName = `${contentId}_${timestamp}.${fileExt}`;
    
    // CRITICAL: Don't include 'pdfs/' prefix - this was causing the issue!
    const filePath = fileName;
    
    console.log('Uploading to path:', filePath);
    
    // Standard upload using SDK
    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });
      
    if (error) {
      console.error('Upload failed:', error);
      return { success: false, error };
    }
    
    // Get URL using SDK
    const { data: urlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(filePath);
      
    console.log('Upload successful, URL:', urlData.publicUrl);
    
    return {
      success: true,
      publicUrl: urlData.publicUrl,
      path: filePath
    };
  } catch (error: any) {
    console.error('Upload error:', error);
    return { 
      success: false, 
      error: error.message 
    };
  }
}
