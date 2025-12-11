import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, Printer, ArrowLeft, Move, Maximize2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const CropPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { imageData, format } = location.state || {};
  const [cropBox, setCropBox] = useState({ x: 50, y: 50, width: 300, height: 300 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(null);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [croppedImage, setCroppedImage] = useState(null);
  const [cropping, setCropping] = useState(false);
  const imageRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!imageData) {
      navigate('/');
    }
  }, [imageData, navigate]);

  const handleMouseDown = (e, action) => {
    e.preventDefault();
    if (action === 'drag') {
      setIsDragging(true);
    } else {
      setIsResizing(action);
    }
    setStartPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e) => {
    if (!isDragging && !isResizing) return;

    const deltaX = e.clientX - startPos.x;
    const deltaY = e.clientY - startPos.y;

    if (isDragging) {
      setCropBox(prev => ({
        ...prev,
        x: Math.max(0, Math.min(prev.x + deltaX, imageRef.current.width - prev.width)),
        y: Math.max(0, Math.min(prev.y + deltaY, imageRef.current.height - prev.height))
      }));
    } else if (isResizing) {
      setCropBox(prev => {
        let newBox = { ...prev };
        const maxWidth = imageRef.current.width;
        const maxHeight = imageRef.current.height;

        if (isResizing.includes('e')) {
          newBox.width = Math.max(50, Math.min(maxWidth - prev.x, prev.width + deltaX));
        }
        if (isResizing.includes('w')) {
          const newWidth = Math.max(50, prev.width - deltaX);
          const newX = prev.x + (prev.width - newWidth);
          if (newX >= 0) {
            newBox.x = newX;
            newBox.width = newWidth;
          }
        }
        if (isResizing.includes('s')) {
          newBox.height = Math.max(50, Math.min(maxHeight - prev.y, prev.height + deltaY));
        }
        if (isResizing.includes('n')) {
          const newHeight = Math.max(50, prev.height - deltaY);
          const newY = prev.y + (prev.height - newHeight);
          if (newY >= 0) {
            newBox.y = newY;
            newBox.height = newHeight;
          }
        }

        return newBox;
      });
    }

    setStartPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsResizing(null);
  };

  useEffect(() => {
    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizing, startPos]);

  const handleCrop = async () => {
    setCropping(true);
    try {
      const response = await axios.post(`${API}/crop_image`, {
        image_data: imageData,
        x: Math.round(cropBox.x),
        y: Math.round(cropBox.y),
        width: Math.round(cropBox.width),
        height: Math.round(cropBox.height),
        format: format || 'png'
      });
      setCroppedImage(response.data.image_data);
      toast.success('Image cropped successfully!');
    } catch (error) {
      toast.error('Failed to crop image');
      console.error(error);
    } finally {
      setCropping(false);
    }
  };

  const downloadCropped = () => {
    if (!croppedImage) return;
    const link = document.createElement('a');
    link.href = croppedImage;
    link.download = `cropped_image.${format || 'png'}`;
    link.click();
    toast.success('Image downloaded!');
  };

  const printCropped = () => {
    if (!croppedImage) return;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head><title>Print Image</title></head>
        <body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;">
          <img src="${croppedImage}" style="max-width:100%;height:auto;" />
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  if (!imageData) return null;

  return (
    <div className="container mx-auto px-6 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Button 
          variant="ghost" 
          onClick={() => navigate(-1)} 
          className="mb-6"
          data-testid="back-button"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <Card className="lg:col-span-2 p-8 space-y-6 glass-effect">
            <div>
              <h2 className="text-3xl font-bold mb-2" data-testid="crop-heading">Crop Image</h2>
              <p className="text-muted-foreground flex items-center gap-2">
                <Move className="w-4 h-4" /> Drag to move, 
                <Maximize2 className="w-4 h-4" /> resize from corners
              </p>
            </div>

            <div 
              ref={containerRef}
              className="flex justify-center items-center bg-muted/20 rounded-lg p-4 overflow-auto"
              style={{ maxHeight: '70vh' }}
            >
              <div className="crop-container" data-testid="crop-container">
                <img
                  ref={imageRef}
                  src={imageData}
                  alt="Original"
                  className="max-w-full h-auto"
                  style={{ display: 'block' }}
                  data-testid="crop-image"
                />
                <div
                  className="crop-box"
                  style={{
                    left: `${cropBox.x}px`,
                    top: `${cropBox.y}px`,
                    width: `${cropBox.width}px`,
                    height: `${cropBox.height}px`
                  }}
                  onMouseDown={(e) => handleMouseDown(e, 'drag')}
                  data-testid="crop-box"
                >
                  <div className="crop-handle nw" onMouseDown={(e) => {e.stopPropagation(); handleMouseDown(e, 'nw');}} data-testid="crop-handle-nw"></div>
                  <div className="crop-handle ne" onMouseDown={(e) => {e.stopPropagation(); handleMouseDown(e, 'ne');}} data-testid="crop-handle-ne"></div>
                  <div className="crop-handle sw" onMouseDown={(e) => {e.stopPropagation(); handleMouseDown(e, 'sw');}} data-testid="crop-handle-sw"></div>
                  <div className="crop-handle se" onMouseDown={(e) => {e.stopPropagation(); handleMouseDown(e, 'se');}} data-testid="crop-handle-se"></div>
                </div>
              </div>
            </div>

            <Button
              onClick={handleCrop}
              disabled={cropping}
              className="w-full h-12 text-lg"
              data-testid="apply-crop-button"
            >
              {cropping ? 'Cropping...' : 'Apply Crop'}
            </Button>
          </Card>

          <Card className="p-6 space-y-6 glass-effect h-fit" data-testid="preview-card">
            <div>
              <h3 className="text-xl font-bold mb-2">Cropped Preview</h3>
              <p className="text-sm text-muted-foreground">
                Dimensions: <span className="mono text-primary">{Math.round(cropBox.width)} × {Math.round(cropBox.height)}px</span>
              </p>
            </div>

            {croppedImage ? (
              <div className="space-y-4">
                <img
                  src={croppedImage}
                  alt="Cropped"
                  className="w-full rounded-lg border border-border"
                  data-testid="cropped-preview"
                />
                <div className="space-y-2">
                  <Button
                    onClick={downloadCropped}
                    className="w-full"
                    data-testid="download-cropped-button"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Cropped
                  </Button>
                  <Button
                    onClick={printCropped}
                    variant="outline"
                    className="w-full"
                    data-testid="print-cropped-button"
                  >
                    <Printer className="w-4 h-4 mr-2" />
                    Print Image
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-48 bg-muted/20 rounded-lg">
                <p className="text-muted-foreground text-sm">Apply crop to see preview</p>
              </div>
            )}
          </Card>
        </div>
      </motion.div>
    </div>
  );
};

export default CropPage;