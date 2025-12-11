import React from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun, FileText } from 'lucide-react';
import { Button } from './ui/button';
import { motion } from 'framer-motion';

const Layout = ({ children }) => {
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <motion.div 
            className="flex items-center gap-3"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="bg-primary rounded-lg p-2">
              <FileText className="w-6 h-6 text-primary-foreground" data-testid="logo-icon" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight" data-testid="app-title">PDF Studio</h1>
          </motion.div>
          
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            data-testid="theme-toggle-button"
            aria-label="Toggle theme"
          >
            <Sun className="h-5 w-5 rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100" />
          </Button>
        </div>
      </header>
      
      <main className="noise-bg">
        {children}
      </main>
    </div>
  );
};

export default Layout;