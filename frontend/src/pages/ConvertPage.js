import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, Crop, ArrowLeft, Image as ImageIcon } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Slider } from '../components/ui/slider';
import { Card } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ConvertPage = () => {
  const { fileId } = useParams();
  const navigate = useNavigate();
  const [format, setFormat] = useState('png');
  const [dpi, setDpi] = useState([150]);
  const [converting, setConverting] = useState(false);
  const [images, setImages] = useState([]);
  const [selectedPages, setSelectedPages] = useState([]);

  const handleConvert = async () => {
    setConverting(true);
    const formData = new FormData();
    formData.append('format', format);
    formData.append('dpi', dpi[0]);
    if (selectedPages.length > 0) {
      formData.append('pages', selectedPages.join(','));
    }

    try {
      const response = await axios.post(`${API}/pdf_to_images/${fileId}`, formData);
      setImages(response.data.images);
      toast.success(`Converted ${response.data.images.length} page(s) successfully!`);
    } catch (error) {
      toast.error('Failed to convert PDF');
      console.error(error);
    } finally {
      setConverting(false);
    }
  };

  const downloadImage = (imageData, pageNum) => {
    const link = document.createElement('a');
    link.href = imageData;
    link.download = `page_${pageNum}.${format}`;
    link.click();
  };

  const downloadAll = () => {
    images.forEach((img, idx) => {
      setTimeout(() => downloadImage(img.image_data, img.page_num), idx * 200);
    });
    toast.success('Downloading all images...');
  };

  const goToCrop = (imageData) => {
    navigate('/crop', { state: { imageData, format } });
  };

  return (
    <div className="container mx-auto px-6 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Button 
          variant="ghost" 
          onClick={() => navigate('/')} 
          className="mb-6"
          data-testid="back-button"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </Button>

        <Card className="p-8 space-y-6 glass-effect">
          <div>
            <h2 className="text-3xl font-bold mb-2" data-testid="convert-heading">Convert PDF to Images</h2>
            <p className="text-muted-foreground">Choose your conversion settings</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="text-sm font-medium" data-testid="format-label">Output Format</label>
              <Select value={format} onValueChange={setFormat}>
                <SelectTrigger data-testid="format-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="png" data-testid="format-png">PNG</SelectItem>
                  <SelectItem value="jpg" data-testid="format-jpg">JPG</SelectItem>
                  <SelectItem value="webp" data-testid="format-webp">WebP</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium" data-testid="dpi-label">
                DPI: <span className="mono text-primary">{dpi[0]}</span>
              </label>
              <Slider
                value={dpi}
                onValueChange={setDpi}
                min={50}
                max={300}
                step={10}
                className="py-4"
                data-testid="dpi-slider"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>50 (Low)</span>
                <span>300 (High)</span>
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            <Button
              onClick={handleConvert}
              disabled={converting}
              className="flex-1 h-12 text-lg"
              data-testid="convert-button"
            >
              <ImageIcon className="w-5 h-5 mr-2" />
              {converting ? 'Converting...' : 'Convert to Images'}
            </Button>
            {images.length > 0 && (
              <Button
                onClick={downloadAll}
                variant="outline"
                className="h-12"
                data-testid="download-all-top-button"
              >
                <Download className="w-5 h-5 mr-2" />
                Download All ({images.length})
              </Button>
            )}
          </div>
        </Card>

        {images.length > 0 && (
          <motion.div
            className="mt-8 space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-bold" data-testid="results-heading">Converted Images</h3>
              <Button onClick={downloadAll} data-testid="download-all-button">
                <Download className="w-4 h-4 mr-2" />
                Download All
              </Button>
            </div>

            <div className="thumbnail-grid">
              {images.map((img) => (
                <Card key={img.page_num} className="p-4 space-y-3 hover:shadow-lg transition-shadow" data-testid={`image-card-${img.page_num}`}>
                  <img
                    src={img.image_data}
                    alt={`Page ${img.page_num}`}
                    className="w-full rounded-lg border border-border"
                    data-testid={`image-preview-${img.page_num}`}
                  />
                  <p className="text-sm font-medium text-center">Page {img.page_num}</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => downloadImage(img.image_data, img.page_num)}
                      data-testid={`download-button-${img.page_num}`}
                    >
                      <Download className="w-4 h-4 mr-1" />
                      Download
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => goToCrop(img.image_data)}
                      data-testid={`crop-button-${img.page_num}`}
                    >
                      <Crop className="w-4 h-4 mr-1" />
                      Crop
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};

export default ConvertPage;