# Use Python 3.12 LTS
FROM python:3.12-slim

# Set working directory
WORKDIR /app

# Install system dependencies
# libpq-dev is required for psycopg2 (Postgres driver)
# gcc is required for building some python extensions
RUN apt-get update && apt-get install -y \
    gcc \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy the rest of the application
COPY . .

# Default command
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
