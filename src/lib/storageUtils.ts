/**
 * Storage Utility Functions
 * Helper functions for working with Supabase Storage
 */

/**
 * Extract storage path from Supabase public URL
 * 
 * @param url - Full public URL from Supabase Storage
 * @returns Storage path (e.g., "content/file.pdf")
 * 
 * @example
 * const url = "https://xxx.supabase.co/storage/v1/object/public/content_files/content/abc123_1234567890.pdf"
 * extractStoragePathFromUrl(url) // Returns: "content/abc123_1234567890.pdf"
 */
export function extractStoragePathFromUrl(url: string): string {
    try {
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split('/');

        // Find 'public' in path and get everything after bucket name
        // URL format: /storage/v1/object/public/{bucket}/{path}
        const publicIndex = pathParts.indexOf('public');
        if (publicIndex !== -1 && pathParts.length > publicIndex + 2) {
            // Skip 'public' and bucket name, get the rest
            return pathParts.slice(publicIndex + 2).join('/');
        }

        throw new Error('Invalid storage URL format');
    } catch (error) {
        console.error('[StorageUtils] Failed to extract storage path:', error);
        throw new Error(`Invalid storage URL: ${url}`);
    }
}

/**
 * Extract bucket name from Supabase public URL
 * 
 * @param url - Full public URL from Supabase Storage
 * @returns Bucket name (e.g., "content_files")
 */
export function extractBucketNameFromUrl(url: string): string {
    try {
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split('/');

        // Find 'public' in path and get the bucket name (next element)
        const publicIndex = pathParts.indexOf('public');
        if (publicIndex !== -1 && pathParts.length > publicIndex + 1) {
            return pathParts[publicIndex + 1];
        }

        throw new Error('Invalid storage URL format');
    } catch (error) {
        console.error('[StorageUtils] Failed to extract bucket name:', error);
        throw new Error(`Invalid storage URL: ${url}`);
    }
}
