import { createServerClient } from '@supabase/ssr';
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import DashboardContainer from "@/app/components/DashboardContainer";
import EditContentClient from "./EditContentClient";

// Type definitions
type ContentItem = {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  file_url: string | null;
  thumbnail_url: string | null;
  content_type: "manufacturer_doc" | "field_solution";
  status: "draft" | "pending" | "published" | "rejected";
  feedback: string | null;
  language: string;
  view_count: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  approved_by: string | null;
};

type Category = {
  id: string;
  name: string;
  type: string;
  created_at: string;
};

type ContentCategory = {
  category_id: string;
  content_id: string;
};

// Server component that fetches data and passes it to the client component
export default async function EditContentPage({ params }: { params: { id: string } }) {
  // Get the params asynchronously as required by Next.js App Router
  const resolvedParams = await Promise.resolve(params);
  const contentId = resolvedParams.id;
  
  // Create server-side supabase client with properly awaited cookie configuration
  const cookieStore = await cookies();
  const supabaseServer = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        // Cookie methods using the properly awaited cookieStore
        get: (name) => {
          const cookie = cookieStore.get(name);
          return cookie?.value;
        },
        set: (name, value, options) => {
          cookieStore.set({ name, value, ...options });
        },
        remove: (name, options) => {
          cookieStore.delete({ name, ...options });
        }
      }
    }
  );
  
  try {
    // Fetch the content item
    const { data: contentItem, error: contentError } = await supabaseServer
      .from("content_items")
      .select("*")
      .eq("id", contentId)
      .single();
      
    if (contentError || !contentItem) {
      console.error('[EditContent] Content not found:', contentError);
      notFound();
      return null;
    }
    
    // Fetch categories
    const { data: categories, error: categoriesError } = await supabaseServer
      .from("categories")
      .select("*")
      .order("type")
      .order("name");
      
    if (categoriesError) {
      console.error('[EditContent] Error fetching categories:', categoriesError);
    }
    
    // Fetch content categories
    const { data: contentCategories, error: contentCategoriesError } = await supabaseServer
      .from("content_categories")
      .select("category_id")
      .eq("content_id", contentId);
      
    if (contentCategoriesError) {
      console.error('[EditContent] Error fetching content categories:', contentCategoriesError);
    }
    
    // Pass all the fetched data to the client component
    return (
      <DashboardContainer
        title="Edit Document"
        description="Update official documentation or reference materials"
        adminOnly={true}
      >
        <EditContentClient 
          contentId={contentId} 
          initialContent={contentItem as ContentItem} 
          initialCategories={categories as Category[] || []} 
          initialContentCategories={contentCategories as ContentCategory[] || []} 
        />
      </DashboardContainer>
    );
    
  } catch (error) {
    console.error('[EditContent] Error in edit page:', error);
    notFound();
    return null;
  }
}
