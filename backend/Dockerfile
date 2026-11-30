FROM python:3.11-slim
WORKDIR /app/backend
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# Optional: LLM client used by the AI features. Hosted on a separate index; the app
# still starts (AI features report "key not set") if this install is unavailable.
RUN pip install --no-cache-dir emergentintegrations \
      --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/ \
    || echo "emergentintegrations not installed - AI features disabled"
COPY . .
EXPOSE 8001
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
