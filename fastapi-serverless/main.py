from mangum import Mangum;
from src.app import app;

handler = Mangum(app)

if __name__ == "__main__":

    import uvicorn;

    uvicorn.run(app, host="localhost", port=8000);