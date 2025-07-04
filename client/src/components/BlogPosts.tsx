import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExternalLink, Calendar, User } from "lucide-react";
import { type BlogPost } from "@shared/schema";

export default function BlogPosts() {
  const { data: blogPosts, isLoading, error } = useQuery<BlogPost[]>({
    queryKey: ["/api/blog-posts"],
    queryFn: () => fetch("/api/blog-posts?limit=3").then(res => res.json()),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 30 * 60 * 1000, // Refetch every 30 minutes
  });

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-3">
                <div className="h-48 bg-gray-200 rounded-md mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="h-3 bg-gray-200 rounded w-full"></div>
                  <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error || !blogPosts || blogPosts.length === 0) {
    return null; // Don't display anything if there's an error or no posts
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold mb-2">Latest from Bumpa Built</h2>
        <p className="text-gray-600">
          Stay updated with the latest news and updates from our team
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {blogPosts.map((post) => (
          <Card 
            key={post.id}
            className="cursor-pointer hover:shadow-lg transition-shadow duration-200 group"
            onClick={() => window.open(post.link, '_blank')}
          >
            <CardHeader className="pb-3">
              {post.imageUrl && (
                <div className="relative overflow-hidden rounded-md mb-4">
                  <img 
                    src={post.imageUrl} 
                    alt={post.title}
                    className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
              )}
              <CardTitle className="text-lg line-clamp-2 group-hover:text-blue-600 transition-colors">
                {post.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-4 line-clamp-3">
                {post.summary}
              </p>
              
              <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>{new Date(post.publishedDate).toLocaleDateString()}</span>
                </div>
                {post.author && (
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    <span>{post.author}</span>
                  </div>
                )}
              </div>
              
              <div className="flex items-center text-blue-600 text-sm font-medium group-hover:text-blue-700">
                <span>Read more</span>
                <ExternalLink className="h-3 w-3 ml-1" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Link to full blog */}
      <div className="text-center mt-8">
        <button
          onClick={() => window.open('https://bumpabuilt.com/blogs/news', '_blank')}
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          <span>View All Posts</span>
          <ExternalLink className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}