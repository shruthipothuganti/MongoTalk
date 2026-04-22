# MongoTalk 🗣️💬

**Natural Language Interface for MongoDB Databases**

Transform your MongoDB queries from complex code into simple conversations. MongoTalk allows non-technical users to query databases using plain English.

## 🌟 Features

- 📤 **Multi-Format Data Upload**: Support for CSV, JSON, and Excel files
- 🧠 **AI-Powered Query Translation**: Converts natural language to MongoDB queries
- 🔒 **Enterprise-Grade Security**: Read-only by default, prevents dangerous operations
- 📊 **Smart Schema Detection**: Automatically detects and maps data structures
- 🎯 **Context-Aware Queries**: Remembers conversation context for follow-up questions
- 📈 **Query History & Learning**: RAG-enhanced system that improves over time
- 🎨 **Beautiful UI**: Modern, intuitive interface built with React

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.x
- MongoDB >= 6.x
- Google Gemini API Key (free at [aistudio.google.com](https://aistudio.google.com/apikey))

### Installation

```bash
# Clone the repository
git clone https://github.com/kandi-harish/MongoTalk.git
cd MongoTalk

# Install all dependencies
npm run install-all

# Setup environment variables
cd backend
cp .env.example .env
# Edit .env with your configuration
```

### Running the Application

```bash
# Terminal 1 - Start MongoDB
mongod

# Terminal 2 - Start Backend
cd backend
npm run dev

# Terminal 3 - Start Frontend
cd frontend
npm start
```

Access the application at `http://localhost:3000`

## 📁 Project Structure

```
MongoTalk/
├── backend/          # Node.js/Express API
├── frontend/         # React application
├── package.json      # Root package file
└── README.md         # This file
```

## 🏗️ Architecture

```
User Query → NL Processor → Schema Mapper → Query Builder → Safety Validator → MongoDB → Results
```

## 🛠️ Tech Stack

- **Frontend**: React, React Router, Axios
- **Backend**: Node.js, Express, MongoDB, Mongoose
- **AI/NLP**: Google Gemini (`gemini-1.5-flash`)
- **Authentication**: JWT
- **File Processing**: Multer, CSV Parser, XLSX

## 📚 Documentation

Coming soon:
- API Documentation
- Architecture Guide
- Deployment Guide
- Contributing Guidelines

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📝 License

MIT License - see LICENSE file for details.

## 👤 Author

**Harish Kandi**
- GitHub: [@kandi-harish](https://github.com/kandi-harish)

## 📦 Implementation Details

### Backend Architecture
- **Server**: Express.js with security middleware (Helmet, CORS, Rate Limiting)
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT-based authentication with bcrypt password hashing
- **File Processing**: Multer for uploads, CSV Parser, XLSX for Excel files
- **AI/NLP**: Google Gemini API (`gemini-1.5-flash`) for natural language query translation
- **Safety**: Query validation and sanitization to prevent injection attacks

### Frontend Architecture
- **Framework**: React 18 with React Router v6
- **State Management**: React Hooks (useState, useEffect)
- **HTTP Client**: Axios with interceptors for authentication
- **Styling**: Custom CSS with CSS variables for theming
- **Components**: Modular component architecture with private routes

### Security Features
- ✅ JWT authentication with token expiration
- ✅ Password hashing with bcryptjs
- ✅ Read-only query enforcement
- ✅ Query validation and sanitization
- ✅ Rate limiting on API endpoints
- ✅ CORS protection
- ✅ Input validation and error handling

### API Endpoints
- **Authentication**: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`
- **Upload**: `/api/upload`, `/api/upload/collections`
- **Query**: `/api/query/execute`, `/api/query/history`, `/api/query/suggestions/:collection`
- **Schema**: `/api/schema/:collection`, `/api/schema/:collection/stats`

### Development Commands
```bash
# Install all dependencies
npm run install-all

# Run backend and frontend concurrently
npm run dev

# Run backend only
npm run backend

# Run frontend only
npm run frontend

# Build frontend for production
npm run build
```

---

Built with ❤️ for the Full Stack Development MERN project"# MongoTalk" 
