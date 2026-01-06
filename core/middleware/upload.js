const multer = require('multer');
const path = require('path');
const fs = require('fs');
const logger = require('../logger');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '..', '..', 'uploads', 'layers');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: timestamp-userId-originalname
    const userId = req.user?.id || 'anonymous';
    const timestamp = Date.now();
    const originalName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filename = `${timestamp}-${userId}-${originalName}`;
    cb(null, filename);
  }
});

// File filter - accept common GIS file formats (vector and raster)
const fileFilter = (req, file, cb) => {
  // Vector formats
  const vectorExtensions = [
    '.geojson', '.json', '.kml', '.kmz', '.shp', '.dbf', '.shx', '.prj',
    '.gpkg', '.gpx', '.csv'
  ];
  
  // Raster formats supported by GDAL
  const rasterExtensions = [
    // GeoTIFF
    '.tif', '.tiff', '.geotiff',
    // JPEG/JPEG2000
    '.jpg', '.jpeg', '.jp2', '.j2k',
    // Image formats
    '.png', '.gif', '.bmp', '.webp',
    // Scientific formats
    '.nc', '.hdf', '.h5', '.hdf5',
    // Commercial formats
    '.img', '.dat',
    // Other raster formats
    '.bil', '.bsq', '.bip', '.dem', '.dt0', '.dt1', '.dt2',
    '.ecw', '.ers', '.grd', '.hdr', '.mpr', '.mpl', '.n1',
    '.pix', '.raw', '.rst', '.vrt', '.xpm'
  ];
  
  const allExtensions = [...vectorExtensions, ...rasterExtensions];
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Tipo de archivo no permitido. Extensiones permitidas: ${allExtensions.join(', ')}`), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB limit (increased for large raster files)
  }
});

// Middleware for single file upload
const uploadSingle = upload.single('file');

// Middleware for multiple files (for shapefiles)
const uploadFields = upload.fields([
  { name: 'shp', maxCount: 1 },
  { name: 'shx', maxCount: 1 },
  { name: 'dbf', maxCount: 1 },
  { name: 'prj', maxCount: 1 },
  { name: 'cpg', maxCount: 1 },
  { name: 'sbn', maxCount: 1 },
  { name: 'sbx', maxCount: 1 },
  { name: 'file', maxCount: 1 } // Fallback for single file
]);

// Middleware wrapper to handle errors for single file
const handleUpload = (req, res, next) => {
  uploadSingle(req, res, (err) => {
    if (err) {
      logger.error('Upload error:', err);
      let errorMessage = err.message || 'Error al subir el archivo';
      
      // Provide more helpful error messages
      if (err.code === 'LIMIT_FILE_SIZE') {
        errorMessage = `El archivo es demasiado grande. El tamaño máximo permitido es 500MB. Tamaño del archivo: ${(err.field ? 'N/A' : 'demasiado grande')}`;
      } else if (err.message && err.message.includes('File too large')) {
        errorMessage = 'El archivo es demasiado grande. El tamaño máximo permitido es 500MB.';
      }
      
      return res.status(400).json({
        success: false,
        message: errorMessage
      });
    }
    next();
  });
};

// Middleware wrapper for multiple files (shapefiles)
const handleUploadFields = (req, res, next) => {
  uploadFields(req, res, (err) => {
    if (err) {
      logger.error('Upload error:', err);
      let errorMessage = err.message || 'Error al subir los archivos';
      
      // Provide more helpful error messages
      if (err.code === 'LIMIT_FILE_SIZE') {
        errorMessage = `Uno o más archivos son demasiado grandes. El tamaño máximo permitido por archivo es 500MB.`;
      } else if (err.message && err.message.includes('File too large')) {
        errorMessage = 'Uno o más archivos son demasiado grandes. El tamaño máximo permitido por archivo es 500MB.';
      }
      
      return res.status(400).json({
        success: false,
        message: errorMessage
      });
    }
    
    // If single file was uploaded, move it to req.file for compatibility
    if (req.files && req.files.file && req.files.file[0]) {
      req.file = req.files.file[0];
    }
    
    next();
  });
};

module.exports = { handleUpload, handleUploadFields, upload };

