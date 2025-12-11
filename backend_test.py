import requests
import sys
import os
import base64
from datetime import datetime
from pathlib import Path

class PDFStudioAPITester:
    def __init__(self, base_url="https://imagify-pdf.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.file_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None, is_form_data=False):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {}
        
        if not is_form_data and not files:
            headers['Content-Type'] = 'application/json'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, data=data)
                elif is_form_data:
                    response = requests.post(url, data=data)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {response_data}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def create_test_pdf(self):
        """Create a simple test PDF file"""
        try:
            from reportlab.pdfgen import canvas
            from reportlab.lib.pagesizes import letter
            import io
            
            buffer = io.BytesIO()
            p = canvas.Canvas(buffer, pagesize=letter)
            p.drawString(100, 750, "Test PDF Document")
            p.drawString(100, 700, "This is a test PDF for API testing")
            p.drawString(100, 650, "Page 1 content")
            p.showPage()
            
            p.drawString(100, 750, "Page 2 content")
            p.drawString(100, 700, "This is the second page")
            p.showPage()
            
            p.save()
            buffer.seek(0)
            return buffer.getvalue()
        except ImportError:
            # Fallback: create a minimal PDF manually
            # This is a very basic PDF structure
            pdf_content = b"""%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj

4 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
100 700 Td
(Test PDF) Tj
ET
endstream
endobj

xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000206 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
300
%%EOF"""
            return pdf_content

    def test_root_endpoint(self):
        """Test the root API endpoint"""
        success, response = self.run_test(
            "Root API Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_upload_pdf(self):
        """Test PDF upload"""
        pdf_content = self.create_test_pdf()
        
        files = {
            'file': ('test.pdf', pdf_content, 'application/pdf')
        }
        
        success, response = self.run_test(
            "Upload PDF",
            "POST",
            "upload_pdf",
            200,
            files=files
        )
        
        if success and 'file_id' in response:
            self.file_id = response['file_id']
            print(f"   File ID: {self.file_id}")
            return True
        return False

    def test_upload_invalid_file(self):
        """Test uploading non-PDF file"""
        files = {
            'file': ('test.txt', b'This is not a PDF', 'text/plain')
        }
        
        success, response = self.run_test(
            "Upload Invalid File (should fail)",
            "POST",
            "upload_pdf",
            400,
            files=files
        )
        return success

    def test_unlock_pdf_not_encrypted(self):
        """Test unlocking a non-encrypted PDF"""
        if not self.file_id:
            print("❌ Skipping - No file ID available")
            return False
            
        data = {'password': 'anypassword'}
        
        success, response = self.run_test(
            "Unlock Non-encrypted PDF",
            "POST",
            f"unlock_pdf/{self.file_id}",
            200,
            data=data,
            is_form_data=True
        )
        return success

    def test_unlock_pdf_invalid_file(self):
        """Test unlocking with invalid file ID"""
        data = {'password': 'anypassword'}
        
        success, response = self.run_test(
            "Unlock Invalid File ID (should fail)",
            "POST",
            "unlock_pdf/invalid-file-id",
            404,
            data=data,
            is_form_data=True
        )
        return success

    def test_pdf_to_images(self):
        """Test PDF to images conversion"""
        if not self.file_id:
            print("❌ Skipping - No file ID available")
            return False
            
        data = {
            'format': 'png',
            'dpi': '150'
        }
        
        success, response = self.run_test(
            "Convert PDF to Images",
            "POST",
            f"pdf_to_images/{self.file_id}",
            200,
            data=data,
            is_form_data=True
        )
        
        if success and 'images' in response:
            print(f"   Converted {len(response['images'])} images")
            # Store first image for crop testing
            if response['images']:
                self.test_image_data = response['images'][0]['image_data']
        
        return success

    def test_pdf_to_images_invalid_dpi(self):
        """Test PDF conversion with invalid DPI"""
        if not self.file_id:
            print("❌ Skipping - No file ID available")
            return False
            
        data = {
            'format': 'png',
            'dpi': '500'  # Invalid DPI (>300)
        }
        
        success, response = self.run_test(
            "Convert PDF with Invalid DPI (should fail)",
            "POST",
            f"pdf_to_images/{self.file_id}",
            400,
            data=data,
            is_form_data=True
        )
        return success

    def test_pdf_to_images_invalid_format(self):
        """Test PDF conversion with invalid format"""
        if not self.file_id:
            print("❌ Skipping - No file ID available")
            return False
            
        data = {
            'format': 'gif',  # Invalid format
            'dpi': '150'
        }
        
        success, response = self.run_test(
            "Convert PDF with Invalid Format (should fail)",
            "POST",
            f"pdf_to_images/{self.file_id}",
            400,
            data=data,
            is_form_data=True
        )
        return success

    def test_crop_image(self):
        """Test image cropping"""
        if not hasattr(self, 'test_image_data'):
            print("❌ Skipping - No image data available")
            return False
            
        crop_data = {
            'image_data': self.test_image_data,
            'x': 10,
            'y': 10,
            'width': 100,
            'height': 100,
            'format': 'png'
        }
        
        success, response = self.run_test(
            "Crop Image",
            "POST",
            "crop_image",
            200,
            data=crop_data
        )
        return success

    def test_cleanup_file(self):
        """Test file cleanup"""
        if not self.file_id:
            print("❌ Skipping - No file ID available")
            return False
            
        success, response = self.run_test(
            "Cleanup File",
            "DELETE",
            f"cleanup/{self.file_id}",
            200
        )
        return success

def main():
    print("🚀 Starting PDF Studio API Tests")
    print("=" * 50)
    
    tester = PDFStudioAPITester()
    
    # Test sequence
    tests = [
        tester.test_root_endpoint,
        tester.test_upload_pdf,
        tester.test_upload_invalid_file,
        tester.test_unlock_pdf_not_encrypted,
        tester.test_unlock_pdf_invalid_file,
        tester.test_pdf_to_images,
        tester.test_pdf_to_images_invalid_dpi,
        tester.test_pdf_to_images_invalid_format,
        tester.test_crop_image,
        tester.test_cleanup_file
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test {test.__name__} failed with exception: {e}")
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())