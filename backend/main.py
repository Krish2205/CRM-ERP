from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.session import engine
from app.db.base import Base

# Import routers
from app.api.v1.endpoints.api import api_router

app = FastAPI(
    title="BOPP ERP System",
    description="Advanced Manufacturing ERP with Multi-Level BOM Management",
    version="2.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(api_router, prefix="/api/v1")

@app.on_event("startup")
def startup():
    """Create database tables on startup"""
    print("=" * 70)
    print("[STARTUP] BOPP ERP SYSTEM STARTING...")
    print("=" * 70)
    print(f"[DB] Database: {settings.DATABASE_URL}")
    print("[DB] Creating database tables if they don't exist...")
    Base.metadata.create_all(bind=engine)
    print("[SUCCESS] Database tables ready!")
    print("=" * 70)
    print("[INFO] API Documentation: http://localhost:8000/docs")
    print("[INFO] Alternative Docs: http://localhost:8000/redoc")
    print("=" * 70)
    print("\n[AUTH] Default Login:")
    print("       Email: admin@test.com")
    print("       Password: admin123")
    print("\n[FEATURES] Key Features:")
    print("     [OK] Multi-Level BOM Management")
    print("     [OK] Revision Control")
    print("     [OK] BOM Comparison & Where-Used")
    print("     [OK] Effectivity Control")
    print("     [OK] Alternate & Substitute Components")
    print("     [OK] Cost Roll-up")
    print("=" * 70)

@app.get("/")
def root():
    """Root endpoint"""
    return {
        "message": "BOPP ERP System API",
        "version": "2.0.0",
        "status": "running",
        "features": {
            "materials": "Material Master Data Management",
            "bom": "Multi-Level Bill of Materials with Revision Control",
            "costing": "Cost Analysis and Simulation",
            "auth": "User Authentication & Authorization"
        },
        "docs": {
            "swagger": "/docs",
            "redoc": "/redoc"
        }
    }

@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "database": "sqlite",
        "version": "2.0.0"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )