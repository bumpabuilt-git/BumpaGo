import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Database } from 'lucide-react';

type FirebaseEnvironment = 'development' | 'production';

// Override fetch for production mode
const createProductionFetch = (env: FirebaseEnvironment) => {
  if (env === 'production') {
    // Override global fetch for production endpoints
    const originalFetch = window.fetch;
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();
      
      // Redirect standard API calls to production test endpoints
      if (url.includes('/api/hunts') && !url.includes('/test/')) {
        return originalFetch('/api/test/production-hunts', init);
      }
      if (url.includes('/api/items') && !url.includes('/test/')) {
        return originalFetch('/api/test/production-items', init);
      }
      
      return originalFetch(input, init);
    };
  }
};

export function DevModeToggle() {
  const [currentEnv, setCurrentEnv] = useState<FirebaseEnvironment>('development');
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Only show banner on development domains
    const isDevelopmentDomain = window.location.hostname.includes('replit.dev') || 
                               window.location.hostname.includes('localhost') ||
                               window.location.hostname.includes('127.0.0.1');
    
    setIsVisible(isDevelopmentDomain);
    
    // Check current environment from localStorage or default to development
    const savedEnv = localStorage.getItem('firebase-test-environment') as FirebaseEnvironment;
    if (savedEnv) {
      setCurrentEnv(savedEnv);
    }
  }, []);

  const handleEnvironmentChange = (env: FirebaseEnvironment) => {
    setCurrentEnv(env);
    localStorage.setItem('firebase-test-environment', env);
    
    // Set a cookie that the backend can read
    if (env === 'production') {
      document.cookie = 'force-production-mode=true; path=/';
    } else {
      document.cookie = 'force-production-mode=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
    
    // Reload the page to apply the new environment
    window.location.reload();
  };

  const refreshData = () => {
    window.location.reload();
  };

  if (!isVisible) return null;

  return (
    <div className="bg-yellow-100 dark:bg-yellow-900 border-b border-yellow-300 dark:border-yellow-700 px-4 py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
          <span className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
            Development Mode
          </span>
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
            <span className="text-xs text-yellow-700 dark:text-yellow-300">
              Database:
            </span>
            <Select value={currentEnv} onValueChange={handleEnvironmentChange}>
              <SelectTrigger className="w-40 h-7 text-xs bg-white dark:bg-gray-800 border-yellow-300 dark:border-yellow-600">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="development">
                  Development (bumpago-dev)
                </SelectItem>
                <SelectItem value="production">
                  Production (bumpa-scavenger-hunt)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-xs text-yellow-700 dark:text-yellow-300">
            Current: {currentEnv === 'development' ? 'bumpago-dev' : 'bumpa-scavenger-hunt'}
          </span>
          <Button 
            onClick={refreshData}
            size="sm" 
            variant="outline"
            className="h-7 text-xs border-yellow-300 dark:border-yellow-600 hover:bg-yellow-200 dark:hover:bg-yellow-800"
          >
            Refresh Data
          </Button>
        </div>
      </div>
    </div>
  );
}