#!/bin/bash
# Board-Tex - Development Server Script
# Starts a local HTTP server to run Board-Tex (required for ES modules)

PORT=8000
HOST=127.0.0.1

# Function to check if port is in use
check_port() {
    local port=$1
    if command -v lsof &> /dev/null; then
        lsof -i :${port} &> /dev/null
    elif command -v netstat &> /dev/null; then
        netstat -tuln | grep -q ":${port} "
    elif command -v ss &> /dev/null; then
        ss -tuln | grep -q ":${port} "
    else
        return 1
    fi
}

# Check if port is already in use
if check_port ${PORT}; then
    echo "⚠️  Port ${PORT} is already in use."
    echo ""
    echo "Options:"
    echo "  1. Kill the existing process on port ${PORT}"
    echo "  2. Use a different port"
    echo ""
    read -p "Kill existing process? (y/n): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if command -v lsof &> /dev/null; then
            PID=$(lsof -ti :${PORT})
            if [ ! -z "$PID" ]; then
                echo "🛑 Stopping process on port ${PORT} (PID: ${PID})..."
                kill ${PID}
                sleep 1
            fi
        else
            echo "❌ Cannot automatically kill process. Please stop it manually."
            exit 1
        fi
    else
        # Try next available port
        PORT=8001
        while check_port ${PORT}; do
            PORT=$((PORT + 1))
        done
        echo "📍 Using port ${PORT} instead..."
    fi
fi

echo "🚀 Starting Board-Tex development server..."
echo "📍 Server will be available at: http://${HOST}:${PORT}/"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Try Python 3 first (most common)
if command -v python3 &> /dev/null; then
    python3 -m http.server ${PORT} --bind ${HOST}
# Fallback to Python 2 (if Python 3 not available)
elif command -v python &> /dev/null; then
    python -m SimpleHTTPServer ${PORT}
else
    echo "❌ Error: Python not found. Please install Python 3."
    echo ""
    echo "Alternative options:"
    echo "  - Install Python 3: sudo apt-get install python3"
    echo "  - Use Node.js: npx http-server -p ${PORT}"
    echo "  - Use Make: make serve"
    exit 1
fi

