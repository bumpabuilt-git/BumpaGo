import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Database, RefreshCw } from 'lucide-react';

type FirebaseEnvironment = 'development' | 'production';

interface DatabaseStatus {
  success: boolean;
  environment: string;
  projectId: string;
  currentProject: string;
  switcherAvailable: boolean;
  message: string;
}

export function DevModeToggle() {
  const [currentEnv, setCurrentEnv] = useState<FirebaseEnvironment>('development');
  const [isVisible, setIsVisible] = useState(false);
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Only show banner on development domains
    const isDevelopmentDomain = window.location.hostname.includes('replit.dev') || 
                               window.location.hostname.includes('localhost') ||
                               window.location.hostname.includes('127.0.0.1');
    
    setIsVisible(isDevelopmentDomain);
    
    if (isDevelopmentDomain) {
      fetchDatabaseStatus();
    }
  }, []);

  const fetchDatabaseStatus = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/test/database-status');
      const status = await response.json();
      setDbStatus(status);
      
      // Check if there's a production mode cookie set
      const cookies = document.cookie.split(';');
      const productionCookie = cookies.find(cookie => 
        cookie.trim().startsWith('force-production-mode=true')
      );
      
      if (productionCookie) {
        setCurrentEnv('production');
      } else {
        setCurrentEnv(status.environment as FirebaseEnvironment);
      }
    } catch (error) {
      console.error('Failed to fetch database status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnvironmentChange = (env: FirebaseEnvironment) => {
    setCurrentEnv(env);
    localStorage.setItem('firebase-test-environment', env);
    
    // Set a cookie that the backend can read with proper formatting
    if (env === 'production') {
      document.cookie = 'force-production-mode=true; path=/; SameSite=Lax';
      console.log('🚀 Switched to production database mode');
    } else {
      document.cookie = 'force-production-mode=false; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
      console.log('🔧 Switched to development database mode');
    }
    
    // Add a small delay to ensure cookie is set before reload
    setTimeout(() => {
      window.location.reload();
    }, 100);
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
            {isLoading ? (
              <div className="flex items-center gap-1">
                <RefreshCw className="h-3 w-3 animate-spin text-yellow-600" />
                <span className="text-xs text-yellow-700 dark:text-yellow-300">Loading...</span>
              </div>
            ) : (
              <>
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
                {dbStatus && (
                  <span className="text-xs text-yellow-700 dark:text-yellow-300">
                    {dbStatus.currentProject}
                  </span>
                )}
              </>
            )}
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