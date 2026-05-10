print("Importing materials router...")
try:
    from app.api.v1.endpoints.materials import router
    print("Successfully imported materials router")
except Exception as e:
    print(f"Error importing materials router: {e}")
    import traceback
    traceback.print_exc()
