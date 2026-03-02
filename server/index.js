// At the top of index.js
require('dotenv').config();

const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();

// Enhanced logging for debugging
console.log("🚀 Starting server...");

// Middleware
app.use(cors());
console.log("✅ CORS enabled");

app.use(bodyParser.json());
console.log("✅ Body parser configured");

// Log all incoming requests
app.use((req, res, next) => {
  console.log("\n" + "=".repeat(50));
  console.log(`📨 ${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
  console.log("Headers:", JSON.stringify(req.headers, null, 2));
  console.log("Body:", JSON.stringify(req.body, null, 2));
  console.log("=".repeat(50));
  next();
});

// MongoDB Atlas connection using environment variable
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI environment variable is not set!");
  process.exit(1);
}

console.log("🔗 Attempting MongoDB Atlas connection...");
console.log("🔗 Database: gowhats_template");

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB Atlas connected successfully!");
    console.log("Database:", mongoose.connection.name);
    console.log("Host:", mongoose.connection.host);
    console.log("Ready state:", mongoose.connection.readyState);
  })
  .catch((err) => {
    console.error("❌ MongoDB Atlas connection error:", err.message);
    console.error("Full error:", err);
    process.exit(1);
  });

// Monitor connection events
mongoose.connection.on('connected', () => {
  console.log('🟢 Mongoose connected to MongoDB Atlas');
});

mongoose.connection.on('error', (err) => {
  console.error('🔴 Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('🟡 Mongoose disconnected from MongoDB Atlas');
});

// ENHANCED Schema with better validation and error handling
const apiConfigSchema = new mongoose.Schema({
  tenantId: { 
    type: String, 
    required: [true, 'Tenant ID is required'], 
    unique: true,
    trim: true
  },
  accessToken: { 
    type: String, 
    required: [true, 'Access token is required'],
    trim: true
  },
  phoneNumberId: { 
    type: String, 
    required: [true, 'Phone number ID is required'],
    trim: true
  },
  businessId: { 
    type: String, 
    required: [true, 'Business ID is required'],
    trim: true
  }
}, {
  timestamps: true // This will auto-manage createdAt and updatedAt
});

// Enhanced middleware for better debugging
apiConfigSchema.pre('save', function(next) {
  console.log('📝 Pre-save hook - Document about to be saved:', {
    tenantId: this.tenantId,
    hasAccessToken: !!this.accessToken,
    hasPhoneNumberId: !!this.phoneNumberId,
    hasBusinessId: !!this.businessId,
    isNew: this.isNew
  });
  next();
});

apiConfigSchema.post('save', function(doc, next) {
  console.log('✅ Post-save hook - Document saved successfully:', {
    id: doc._id,
    tenantId: doc.tenantId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  });
  next();
});

apiConfigSchema.post('save', function(error, doc, next) {
  console.error('❌ Save error in post hook:', error);
  next(error);
});

const ApiConfig = mongoose.model("ApiConfig", apiConfigSchema);
console.log("📋 ApiConfig model created");

// Test route to verify server is working
app.get('/api/test', (req, res) => {
  console.log("🧪 Test route called");
  res.json({ 
    message: 'Server is working!', 
    timestamp: new Date().toISOString(),
    mongoStatus: mongoose.connection.readyState,
    mongoStatusText: {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    }[mongoose.connection.readyState],
    database: mongoose.connection.name,
    host: mongoose.connection.host
  });
});

// Enhanced Save Config API
app.post("/api/save-config", async (req, res) => {
  console.log("\n🔧 SAVE CONFIG ENDPOINT CALLED");
  console.log("Raw request body:", req.body);
  
  try {
    const { tenantId, accessToken, phoneNumberId, businessId } = req.body;
    
    console.log("📊 Extracted data:");
    console.log("- tenantId:", tenantId);
    console.log("- accessToken:", accessToken ? `${accessToken.substring(0, 10)}...` : 'undefined');
    console.log("- phoneNumberId:", phoneNumberId);
    console.log("- businessId:", businessId);

    // Enhanced validation
    if (!tenantId || !accessToken || !phoneNumberId || !businessId) {
      console.log("❌ VALIDATION FAILED");
      return res.status(400).json({ 
        error: "Please fill all configuration fields",
        received: { tenantId, phoneNumberId, businessId, hasAccessToken: !!accessToken }
      });
    }

    console.log("✅ Validation passed");

    // Check MongoDB connection status
    console.log("🔍 MongoDB connection state:", mongoose.connection.readyState);
    if (mongoose.connection.readyState !== 1) {
      console.error("❌ MongoDB not connected!");
      return res.status(500).json({ error: "Database connection not ready" });
    }

    // Check if config exists
    console.log("🔍 Checking if config exists for tenantId:", tenantId);
    let existingConfig = await ApiConfig.findOne({ tenantId });
    console.log("Search result:", existingConfig ? "Found existing config" : "No existing config");

    let savedConfig;

    if (existingConfig) {
      console.log("📝 UPDATING existing config");
      
      // Use findOneAndUpdate for better reliability
      savedConfig = await ApiConfig.findOneAndUpdate(
        { tenantId },
        {
          accessToken,
          phoneNumberId,
          businessId,
          updatedAt: new Date()
        },
        { 
          new: true,
          runValidators: true,
          upsert: false
        }
      );
      
      console.log("✅ Config updated successfully!");
      console.log("Updated config:", savedConfig.toObject());
      
      res.json({ 
        message: "Configuration updated successfully", 
        config: savedConfig,
        action: "updated"
      });
      
    } else {
      console.log("🆕 CREATING new config");
      
      const configData = {
        tenantId,
        accessToken,
        phoneNumberId,
        businessId
      };
      
      console.log("📦 Creating new config with data:", {
        tenantId: configData.tenantId,
        phoneNumberId: configData.phoneNumberId,
        businessId: configData.businessId,
        hasAccessToken: !!configData.accessToken
      });
      
      // Create new document
      savedConfig = await ApiConfig.create(configData);
      
      console.log("✅ New config created successfully!");
      console.log("Saved config:", savedConfig.toObject());
      
      res.status(201).json({ 
        message: "Configuration created successfully", 
        config: savedConfig,
        action: "created"
      });
    }

    // Verify save by counting total documents
    const totalCount = await ApiConfig.countDocuments();
    console.log("📊 Total configs in database:", totalCount);

  } catch (err) {
    console.error("\n❌ ERROR in save-config:");
    console.error("Error name:", err.name);
    console.error("Error message:", err.message);
    console.error("Error code:", err.code);
    console.error("Full error:", err);
    
    if (err.code === 11000) {
      return res.status(400).json({ 
        error: "Configuration with this Tenant ID already exists",
        code: "DUPLICATE_KEY" 
      });
    }
    
    res.status(500).json({ 
      error: "Internal Server Error: " + err.message,
      errorName: err.name,
      errorCode: err.code
    });
  }
});

// Enhanced Get Config API
app.get("/api/config/:tenantId", async (req, res) => {
  console.log("\n📖 GET CONFIG ENDPOINT CALLED");
  console.log("Tenant ID:", req.params.tenantId);
  
  try {
    const config = await ApiConfig.findOne({ tenantId: req.params.tenantId });
    console.log("Search result:", config ? "Config found" : "Config not found");
    
    if (!config) {
      console.log("❌ No config found for tenant:", req.params.tenantId);
      return res.status(404).json({ error: "Config not found" });
    }
    
    console.log("✅ Config found, sending response");
    res.json(config);
  } catch (err) {
    console.error("❌ Error fetching config:", err);
    res.status(500).json({ error: "Internal Server Error: " + err.message });
  }
});

// Verification route for MongoDB Atlas
app.get("/api/debug/verify-save/:tenantId", async (req, res) => {
  console.log("\n🔍 VERIFY SAVE: Checking MongoDB Atlas for tenant:", req.params.tenantId);
  try {
    // Check via Mongoose
    const mongooseResult = await ApiConfig.findOne({ tenantId: req.params.tenantId });
    console.log("Mongoose query result:", mongooseResult ? "Found" : "Not found");
    
    // Get all documents
    const allDocs = await ApiConfig.find({});
    console.log("All documents in collection:", allDocs.length);
    
    // Get collection info
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    const ourCollection = collections.find(c => c.name === 'apiconfigs');
    
    res.json({
      tenantId: req.params.tenantId,
      mongooseResult: mongooseResult,
      totalDocuments: allDocs.length,
      allDocuments: allDocs,
      database: mongoose.connection.name,
      host: mongoose.connection.host,
      collectionExists: !!ourCollection,
      collections: collections.map(c => c.name)
    });
    
  } catch (err) {
    console.error("❌ Error in verify route:", err);
    res.status(500).json({ error: err.message });
  }
});

// Debug route to list all configs
app.get("/api/debug/configs", async (req, res) => {
  console.log("\n🐛 DEBUG: Listing all configs from MongoDB Atlas");
  try {
    const configs = await ApiConfig.find({});
    console.log(`Found ${configs.length} configs in MongoDB Atlas`);
    
    configs.forEach((config, index) => {
      console.log(`${index + 1}. ID: ${config._id}, Tenant: ${config.tenantId}`);
    });
    
    res.json({ 
      count: configs.length,
      database: mongoose.connection.name,
      host: mongoose.connection.host,
      configs: configs
    });
  } catch (err) {
    console.error("❌ Error in debug route:", err);
    res.status(500).json({ error: err.message });
  }
});

// Debug route to check collections
app.get("/api/debug/collections", async (req, res) => {
  console.log("\n🐛 DEBUG: Checking collections in MongoDB Atlas");
  try {
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    console.log("Collections in MongoDB Atlas:", collections.map(c => c.name));
    
    res.json({
      database: mongoose.connection.name,
      host: mongoose.connection.host,
      collections: collections.map(c => c.name),
      totalCollections: collections.length
    });
  } catch (err) {
    console.error("❌ Error listing collections:", err);
    res.status(500).json({ error: err.message });
  }
});

// Send Message API (unchanged)
app.post("/api/send-message", async (req, res) => {
  const { accessToken, phoneNumberId, recipientPhone, message } = req.body;
  try {
    const apiResponse = await fetch(`https://graph.facebook.com/v23.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipientPhone,
        type: "text",
        text: { body: message }
      })
    });
    const data = await apiResponse.json();
    if (apiResponse.ok) {
      res.json({ success: true, data });
    } else {
      res.status(apiResponse.status).json({ error: data });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get Business Profile API (unchanged)
app.post("/api/business-profile", async (req, res) => {
  const { accessToken, businessId } = req.body;
  try {
    const fields = 'about,address,description,email,profile_picture_url,websites,vertical';
    const url = `https://graph.facebook.com/v20.0/${businessId}?fields=${fields}&access_token=${accessToken}`;
    const apiResponse = await fetch(url);
    const data = await apiResponse.json();
    if (apiResponse.ok) {
      res.json(data);
    } else {
      res.status(apiResponse.status).json({ error: data });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Error handling
app.use((err, req, res, next) => {
  console.error('\n❌ UNHANDLED ERROR:', err);
  res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

// 404 handler
app.use((req, res) => {
  console.log(`❌ 404 - Route not found: ${req.method} ${req.path}`);
  res.status(404).json({ error: 'Route not found' });
});

// Server start
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log("\n" + "🚀".repeat(20));
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log("📋 Available debug routes:");
  console.log(`   GET  /api/test - Test server`);
  console.log(`   GET  /api/debug/configs - List all configs`);
  console.log(`   GET  /api/debug/collections - List MongoDB collections`);
  console.log(`   GET  /api/debug/verify-save/:tenantId - Verify specific save`);
  console.log(`   POST /api/save-config - Save configuration`);
  console.log(`   GET  /api/config/:tenantId - Get configuration`);
  console.log("🚀".repeat(20) + "\n");
});

// Handle server errors
server.on('error', (err) => {
  console.error('❌ Server error:', err);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🔄 Shutting down server...');
  server.close(() => {
    mongoose.connection.close(() => {
      console.log('👋 Server and MongoDB Atlas connection closed');
      process.exit(0);
    });
  });
});