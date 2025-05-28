import { useQuery } from "@tanstack/react-query";
import { User } from "@shared/schema";

export function useUsers() {
  return useQuery<User[]>({
    queryKey: ['/api/admin/users'],
    select: (data) => {
      // Filter active users and sort alphabetically by first name
      return data
        .filter(user => user.status === 'active')
        .sort((a, b) => a.firstName.localeCompare(b.firstName));
    }
  });
}