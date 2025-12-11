import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { motion } from 'framer-motion';
import { Upload, Lock, FileCheck } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card } from '../components/ui/card';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const HomePage = () => {
  const navigate = useNavigate();
  const [uploading, setUploading] = useState(false);
  const [fileData, setFileData] = useState(null);
  const [password, setPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const onDrop = async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return;
    
    const file = acceptedFiles[0];
    if (!file.type.includes('pdf')) {
      toast.error('Please upload a PDF file');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API}/upload_pdf`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setFileData(response.data);
      
      if (response.data.is_encrypted) {
        toast.info('This PDF is password protected');
      } else {
        toast.success('PDF uploaded successfully!');
        navigate(`/convert/${response.data.file_id}`);
      }
    } catch (error) {
      toast.error('Failed to upload PDF');
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false,
    disabled: uploading
  });

  const handleUnlock = async () => {
    if (!password.trim()) {
      toast.error('Please enter a password');
      return;
    }

    setUnlocking(true);
    const formData = new FormData();
    formData.append('password', password);

    try {
      const response = await axios.post(`${API}/unlock_pdf/${fileData.file_id}`, formData);
      
      if (response.data.success) {
        toast.success('PDF unlocked successfully!');
        navigate(`/convert/${fileData.file_id}`);
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to unlock PDF');
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="container mx-auto px-6 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 min-h-[80vh] items-center">
        <motion.div 
          className="lg:col-span-7 space-y-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="space-y-4">
            <h2 className="text-5xl lg:text-6xl font-bold leading-tight" data-testid="hero-heading">
              Unlock, Convert,
              <br />
              <span className="text-primary">Crop with Precision</span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-xl" data-testid="hero-description">
              Transform your PDFs into high-quality images. Unlock password-protected files, 
              convert pages, and crop exactly what you need.
            </p>
          </div>

          {!fileData ? (
            <div
              {...getRootProps()}
              className={`dropzone p-12 flex flex-col items-center justify-center gap-4 group ${
                isDragActive ? 'active' : ''
              }`}
              data-testid="pdf-dropzone"
              role="button"
              tabIndex={0}
            >
              <input {...getInputProps()} />
              <div className="bg-primary/10 p-6 rounded-full group-hover:scale-110 transition-transform">
                <Upload className="w-12 h-12 text-primary" />
              </div>
              <div className="text-center">
                <p className="text-lg font-medium" data-testid="dropzone-text">
                  {uploading ? 'Uploading...' : isDragActive ? 'Drop your PDF here' : 'Drag & drop your PDF'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">or click to browse</p>
              </div>
            </div>
          ) : (
            <Card className="p-6 space-y-4 glass-effect" data-testid="password-unlock-card">
              <div className="flex items-center gap-3">
                <Lock className="w-6 h-6 text-primary" />
                <div>
                  <h3 className="font-semibold" data-testid="unlock-heading">Password Protected PDF</h3>
                  <p className="text-sm text-muted-foreground">Enter password to unlock</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
                  disabled={unlocking}
                  data-testid="password-input"
                />
                <Button 
                  onClick={handleUnlock} 
                  disabled={unlocking}
                  data-testid="unlock-button"
                >
                  {unlocking ? 'Unlocking...' : 'Unlock'}
                </Button>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-3 gap-4 pt-4">
            <Card className="p-4 text-center hover:shadow-lg transition-shadow" data-testid="feature-unlock">
              <Lock className="w-8 h-8 text-accent mx-auto mb-2" />
              <p className="text-sm font-medium">Unlock PDFs</p>
            </Card>
            <Card className="p-4 text-center hover:shadow-lg transition-shadow" data-testid="feature-convert">
              <FileCheck className="w-8 h-8 text-accent mx-auto mb-2" />
              <p className="text-sm font-medium">Convert Pages</p>
            </Card>
            <Card className="p-4 text-center hover:shadow-lg transition-shadow" data-testid="feature-crop">
              <Upload className="w-8 h-8 text-accent mx-auto mb-2" />
              <p className="text-sm font-medium">Crop Images</p>
            </Card>
          </div>
        </motion.div>

        <motion.div 
          className="lg:col-span-5 hidden lg:block"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div className="relative">
            <img
              src="https://images.pexels.com/photos/17485710/pexels-photo-17485710.png"
              alt="Abstract blue digital layers"
              className="rounded-2xl shadow-2xl"
              data-testid="hero-image"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent rounded-2xl"></div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default HomePage;